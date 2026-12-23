# «خيركم من تعلّمه» (Khayrukum) — Website Requirements

> v2.1 (2026-11-07): added §5.x multi-collection audio (Quran recitation and lessons from the same reciter).
> v2.2 (2026-11-22): added «مشغّل المدى» `/range/` (§3.9, RNG), «وضع العرض» (§3.10, STG), Quran collections made of part files with verse timings (AUD-34/35), LIC-23 and OWNER-9.
> v2.3 (2026-11-26): first two-day batch from the Claude pages (docs/SYNC-QUEUE.md): «بالسورة», closed loop, the closing supplication, quick selection (RNG-15…19, AUD-37), larger type and floating controls in «وضع العرض» (STG-23/24); RNG-03/04 amended.
> v2.4 (2026-11-28): second two-day batch (docs/SYNC-QUEUE.md): in «وضع العرض» a tap hides the controls at once, sideways swipe, long verses scroll and follow the recitation instead of paging, «تسميع», pause marks tied to their word (STG-25…29); the player comes into view once the range is chosen (RNG-20).
> v2.5 (2026-11-29): owner decision OWNER-9 — the recitation of الشيخ محمد صديق المنشاوي is published with the site, its files outside Git and fetched at build time, hosting on Cloudflare (LIC-23 amended, AUD-42, DEP-10); MP3 part files with equal loudness and the closing formula cut (AUD-34 note); the player is safe against a stale position after a file change and tells the listener about a slow connection (AUD-38/39); quick «التالي / السابق» (RNG-21); the «resume» link (RNG-22, STG-31); «التفسير الميسر» in «وضع العرض» (STG-30, TAF-01/02, LIC-24).
> v2.6 (2026-11-30): owner request — one general listening page instead of two. `/range/` «الاستماع والتكرار» plays every **material** (a Quran recitation, a recited poem, whatever is added later) through one adapter per collection type (MAT-01…05, `docs/MATERIALS.md`); `/listen/` redirects to it and section 3.6 (LIS) is retired; «نص المدى» shows the chosen range as text; hub and titles amended (2.1, 2.2); TST-75.
> v2.6.1 (2026-11-30): review of v2.6 on the build that is released (the Quran recitation only). The Tuhfa had vanished from the listening page and its text could be read nowhere: MAT-06 (a material without audio is still listed and its text can be read); «نص المدى» names the sura / chapter above its rows wherever the range starts (MAT-05); hub sub-line no longer names materials (2.2); the tafsir of Al-Ma'ida imported and a sura without tafsir fails `validate` (TAF-01).
> v2.6.2 (2026-11-30): owner on his iPhone, on the released site: pause marks drawn among the letters of the line above (STG-33); the word being heard is marked, not the phrase, for verses and abyat, so a verse without phrase cues is no longer left unmarked (STG-32, was queue item 6); a trial deployment on a Cloudflare preview address carries every recitation in the bucket, the Tuhfa included, by the owner's decision, production unchanged (DEP-11); the build drops code indentation (NFR-PERF-03 headroom).
> v2.6.3 (2026-11-30): measured word times (STG-34). Owner on his iPhone: harakat and pause marks ran into the line above in «وضع العرض» — the Quran text was set tighter than its font's own line; every Quran text now uses 2.45 (NFR-TYP-07) and STG-33 no longer moves pause marks.
> v2.7 (2026-12-02, owner: «الاختبار كله ممكن يكون أوتوماتد»): reciting by voice, stage 2 of `docs/RECITATION.md` — «سمّع الإجابة» on exam questions whose answer is Quran text, checked on the phone by a speech model chosen by measurement (REC-01…06, TST-76). Listening-page strings moved to their own module (NFR-PERF-03).
> v2.8 (2026-12-05, owner: «خطة حفظ علمية … بتهاندل الذاكرة البعيدة و القريبة و الجديدة», «ضيف كمان التسميع في الموقع»): «خطة تثبيت البقرة» (PL-01…15, HUB-05, DATA-30) is replaced by «خطة الحفظ» (§3.2, PLN-01…24): new, near and far review a page at a time with a per-page memory model, the old plan offered as the starting point, and the whole page recited by voice (PLN-21). Every sura's Tanzil text is shipped (PLN-20). Design and evidence: `docs/MEMORIZATION-PLAN.md`.

| | |
|---|---|
| Product | khayrukum.app: Quran memorization and Tuhfat al-Atfal review tools for a study group |
| Version | **v2 · 2026-11-07** |
| Changelog | **v2**: applied the independent review (REVIEW.md); every finding's disposition is in Appendix A. Rebuilt the content-reference model (B1) and added hash-verified precache (B2). Migration of old progress moved out of v1 (M1). Added launch fallbacks for audio and Tuhfa verification (M5). Open questions are now decisions plus a short list of pending owner decisions (M9). **v1**: initial draft. |
| Baseline | The hand-built pages in `scratchpad/project/reference/` (hub, plan, exam-1/2, random, history, tuhfa-exam, tuhfa-listen). Section 3 lists every behaviour v1 must keep from them. |
| Keywords | **MUST** = required for v1 release. **SHOULD** = expected in v1; skipping one needs a written reason. **LATER** = a later phase, listed only to set architecture constraints. |
| Requirement IDs | `AREA-NN`. IDs are stable and never renumbered. Retired IDs are marked ~~struck through~~. |

---
> v2.9 (2026-12-06, owner: «حط التحفة كمان … ودي عالسايت شكلها كده تمام»): «متن تحفة الأطفال» `/matn/` — the whole poem as a plain book in fixed pages, every bayt the same width, the explanation under a tapped bayt (§3.2b, MTN-01…08, TST-82).
> v2.9 also (owner: «فين المصحف»): «المصحف» `/mushaf/` — the Madinah mushaf in the print's page fonts, two facing pages; `meta.json` pages are now the newer print (§3.2c, MSH-01…12, TST-83); shipped CSS is packed by the build.
> v2.9 also, the same day: the dash replaces the middle dot everywhere (GEN-03a); «ملء الشاشة» of the two book pages is the whole screen (MTN-07, MSH-09); the mushaf's sources move to «عن التطبيق» and its fonts' terms are recorded (MSH-12, LIC-25, OWNER-10 decided); two more book entries become look-alike questions and three older tips are corrected (EX-33, porting-log).
> v3.1 (2026-12-23, owner: «عايز برضه ايجنت بخبرة جرافيكس ديزاين يراجع الجرافيكس بتاعة السايت و يتارجت حاجة اسلامية و مبهرة و بسيطة»; his answers to the design's questions the same day: «زي الصور بالظبط», «نرفع الحد لـ٤٤ كيلو», «أيوه»): the visual direction «ورق المصحف» of `docs/design/2026-12-23-visual-review.md` — paper, the logo's green, gold leaf, one eight-pointed star; the hub's green plate with «تابِع» lifted over it; icons drawn for the app; titles in Amiri bold with both Amiri files cut to the letters the site shows; the range text and the exam's Quran text on paper; the player's large play button; the exam's three equal grades (§7.7, VIS-01…07). CSS budget 44 KB (NFR-PERF-03).
> v3.1 also (owner 2026-12-23, about «قبل أن تبدأ» of «اختبار أي مدى»: «نكمله ل باقي السور و يبقى فولدابل»; his answers to the plan's questions 3, 6 and 7 the same day — «الميسر + مقصد كل سورة», rub's 1–4 marked, to the trial address wave by wave; `docs/plans/2026-12-23-outlines.md`): the outlines move out of the exams into one file per sura (DATA-64, CNT-03), with a cited line on each sura's aim (CNT-04, LIC-32); «اختبار أي مدى» reads them for any span (QZ-19) and offline (OFF-32); al-Baqarah's rub's 1–4 are marked ours and not reviewed. Steps 1–2 of the plan; the content of the other suras and the fold (QZ-20) follow. **The owner's answers with pictures (2026-12-23)** to the plan's questions 1, 2, 4, 5 and to the aims: Q1 «C مستويين» (a sura's fold holding its aim and its rub' sections), Q2 «B كله مقفول» (all closed when the tab opens), Q4 «A مفصّل» (an item every two to three verses, as the pilot), Q5 «B أيوه، مطوية» (the same fold on the exam page), Q6 «B نكمّل لحد ما يتم» (an aim cut before its meaning completes is carried on to where it does), Q7 «B اللي قال عليه أحسن» (suras 50 and 114: the wording al-Biqa'i calls better) — QZ-20 and CNT-03, CNT-04, LIC-24 amended.
> v3.1 also (owner 2026-12-23: «نص المدى ممكن نشيله عشان كده كده في تابع في المصحف و شاشة العرض. كمان الترديد ممكن يتحط في المشغل ايكون واحدة زي السرعة مثلا»): «نص المدى» is removed from the listening page — the range is read in «وضع العرض» and, for the Quran, in «المصحف» (MSH-13); MAT-05 is retired. «الترديد» becomes one chip in the player beside the speed, its modes in a list that lies over the player (RNG-46); the speed list does the same.

## 0. Decisions recorded in this version (v2)
These are settled defaults. The owner may overturn any of them, but none blocks building.

| ID | Decision |
|---|---|
| D-1 | Quran text is shown only in Uthmani script with full tashkeel in v1, from Tanzil Uthmani. There is no plain-text mode. Tanzil also publishes a Simple-Clean (undiacritized) edition under the same license, so a plain mode would be allowed by the license. It is excluded only by the owner's rule. |
| D-2 | `full.mp3` is kept for gapless whole-poem playback. Total audio is about 31.7 MB. |
| D-3 | Page numbers follow the Madinah Mushaf (Hafs, 604 pages), as the baseline already states («مصحف المدينة»). |
| D-4 | Plan weeks advance only when the member confirms. On Saturdays the plan suggests confirming (PL-15). Weeks never advance automatically. |
| D-5 | Code is licensed MIT. Content and audio are not covered by MIT: the Quran text keeps Tanzil's terms, the recitation is all rights reserved to its owner and used with permission, and other content is © the project. |
| D-6 | Moving progress from the old artifact pages is **not in v1**. Everyone starts fresh (section 4.10). In-app backup export/import is in v1 (SET-04). |

---

## 1. Purpose, users, scope

### 1.1 Purpose
Help a small group memorize the Quran (starting with Surat Al-Baqarah, two rub' per week) and review the tajweed poem «تحفة الأطفال» (61 abyat in 10 chapters). The site provides:
- self-graded exams;
- a weekly consolidation plan;
- one personal history across all tools;
- listening with repeat, using verified texts: the Quran in the recitation of الشيخ محمد صديق المنشاوي (OWNER-9), the Tuhfa in the voice of الشيخ أحمد مهدي (on the owner's trial address only, until his written permission — CLAUDE.md rule 5);
- checking a recited answer by voice, on the phone (REC).

Everything works offline on a phone.

### 1.2 Users
- **Member (primary).** An Arabic speaker on an iPhone or Android phone, often not technical. Members open links shared in WhatsApp groups. They study alone or in pairs, where one holds the mushaf and asks and the other recites. Sessions are short and often offline.
- **Friday partner.** Uses the same exams to examine a member. No separate role exists.
- **Content maintainer (owner).** Edits data files in the GitHub repo to add exams or fix texts. Knows basic Git, not front-end development.

### 1.3 v1 scope
1. Feature parity with the baseline pages (section 3), each at one canonical URL on khayrukum.app.
2. One history and progress store for all tools. This fixes two baseline problems: the Tuhfa history lived in a separate origin, and the same question type appeared under two names.
3. Content separated from code. Quran text comes from a verified source. Tuhfa text, questions, chapter and page boundaries, and audio timing are data files with schemas.
4. An installable PWA that works fully offline after the first visit, with an option to download all audio.
5. Settings: theme, audio storage, and backup export/import.
6. «عن الموقع» and «الخصوصية» pages.
7. Automated checks: data validation, Quran checksum, audio content check, and Playwright functional, offline, layout and accessibility tests.

### 1.4 Later phases (not in v1)
| Phase | Content | Constraint on v1 |
|---|---|---|
| 1.1 | Exam 3 (rub' 5–6, Baqarah 75–105) and later exams | Adding an exam is data only (DATA-20, TST-30). |
| 1.x (only if the owner asks) | Moving progress from the old artifacts (section 4.10) | Backup import format (DATA-60) |
| 2 | Android/iOS store apps via Capacitor; local reminder notifications | ARCH-01…06 |
| 3 | Optional accounts and local-first sync | Event and kv merge rules (DATA-40…44) |
| 3 | Record your recitation and send it | Audio and platform adapters (ARCH-03/04) |
| 4 | New exam types: fill the missing word, order the verses, match look-alikes, timed challenge, spaced repetition | Type registry (ARCH-02); per-question event log (DATA-40) |
| 5 | On-device recitation checking; audio never leaves the device | ARCH-03 |

Never in scope without an explicit owner decision: ads, tracking, third-party login, server storage of results.

### 1.5 Architecture constraints for later phases
- **ARCH-01** MUST: Every link and asset URL is built by one base-path helper and is relative to the site root. JS never contains the site origin. The only exceptions are canonical `<link>` tags and share text, and share text lives in `strings.ar.js`, which is exempt from the grep test.
  - *AC:* the site runs unchanged from `http://localhost:8080/`, from the Capacitor origins (`https://localhost` on Android, `capacitor://localhost` on iOS), and from a sub-path.
- **ARCH-02** MUST: Each question type is a module in a type registry. A module provides `render(question)` and `answerView(question)`, and declares `gradable` for each context (exam or random; DATA-23). Exams, the random exam and history reach types only through the registry.
  - *AC:* a fixture type can be added without editing any page code outside the registry.
- **ARCH-03** MUST: All playback goes through `audio.js`, which exposes `play(item)`, `pause`, `resume`, `seek`, `setRate`, `setLoop`, `playSequence(items)` and events. A native plugin can replace it later.
- **ARCH-04** MUST: Clipboard, file save and open, share, the install prompt and the persistent-storage request all go through `platform.js`, with feature detection.
- **ARCH-05** MUST: The app works without service workers (Capacitor on iOS, Firefox private mode). Only offline caching is lost.
- **ARCH-06** MUST: No v1 feature depends on a server. Cloudflare Web Analytics is optional and fails silently.
- **ARCH-07** MUST: All JS modules are imported statically from each page's entry module; dynamic `import()` is not used. This keeps a page's code set fixed for the life of the page, which supports OFF-10.

---

## 2. Information architecture and URLs

### 2.1 Canonical URLs
| Path (canonical) | Arabic title | Replaces |
|---|---|---|
| `/` | «خيركم من تعلّمه» | hub-index.html |
| `/plan/` | «خطة تثبيت البقرة» | plan.html |
| `/matn/` | «متن تحفة الأطفال» (MTN) | — |
| `/mushaf/` | «المصحف» (MSH) | — |
| `/admin/` | «مراجعة المالك» (ADM), not linked | — |
| `/exam/?id=baqarah-1` | «اختبار ١ · البقرة ١–٤٣» | exam-1.html (and older `baqarah-exam-public*` copies) |
| `/exam/?id=baqarah-2` | «اختبار ٢ · البقرة ٤٤–٧٤» | exam-2.html |
| `/exam/?id=tuhfa` | «اختبار تحفة الأطفال» | tuhfa-exam.html (separate artifact today) |
| `/random/` | «الاختبار العشوائي» | random.html |
| `/history/` | «سجلي» | history.html |
| `/range/` | «الاستماع والتكرار» | new (v2.2), the owner's single-file range player; since v2.6 the one listening page for every material (MAT-01), also replaces tuhfa-listen.html |
| `/listen/` | — | v2.6: not a page any more; redirects to `/range/?m=tuhfa` (MAT-01) |
| `/settings/` | «الإعدادات» | new |
| `/about/` | «عن الموقع» | new |
| `/privacy/` | «الخصوصية» | new; also the store privacy-policy URL in phase 2 |
| `/404.html` | «الصفحة غير موجودة» | new |

- **IA-01** MUST: Each tool has exactly one canonical URL. All exams share the page `/exam/` and pick their content by `id` (DATA-20).
  - The `<link rel="canonical">` for `/exam/` is set by JS per `id`. Crawlers may ignore a canonical set by JS; this is accepted.
  - Variants are rewritten to the canonical form with `history.replaceState`. Examples: `/exam/index.html?id=baqarah-1`, `/exam/?id=baqarah-1&x=1`.
  - *AC:* a variant URL shows the same state as the canonical URL, and the address bar shows the canonical URL.
- **IA-02** MUST: Tool state is keyed by logical ID, never by URL.
- **IA-03** MUST: An unknown or missing `id` shows «لم نجد هذا الاختبار» with a link to the hub. An exam with status `soon` shows «هذا الاختبار لم يُنشر بعد».
- **IA-04** MUST: Every page except `/` has a home link «→ خيركم من تعلّمه» at the top. Every footer links to «الإعدادات», «عن التطبيق» and «الخصوصية» (the app's wording since v2; independent review 2026-12-05).
- **IA-05** MUST: Directory URLs end in `/`.
- **IA-06** SHOULD: `/exam/?id=…#q=<qid>` opens that question's round and scrolls to the question.
- **IA-07** MUST: `www.khayrukum.app` redirects to the apex domain (DEP-04).

### 2.2 Hub sections (order, with card sub-lines)
1. Header — since v3.1 the green plate of VIS-04, from edge to edge:
   - group icon;
   - «خيركم من تعلّمه»;
   - «خيركم من تعلّم القرآن وعلّمه» followed by «رواه البخاري»;
   - the line «رفيقك في حفظ القرآن الكريم وإتقانه…» (`SH.tagline`), kept under the hadith (owner 2026-12-23: the question whether it moves to «عن التطبيق» is open; it stays until he asks).
2. «تابِع» (v3.0, HUB-12): the places left last, as links — «وِرد اليوم: <n صفحات>» (today's pages of the plan), «المصحف: الصفحة <p>», «آخر ما استمعت إليه» (`range/?resume=1`); not drawn when there is none. Since v3.1 (VIS-04) one panel of rows, each with its icon, lifted over the plate.
3. «اليوم»: «خطة الحفظ» (PLN-18); «مراجعة الأخطاء» (was «وِرد اليوم» until v3.0: the word «وِرد» is kept for the plan's pages), with «ما أخطأت فيه يعود إليك في موعده حتى يثبت»; «الاختبار العشوائي».
4. «القرآن الكريم»: «المصحف»; «الاستماع والتكرار» (opens on the Quran of the reciter chosen, `range/?m=quran`); «اختبار أي مدى» (QZ-14: the Baqarah exams are inside it).
5. «تحفة الأطفال»: «متن تحفة الأطفال»; «اختبار تحفة الأطفال», with its `card` sub-line and the tail «مع تلاوة كل بيت» (or «الصوت قريبًا» while audio is disabled, AUD-40); «الاستماع إلى التحفة» (`range/?m=tuhfa`), shown when the build has audio; the line «الاختبار القادم: <card>» for each Tuhfa exam with status `soon`.
6. «سجلّك»: «سجلي», with «نقاط قوّتك، وما تحتاج إلى مراجعته، وجميع إجاباتك».
(Before v3.0 the sections were «اختبار شامل», «الخطة», «اختبارات الحفظ», «التجويد», «للاستماع والتكرار»; the usability review of 2026-12-22 found that their names did not say what was in them and that the listening card was last, 1478 px down — HUB-11.)
7. Footer (IA-04).

---

## 3. Functional requirements

### 3.0 Global (GEN)
- **GEN-01** MUST: All visible text is فصحى.
  - *AC:* the content lint passes (TST-12).
  - Today `random-data.json` contains colloquial text (e.g. «كمّل بعد الآية», «البيت ده عن إيه؟», «وإنت تقول أول اللي بعدها»). It is replaced by the فصحى wording of the exam pages.
- **GEN-02** MUST: UI strings live in `assets/js/core/strings.ar.js` or in data files. Strings that only one page uses may live in a sibling `strings.<group>.ar.js` (today `strings.pages.ar.js`: history, plan, settings, about, privacy), so that the other pages stay inside NFR-PERF-03; the lint treats these files alike.
  - Exception: static `<title>` and `<h1>` in HTML. TST-12 checks that they equal their entries in `strings.ar.js`.
- **GEN-03** MUST: Numbers use Arabic-Indic digits with no grouping, through one formatter (`Intl.NumberFormat('ar-EG',{useGrouping:false})`). Decimals use «٫», e.g. «٠٫٥×». Percentages use «٪». Dates use Arabic names (`ar-EG`, Gregorian).
- **GEN-03a** MUST (owner 2026-12-06, on his phone: «النقطة دايما بتبان صفر بالعربي ده عموما في السايت كله عامل لخبطة»): the middle dot «·» is never used as a separator: beside Arabic-Indic digits it reads as a zero («· ١١» as «٠١١»). Parts of a line are separated by a spaced dash « – » everywhere (strings, data titles, the Claude pages).
- **GEN-04** MUST: Every page has `<html lang="ar" dir="rtl">`. Arrows follow the reading direction: «التالي ←» and «→ السابق».
- **GEN-05** MUST: If storage is unavailable, each page shows this warning once, and the tools still work in memory: «هذا المتصفح لا يسمح بحفظ تقدّمك، فستبدأ من جديد في كل مرة. افتح الرابط في Safari أو Chrome العادي (لا التصفح الخفي) ليُحفَظ تقدّمك.»
- **GEN-06** SHOULD: Inside a known in-app browser (WhatsApp, Instagram or Facebook user-agent markers), the hub shows a dismissible hint: «للحفظ والعمل دون إنترنت، افتح الرابط في المتصفح». Dismissal is stored in `ui:inapp`.
- **GEN-07** MUST: Destructive actions that erase more than one item ask for confirmation inline, never with `window.confirm`. Inline confirmation means a «امحُ…» button paired with «تراجع». Two single-item actions are exempt, as in the baseline:
  - deleting one plan mistake («×»);
  - clearing the listening selection («امحُ»).
- **GEN-08** MUST: Every page states «يُحفَظ تقدّمك على هذا الجهاز فقط». In addition:
  - Pages that show Quran text add «المصحف هو المرجع عند أي شك».
  - Pages that show Tuhfa text add «فإن وجدت فرقًا عن نسخة المتن التي معك فنسختك هي المرجع، وأرسل إلينا لنصحّحه», with a `mailto:info@khayrukum.app` link. The link is prefilled with the page, the app version, and the bayt number of the item currently playing or last revealed, if there is one.
- **GEN-09** MUST: No horizontal page scroll at the widths and text sizes in NFR-A11Y-06.

### 3.1 Hub `/` (HUB)
- **HUB-01** MUST: The hub shows the sections in 2.2. Every card links within the site. External links appear only on «عن الموقع». `mailto:` links are allowed anywhere.
- **HUB-02** MUST: Each exam card, including the Tuhfa exam, shows a bar and «<graded> من <total> · <pct>٪ صحيح» once the current attempt has at least one grade.
- **HUB-02b** MUST (v2.9, QZ-14): the Quran exams have no card; the card of «اختبار أي مدى» says how many questions were answered and the share answered right — the questions answered in the exams and the verses answered in «أكمل بعد الآية», each counted once.
  - `total` = questions in the exam's current data that are gradable in exam context (random-number is excluded).
  - `graded` counts only qids present in the current data.
  - `pct` = ok ÷ graded.
  - *AC:* grading 3 of baqarah-1's 59 questions, 2 of them ok, shows «٣ من ٥٩ · ٦٧٪ صحيح».
- **HUB-03** MUST: The random card shows «اختبار جارٍ: السؤال <i> من <n> · <d> مُقيَّم» while a set is unfinished, «آخر اختبار: <ok> صحيح من <n>» after a set is finished, and nothing when there is no set.
- **HUB-04** MUST: The history card shows «<n> إجابة · <pct>٪ صحيح · آخر مراجعة <when>». `<when>` is the weekday name if the last event was within 6 days, otherwise the date (e.g. «٣ نوفمبر»).
- ~~**HUB-05**~~ retired in v2.8: replaced by PLN-18.
- **HUB-06** SHOULD: When all Tuhfa audio is cached, the listening card shows «الصوت محفوظ للعمل دون إنترنت ✓». (OFF-23 is merged into this requirement.)
- **HUB-07** MUST: When not running standalone, the hub shows an install card «أضِف الموقع إلى شاشتك الرئيسية». It can be dismissed for 30 days. On an iPhone (VIS-04) «ثبّت التطبيق» shows the steps for its iOS and hides them again (`aria-expanded`); tested since 2026-12-23 at the reviewer's request (TST-110).
  - Android and Chromium: an install button driven by `beforeinstallprompt`.
  - iOS: written steps. The steps are kept in `strings.ar.js` for each iOS major version and chosen by the detected version. iOS 26 moved Share into the «•••» menu and added the «فتح كتطبيق ويب» toggle.
- **HUB-08** MUST: In iOS standalone mode with empty storage, the hub shows once: «إن كان لك تقدّم محفوظ في Safari فانقله من الإعدادات ← النسخ الاحتياطي». iOS keeps home-screen storage separate from Safari storage.
- **HUB-09** MUST: The hub shows «جاهز للعمل دون إنترنت» after precaching completes (OFF-03).
- ~~HUB-10~~ Merged into 2.2 item 4.
- **HUB-11** MUST (v3.0, owner 2026-12-22: «في سهولة الاستخدام ان المستخدم يفهم الخريطة بسهوله»): the hub is ordered by what the reader does — continue, today, the Quran, the Tuhfa, the record (2.2). Each section's name says what is in it.
- **HUB-12** MUST (v3.0): «تابِع» (2.2 item 2) lists only what exists on the device: the plan's pages due today (counted as in QZ-15), the mushaf page last open (`ui:mushaf`), the last range heard (`range:prefs.recent`). One tap each.
- **HUB-13** MUST (v3.0): the pages that show a stretch of the Quran lead to each other for that stretch (`core/go.js`): every page card of «خطة الحفظ» (today's, the new page, each stretch of «البعيد») has «▶ اسمع» (`range/?m=quran&u=P&a=<p>&b=<q>`), «في المصحف» (`mushaf/?p=<p>`) and «اختبرني» (`quiz/?by=page&from=<p>&to=<q>`); «اختبار أي مدى» has the first two for its span (its first and last page); «المصحف» has the other two for the pages shown (both faces on a wide screen). «▶ اسمع» is left out of a build without audio (AUD-40), as the hub leaves out its listening cards; a range of `range/` that the chosen recitation does not have says «هذا الموضع غير مسجَّل في هذه التلاوة بعد…» instead of playing another without a word (HUB-14).
- **HUB-14** MUST (v3.0): `range/?m=quran` opens on the Quran of the reciter chosen (AUD-51); `&u=<P|Q|S|A>&a=<n>&b=<n>[&s=<sura>]` opens on that range in it (the units and numbers of the record of RNG-18), it is kept as the page's choice, and the player comes into view (RNG-20). A range that is not in the material is ignored.

### 3.2 Plan «خطة الحفظ» `/plan/` (PLN) — v2.8, owner request 2026-12-05
PL-01…15 («خطة تثبيت البقرة») are retired in v2.8 and replaced by this section. The design, the evidence and the
owner's answers are in `docs/MEMORIZATION-PLAN.md`; logic in `core/hifz-logic.js`, strings in `core/strings.hifz.ar.js`.
Its model constants are provisional (§3.6 of the design) until fitted on the readers' own grades.

- **PLN-01** MUST: The plan works on any pages of the Madinah mushaf (604 pages, `meta.json`); the unit is the page. No sura is named in its code.
- **PLN-02** MUST: «إعداد الخطة» on the first visit: what is memorized (quick «جزء عمّ» / «سورة البقرة», or a sura, a juz' or a page range) with a strength each («متقن» / «متوسط» / «ضعيف»), a pace (PLN-15), the time of day, the next new page, the session day and whether there is a partner. The first review of every page is spread over its cycle in mushaf order (a few pages a day).
- **PLN-03** MUST: When the old plan `plan:baqarah` exists, the set-up starts from it: Al-Baqarah by rub' pairs, a pair confirmed and clean «متقن», the others «متوسط», its open mistakes carried over. `plan:baqarah` is never changed.
- **PLN-04** MUST: Pages can be added to a running plan from «الإعدادات».
- **PLN-05** MUST: «اليوم» lists «القريب», «الجديد» and «البعيد», each with its count and estimated minutes; far review comes in runs of consecutive pages, most fragile first within the day's minutes; «راجِع أكثر» adds pages; what does not fit is spread over the next days.
- **PLN-06** MUST: A page row shows the page's opening words from the Tanzil text (or page and verse numbers until the sura's text is loaded), «ص <n> · <sura> <from>–<to>», its strength or day in «القريب», and the grade buttons «متقن», «متردد», «ضعيف».
- **PLN-07** MUST: A grade updates the page's strength (FSRS-style stability and difficulty, design §3.6); the first grade of a day counts, another replaces it, the same grade tapped again clears it. A far page graded «ضعيف» by a partner or the voice (or twice by the reader) goes back to «القريب» for a short repair.
- **PLN-08** MUST (owner 2026-12-05): The partner's grade and the voice check (PLN-21) count fully, the reader's own grade half; the reader's grades alone never move a page to «البعيد» and stop its stability at 45 days.
- **PLN-09** MUST: «القريب»: daily for seven days after a page is learned, then at gaps up to a week; it moves to «البعيد» after 30 days with eight clean recalls, the last three clean, and one clean full-weight check.
- **PLN-10** MUST: Every far page comes at least every 14 days while it is being consolidated (two clean far reviews) and every 30 days after (owner 2026-12-05); earlier when the model says it is fading.
- **PLN-11** MUST: The gate on new pages (owner: advise, do not lock): open; «أتممتَ جديد هذا الأسبوع»; «أكمل ما بدأت» when the near or far review is behind; a consolidation day after three days away, a failed morning recall, or weak near pages. «احفظ جديدًا على أي حال» is always offered and recorded.
- **PLN-12** MUST: A new page: the steps (listen, chunk by chunk, link, recite the page, before sleep) as a checklist; the next morning it is recited first and moves to «القريب» unless «ضعيف». After the end of the mushaf (Juz' Amma) the next page is the first page of the juz' before.
- **PLN-13** MUST: «الجلسة» (marked on the session day): this week's new pages as one run with the two pages before, the ten weakest far pages, three starts from weak far pages. With a partner the grades there are the partner's.
- **PLN-14** MUST: «الخريطة»: the plan's juz' as page cells coloured by track and strength (with a legend); a tap shows the page, its track, strength, last recitation and open mistakes.
- **PLN-15** MUST: Pace presets «خفيف» (20 min, 1 new page a week), «معتدل» (40, 2 — the default, owner 2026-12-05), «مكثّف» (75, 5), «مراجعة فقط» (20, 0); minutes, new pages a week, session day, partner, time of day and the next page can be changed.
- **PLN-16** MUST: Mistakes are recorded per page, shown on the page while open and close after three clean recitations of it, or by «×». The old plan's mistakes show at the top of «اليوم» until closed.
- **PLN-17** MUST: The plan is kv `plan:hifz` (DATA-51), in the backup with its own shape check; on import the newer copy wins.
- **PLN-18** MUST (replaces HUB-05): The hub card «خطة الحفظ» shows a bar of the memorized pages' strength and «محفوظك <n> صفحة · قوته <p>٪».
- **PLN-19** MUST (NFR-FEEL): A grade updates the page, the ring and the sticky «التالي» at once; the page the reader acted on keeps its place on the screen; on opening, the first undone item is brought into view.
- **PLN-20** MUST (owner 2026-12-05: the whole Quran's text now): every sura's Tanzil text is in the build (`import-tanzil.mjs`); the suras of the recitation collections, Al-Fatiha and Al-Baqarah are precached, the others are kept once read (OFF-05a), and the plan fetches the suras of its pages when it opens so that they work offline.
- **PLN-20a** MUST (v2.9, 2026-12-06: fourteen more recitation parts, At-Tawba … Ta-Ha): the texts of all recited suras no longer fit the precache (OFF-05). Precached: Al-Fatiha, Al-Baqarah and the recited suras of juz' 30 (`source.json` `precache`); every other sura (`recited` lists those with a recitation) is kept once read, a range chosen online has read its suras, and «حمّل كل التلاوات» fetches the text of every recited sura.
- **PLN-21** MUST (owner 2026-12-05: «ضيف كمان التسميع»): every page row has «سمّع الصفحة بصوتك» (REC-01…05) when a model is in the build: up to five minutes recorded, heard in 30-second windows with 5 s overlap (the second opinion of REC-03 only fits one window), every word marked; the page grade is `gradeOfPage` (`core/recite-page.js`): «متقن» up to 4 % of the words marked, «ضعيف» only above 15 % or with a run of five missing words (a verse left out) above 8 %, else «متردد». Measured by `asr-bench --pages` 2026-12-05 (TST-81): on pages recited correctly the windows leave a median 1.7 % of the words marked (90th percentile 9.7 %); a verse left out is caught (a run of missing words) on 17 of 18 pages; one word cut out of a whole page is not told apart (it is on one verse). The reader corrects a wrong mark by tapping the word (REC-05).
- **PLN-22** SHOULD (phase 2 of the design): «وضع الشريك» (marks on the text), exam answers as probes of the page, page drills, look-alike verses on the page card, the scaffolds of a new page.
- **PLN-23** MUST: The plan's guidance is marked «الخطة من إعداد الموقع · لم تُراجَع بعد» (CNT-01).
- **PLN-24** MUST: Everything works offline (rule 2).

### 3.2b «متن تحفة الأطفال» `/matn/` (MTN) — v2.9, owner request 2026-12-06

Owner, on the Claude pages the same day: «حط التحفة كمان» (beside «المصحف»), then «مش لازم تبقى على شكل المصحف و خلي كل الأبيات قد بعض و رقم البيت في النص مش حلو ممكن عاليمين و في النص شكل ما», then «ودي عالسايت شكلها كده تمام».

- **MTN-01** MUST: `/matn/` shows the whole poem (61 abyat, `data/tuhfa/abyat.json`, never retyped) as a plain book of poetry, not in the look of the mushaf; the hub lists it under «التجويد».
- **MTN-01a** MUST (owner 2026-12-06, on the trial site: «شكل الصفحة هناك اوحش، أصغر او ناقصة حاجة»): the page looks as on the Claude pages — a tall paper page (0.64 wide to high) with its shadow, the chapter and the poem's name at its head, the rows spread over its height; on a wide screen the two pages take up to 68 rem and as much as the height of the screen lets them.
- **MTN-02** MUST: The poem stands on fixed pages of thirteen rows (`core/matn-logic.js`): the title, a chapter title before its first bayt and never at the foot of a page, one bayt a row. A bayt is always on the same page and the same face («الوجه الأيمن» for odd pages), whatever the screen.
- **MTN-03** MUST: One page at a time on a phone held upright; two facing pages, the odd one on the right, when the view is at least 47.5 em wide or wider than 11:10. «→ ←», a sideways swipe (right goes forward) and the arrow keys turn the page; a chapter select jumps to the page of its first bayt.
- **MTN-04** MUST: Every bayt has the same width: its number at the right edge, both hemistichs stretched to the same width, a small ornament between them. One type size for the whole poem, the largest at which all but the eight longest hemistichs fill half a row; those eight are set smaller, never cut.
- **MTN-05** MUST: A tap on a bayt shows under the pages the bayt, its number and its «الشرح» with the examples from the Quran (STG-35), marked «من إعداد الموقع · لم يُراجَع بعد» (CNT-01); a bayt whose text is still under review says «قيد المراجعة». A second tap closes it. `?b=N` opens on that bayt.
- **MTN-06** MUST: The last page and «ملء الشاشة» are kept on the device (`ui:matn`).
- **MTN-07** MUST (owner 2026-12-06: «ليه ملء الشاشة في الصفحات تحفة و قرءان مش بتملا الشاشة كلها زي شاشة العرض؟»): «ملء الشاشة» is the whole screen, as «وضع العرض»: the pages cover everything (and the browser's own full screen is entered where it has one), only the page buttons stay at the foot, and a tapped bayt's explanation opens above them. On a phone held upright the page takes the whole height. «صغّر العرض» (or leaving the browser's full screen) brings the page back.
- **MTN-08** MUST: Works offline (rule 2): the poem and its explanation are in the precache.

### 3.2d «مراجعة المالك» `/admin/` (ADM) — v2.9, owner request 2026-12-06

Owner: «في الويب سايت اعمل صفحة ادمن ليا انا بس فيها لينكات لاي حاجة مشكوك فيها و اراجعها انا من هناك و اديك فيدياك علطول ب باسوورد»; asked how his notes should reach the developer, he chose «زرار انسخ وألصقه هنا».

- **ADM-01** MUST: `/admin/` is the owner's page. The hub does not link to it and it asks not to be indexed. It opens after a password whose SHA-256 is `config.json` `admin.hash`; a device that entered it stays in (`admin:open`). The site has no server: the password keeps the page from the group, it is not a store of secrets, and nothing on the page is secret.
- **ADM-02** MUST: What is listed comes from `data/review.json` (`tools/review-list.mjs`, checked by `npm run validate`): every verse start of the recitation that is less certain (`q` = fallback, amb, nopause), those of `data/source/review/priority.json` first and the others on demand; every bayt's «الشرح» (a link to `/matn/?b=N`); every look-alike tip summarised from the two books (EX-33), shown whole with its source.
- **ADM-03** MUST: A verse start is checked by ear on the page: «ما قبلها» plays the eight seconds that end exactly at the start, «من بدايتها» plays twelve seconds from it (four and six at first: «الجزء المسموع صغير»); ± 0.1 s and ± 0.5 s move the start and play it again, until the first word is heard whole and nothing before it. The words on each side of the start are shown from the site's text.
- **ADM-04** MUST: Verdicts: a verse start — «صحيحة», «صحّحتُها بالإزاحة» (with the shift), «لا أستطيع تحديدها»; a sharh or a tip — «صحيح», «فيه ملاحظة»; a free note on every item. They are kept on the device (`admin:review`) and the page says how many items were reviewed.
- **ADM-05** MUST: «انسخ الملاحظات» copies every verdict as one line each (`verse m21 9:11: shift +0.4 «…»`, `sharh 3: ok`, `tip baqarah-1/lookalikes/55: note «…»`) for the owner to paste to the developer. Nothing is sent anywhere by the page.
- **ADM-06** MUST: Works offline for what is on the device (rule 2); a part's sound plays as on the listening page (the cache, AUD-06).
- **ADM-07** MUST: All text is فصحى (rule 3); part ids and the copied lines are for the developer and stay as they are.

### 3.2c «المصحف» `/mushaf/` (MSH) — v2.9, owner request 2026-12-06

Owner, on the Claude pages: «عايزه يبقى مصحف المدينة و على صفحتين عشان الذاكرة البصرية تميز الوجه اليمين من اليسار»; «الشكل مختلف عن شكل المصحف الحقيقي و الخط مختلف و اسم السورة خارج بره الاطار … عايز الشكل يبقى شبه الحقيقي بالعلامات الارباع» and chose «خط المجمع في المصحف بس»; his mushaf's page 121 starts at المائدة ٧٨ (the newer print); then, of the site: «مودتش كل حاجة هناك ليه؟ فين المصحف».

- **MSH-01** MUST: `/mushaf/` shows the Madinah mushaf a page at a time, 15 lines a page with the line breaks of the print, in the print's own page fonts (KFGQPC «QPC v2», one font per page). This is the one exception to rule 4 (CLAUDE.md): on this page the glyphs are the print's; `tools/mushaf/import_site.py` fails unless every word stands for a word of the Tanzil text, verse by verse.
- **MSH-02** MUST: The print is the newer Madinah print. `meta.json` `pages` are its page starts (25 differ from Tanzil's table of the older print; `tools/import-tanzil.mjs` keeps them), so the plan (PLN-01), the page ranges of the listening page and the exams count the same pages as the reader's mushaf. A plan made before this change keeps its page numbers: a page then differs by a verse or two at its edge on those 25 pages.
- **MSH-03** MUST: Two facing pages, the odd page on the right, when the view is at least 47.5 em wide or wider than 11:10; one page on a phone held upright, its binding edge drawn on the side it is bound and its side named («الوجه الأيمن» / «الوجه الأيسر»). «→ ←», a sideways swipe (right goes forward) and the arrow keys turn the page.
- **MSH-04** MUST: The page looks like the print: paper and frame colours, the sura name inside its frame with «آياتها» and «ترتيبها», the basmala line, the name of the sura and the juz' at the head of the page.
- **MSH-05** MUST: Where a rub' begins, a note in the outer margin beside the print's ۞ names it («ربع الحزب ٥٩»), outside the frame.
- **MSH-06** MUST: Sura, juz' and page number each jump to their page; they follow the page shown.
- **MSH-07** MUST: The page fonts (96 MB) are never in Git: `tools/mushaf/fetch-fonts.mjs` fetches them from the commit pinned in `tools/mushaf/qpc2.json` and checks each sha256; the build copies them when all are there (`config.json` `mushaf.enabled`), else the page says it is not in this build and the hub does not list it. A page's font and lines are fetched when it is opened (the two faces before and after too) and kept on the device once read (`khayr-data-v1`), so a page that was opened reads offline (rule 2, as OFF-05a for the suras outside the precache).
- **MSH-08** SHOULD: A tap on a word marks its verse on both faces and names it («المائدة ٧٨ · ص ١٢١»); a second tap clears it.
- **MSH-09** MUST: The last page and «ملء الشاشة» are kept on the device (`ui:mushaf`); `?p=N` opens page N. «ملء الشاشة» hides everything but the pages and the page buttons. «ملء الشاشة» behaves as MTN-07.
- **MSH-10** SHOULD: A page that is in «خطة الحفظ» shows its strength beside its number.
- **MSH-11** MUST: When a page's font or lines cannot be fetched the page says so with «أعد المحاولة»; nothing is drawn in a wrong font.
- **MSH-12** MUST (LIC; owner 2026-12-06: «الجزء اللي تحت ده مش لازم يبان هنا ممكن في صفحات الانفو»): the sources of the page (the King Fahd Complex fonts, the layout data of Quran.com) are named in «عن التطبيق», not under the pages. Their terms are LIC-25.
- **MSH-13** MUST (v2.9; owner 2026-12-07: «انا كنت فاكر اني ممكن افتح المصحف و المدى شغال»): the recitation goes on in «المصحف». The listening page shows «تابِع في المصحف» for a Quran range; the link carries the range, the verse being heard and whether it repeats (`?from&to&at&loop`, read before the address is made canonical). The mushaf opens on that verse, marked, and one tap («أكمل التلاوة») plays the same range from it: a new page cannot sound without a tap. With no range handed over, the button plays the shown face or faces, from the marked verse if one is marked. The verse being heard is tinted and its page is turned to; the lock screen shows the range's clock (AUD-43). The page plays through `core/audio.js`, so the listening page's graph stays within its budget.
- **MSH-14** MUST (v2.9; owner 2026-12-10: «ينفع لما يكون المدى شغال و انقل عالمصحف تعلم كلمة كلمة برضه زي شاشة العرض؟»): while the recitation plays in «المصحف», the **word** being heard is marked (the accent colour, on the tint of its verse), from the measured word times of the part (STG-34), by the same rule as «وضع العرض»: the last word whose time has come, none before the verse's first word sounds; a word number may go back. A word of the page is the n-th word of its verse (a verse number standing alone is no word; no verse of this print crosses a page: checked over the 604 pages, 2026-12-10). Four items of the print stand for two words each (2:181, 8:6, 13:37 «بعد ما», 37:130): the importer writes the count as a fourth element and such an item is marked while either of its words is heard. While a basmala is heard no word is marked. A words file that fails to load is asked for again after 15 s, not at every tick. The verse number drawn with a verse's last word takes that word's colour (the print's glyphs are one item). A part without word times keeps the verse's tint only.
- **MSH-14a** MUST (v2.9; owner 2026-12-10, on his phone: «في التلاوة ليه بتحط خط تحت الكلمة»): a verse that has word times is marked by the word being heard alone, as in «وضع العرض» (STG-32: nothing else is marked) — the tint of the whole verse, which in the page fonts sits as a band under each word, is drawn only for a verse without word times (MSH-13). While a part's word times are still coming nothing is tinted (it would flash at the first verse of every part); a part without them, or whose file cannot be fetched, keeps the tint.
- **MSH-15** MUST (v2.9; owner 2026-12-10: «لما بدوس عالاية بتبقى سيليكتد من غير اي اضافة، ممكن نظهر التفسير تحت»): a tap on a verse (MSH-08) also shows its tafsir — «التفسير الميسر», the imported text, with its source named — in a sheet at the foot of the screen (at most 40 % of its height, scrolling inside), also in «ملء الشاشة» above the page buttons. The page gets room under it and the verse tapped is scrolled clear of the sheet, never left behind it. A second tap on the verse, «×» or Escape closes it; a tap on another verse replaces it; turning to pages that do not hold the verse closes it. The room under the page stays until the page is drawn again (taking it away would move the page under the finger). The sura's tafsir file is fetched at the first tap and kept by the service worker; while it comes the sheet says so, and a failure offers «أعد المحاولة». Every sura has its tafsir (TAF-01: the importer demands all 114 since 2026-12-10; suras 22–78 were fetched that day from the same pinned commit, sura 21 compared byte for byte). A verse marked by the hand-over from the listening page (MSH-13) opens no sheet by itself; its first tap opens it. Not done: on a wide screen in «ملء الشاشة» the centred pages move up when the sheet opens; the word being heard is not scrolled clear of an open sheet; the page's verses are not reachable by keyboard (older than this).
- **MSH-17** MUST (v2.9; owner 2026-12-21: «لما اكبر في العرض ياخد الشاشة كاملة و الزراير تختفي و تظهر لما ندوس زي شاشة العرض», for «المصحف» and «تحفة الأطفال»): in «ملء الشاشة» the page takes the whole screen and the bars lie over it; they fade three seconds after the last touch, and come back on a tap, a key or a focus. A tap that only brings them back does nothing else; a tap on a word or a button does what it does and the bars come back after it (never under the finger); a tap on the page beside the text hides them at once. While «التسميع الحر» or the tafsir sheet is open the bars stay and the page keeps the room between them (NFR-FEEL-08). A button reached by the keyboard keeps them. The bars also stay while the sharh of a bayt is open (`mt-sh`). Tests: `feel.test.mjs` TST-101 b (fills the screen, fades, a tap brings them back and turns no page), `range.test.mjs` MSH-15 6c, `e2e.test.mjs` MSH-17 (the poem: fades, comes back, stays with the sharh, never idle out of full screen).

### 3.2e «التسميع الحر» (FRE) — in «المصحف» (v2.9)
Owner, 2026-12-10: «عايز فيتشر جديد تسميع حر تفتح المصحف فاضي و تسمع اللي بيسمع و تروح للموضع الصح و تكمل و تظهر الايات اللي اتصححت بالنتيجة». His choices the same day: the mushaf page with its words hidden; the place found from the first words recited; a mistake is marked and the recitation goes on; a grade for each verse, and for the page in «خطة الحفظ».
- **FRE-01** MUST: «تسميع حر» is a button under the pages of «المصحف», shown where the voice check is (REC-01: the model in the build, a microphone in the browser). It needs the words of the whole Quran as the recitation check compares them: `data/quran/find.json`, written by `tools/gen-find.mjs` from the Tanzil text (`--check` in `npm run validate`), never shown; fetched at the first use and kept by the service worker (not precached: 0.7 MB, about 190 KB as transferred).
- **FRE-02** MUST: the place is found from what is heard, anywhere in the Quran (`core/free-logic.js`): the sound is cut at pauses and heard piece by piece as in REC-08 (so the first result comes after about ten seconds); the words heard are looked for as runs of three in a row (compared without long vowels: the mushaf's spelling against the recogniser's), and a place is taken only when at least three runs lie on one line of the text and the next best place has two fewer — look-alike verses share runs, and a wrong place is worse than waiting for the next piece. Until then the pieces are kept and searched together, and the status line says it is looking; what precedes the place (an isti'adha, a basmala) is not judged.
- **FRE-03** MUST: a level meter beside the button moves with the voice from the moment the microphone is open (owner 2026-12-10: «مفيش حاجة تبين ان الصوت شغال»; the first cut drew it with a class that had no style); while it goes on the page's words are hidden (also the basmala line; the sura names until a place is found); the page of the word last judged is turned to, and each word judged appears in its place with its mark — right in the ink of the print, near, wrong (underlined), not recited (struck through, shown so that the reader sees what was missed) — and the recitation goes on. An item of the print that stands for two words takes the worse mark. No word can be picked (nor its tafsir read) in this mode. The screen is kept awake. The recitation of the reciter stops when it begins.
- **FRE-04** MUST: each piece is compared with the words that follow the last word judged, and what a reader does in a long recitation is not held against him (measured by the reviewer of 2026-12-10 on the ordinary spelling of the whole text, `data/source/quran-simple-clean.txt`, with made-up recogniser errors; the numbers are his harness's, before → after):
  - words repeated after a breath are not judged again as new words (false «wrong» with 1–3 repeated words at each piece: 377–556 of 14,868 words → 2); the comparison is the `tight` one of `recite-check.js`: two surplus words are not glued onto the next word, and a heard word that is not the expected one costs more as that word than as a surplus word;
  - the isti'adha anywhere and the basmala between two suras are no words of the text (first verse of a sura damaged at the 112 sura starts, three ways of cutting the pieces: 50–112 → 0, 0 and 1);
  - a piece that does not fit where the recitation was is looked for near by (24 words back — the reader repeats, the later reading of a word wins — to 50 words on), beginning at its first word that stands on its own word and as far back as the words before it are the words heard before it — a long verse repeated whole is judged again from its first word (a verse begun again inside one piece: 117 of 200 recitations with false marks → 28). A place further on than the piece is long is taken only on three right words and most of the piece — two common words that happen to stand there are not a place (one piece of 2–4 words from elsewhere: 200–988 words struck «not recited» in 400 trials → 0–110), then anywhere in the Quran (the reader went elsewhere: nothing between is judged);
  - a piece found nowhere — a noise, a word to someone, something the recogniser made up — is not judged at all: it is kept and looked for with the next piece, and the words it may have been are left unjudged, not «not recited» (one made-up piece in place of a real one: 411 verses graded «خطأ» in 200 recitations → 0; during a silence: 236 → 1);
  - words skipped inside a piece are «not recited»; so are the words between the last word judged and a place found at most 50 words further on.
- **FRE-05** MUST: «انتهيت» hears what is left (a minute at most once a place is known), closes a last verse left with one or two words unjudged, then a sheet gives the result: the verses every word of which was judged, each with its grade (REC-04's rule) or «لم تُقرأ» for a verse skipped whole, their counts, and a tap on one turns to its page. Kept:
  - for **every verse recited whole**: the grade of «أكمل بعد الآية» of the verse before it (`quiz:g`, QZ-04) and one history event (QZ-08; all events of a recitation are written at once, under a session of its own). The first verse of a stretch is kept too (owner 2026-12-12, asked whether it should be: «اه»; until then it was not, as it was not recalled from the verse before it). A verse skipped was not recited and is not kept; the Quran's first verse has no verse before it, and the 29 verses never asked in «أكمل بعد الآية» (QZ-04) have nothing to grade;
  - where every verse of a page was recited and the page is in «خطة الحفظ»: a review of that page by voice (PLN-07, weight 1) with the page's own grade (PLN-21 `gradeOfPage`, not a verse's rule), in the list it is in today (read from the day's plan before any grade: a page due today stays in its list); the sheet names the page and its grade.
  A verse recited in part is not graded. «تم» shows the mushaf again; «سمّع مرة أخرى» starts over. The marks on the pages are for the session; the grades are what is kept. The reciter's player is hidden while the mode is on.
- **FRE-06** MUST: nothing is lost by a failure: a microphone that does not open, a model or data that cannot be fetched, a sound too weak say so in the status line and the mushaf is shown again; a failure or a long wait after the place was found still gives the result of what was judged. The words of the Quran (FRE-01) are fetched when «المصحف» opens, so that the first recitation can be offline. Leaving the page ends the recitation and closes the microphone.
- **FRE-07** MUST (owner 2026-12-13: «المفروض ماينقلش الصفحة في وسط القراءة و يقول غلط», after he slipped from 2:208 into 2:169, both after «إنه لكم عدو مبين», and the page turned to 2:169): once the place is known, a piece found only more than 200 words away (about a page; nearer is a repeat or a skip, FRE-04) is a slip, not a move: the page stays, and the words due here — as many as were said, to the end of the verse — are marked wrong. The place moves only when six pieces in a row go on at that other place (the reader chose to recite from there, or the first place was a look-alike); then those wrong marks are taken back and the pieces are judged where they were said. A reader who goes back to where he was is judged there again (the later reading wins). A recitation that ends in a slip keeps its wrong marks (the verses due are graded); the same far piece said again is no going on there.
- **FRE-08** MUST (owner 2026-12-20: «في موود التسميع عايز اول ما تتعرف على اول ايه تظهر كل اللي قبلها»): as soon as the place is found, the words of that page before it are shown, lighter, and not judged (they count in no result); so are the words before a place he moves to (FRE-07) or goes back to. The words after it stay hidden until recited. Tests: `tests/e2e/free.test.mjs` (FRE-02…05).
- Not done yet (to try on the owner's phone first): the second opinion of REC-05 on words marked wrong (the sound of a piece is not kept in this mode, so a long recitation does not fill the phone's memory); a result kept across a reload or when the page is left; an end by itself after a long silence; the word being judged is not scrolled into view on a tall page in «ملء الشاشة», where the row of the button also takes room above the page; very short pieces (3–5 words) can still fall behind; a reader who corrects a word and reads on in the same piece keeps the first mark (the later reading wins only when the repeat is most of the piece); a wrong last word of a piece shows as «not recited», not «wrong» (the grade is the same); a basmala cut across two pieces at a sura start; and everything above is measured on text, never yet on a real voice through the recogniser — how it writes the opening letters of a sura, how often it makes words up, how long its pieces are.


### 3.3 Exams `/exam/?id=…` (EX)
- **EX-01** MUST: The header shows the exam's title, under it its one short line (VIS-06: its card on the hub, e.g. «البقرة ١–٤٣ – ص ٢–٧»; a rub' of it: the exam's title), and the usage line «يصلح للمراجعة وحدك أو مع غيرك: يمسك السائلُ المصحف، ويجيب المُسمِّع. بعد كل سؤال اكشف الإجابة وقيّم نفسك.». The Tuhfa exam says «المتن» instead of «المصحف». Amended 2026-12-23 (the reviewer's finding, after VIS-06: the long sub-line «سورة البقرة · الآيات ١–٤٣ · من ص ٢ إلى ٧ في مصحف المدينة» was replaced by the card's line, owner «اعملهم»).
- **EX-02** MUST: The score line reads «نتيجتك: ✓ <ok> · متردد <mid> · ✗ <bad> · من <total> سؤال». It counts only the current data (HUB-02).
- **EX-03** MUST: Round tabs (`role="tablist"`) appear in data order.
  - Each gradable round shows «<graded>/<total>».
  - The tab bar is `position:sticky` at the top. It scrolls horizontally inside itself only. The selected tab is centred.
  - *AC:* at 375 px, after scrolling down 2000 px, the bar is still visible, and the document's `scrollWidth` equals its `clientWidth`.
- **EX-04** MUST: Baqarah rounds, with type IDs in brackets:
  - «قبل أن تبدأ» [summary]
  - «الصفحات» [pages]
  - «أكمل بعد الآية» [next]
  - «نهاية الموضوع» [topic-end]
  - «الكلمة المتكررة» [repeated-word]
  - «المتشابهات» [lookalikes]
  - «من وسط الآية» [mid-verse]
  - «السلسلة» [chain]
  - «رقم عشوائي» [random-number]
- **EX-05** MUST: Tuhfa rounds, with type IDs in brackets:
  - «قبل أن تبدأ» [summary]
  - «الأبواب» [chapters]
  - «أكمل البيت» [complete-hemistich]
  - «البيت التالي» [next-bayt]
  - «عمّ يتحدث هذا البيت؟» [bayt-topic]
  - «الرموز والحروف» [codes]
  - «من القرآن للتحفة» [quran-to-tuhfa]
  - «السلسلة» [chain]
  - «رقم عشوائي» [random-number]
- **EX-06** MUST: Each round shows its title and instruction from DATA-23. An exam's data may override them.
- **EX-07** MUST: «قبل أن تبدأ» renders the summary blocks (DATA-21): topic outline, page openings (derived from page metadata), look-alikes, and Tuhfa codes. It ends with «ابدأ الاختبار ←».
  - In the Tuhfa exam, each chapter line has «▶ استمع», which plays that chapter's clip. The button is hidden while audio is disabled (AUD-40).
- **EX-08** MUST: A question card shows «سؤال <i>», the optional ask line, and the prompt.
  - «…» is shown muted.
  - Quran fragments use Quran typography; Tuhfa fragments use the abyat style.
- **EX-09** MUST: «اكشف الإجابة» toggles the answer, and the button then reads «أخفِ». The answer lists its items (DATA-21), then the tip if there is one. Which questions are revealed is saved.
- **EX-10** MUST: The grade buttons «صحيح», «متردد» and «خطأ» use `aria-pressed`. They work whether or not the answer is revealed. Tapping the active grade clears it. History is written as in DATA-41. The card is tinted by its grade.
- **EX-11** MUST: In the Tuhfa exam, a revealed answer shows «▶ استمع إلى البيت» for the bayt of the answer's **first** bayt reference, as in the baseline. The revealed random bayt has the same button. While playing, the button reads «⏸ إيقاف». Only one item plays at a time. The button is hidden while audio is disabled.
- **EX-12** MUST: The random-number round is not graded in exam context.
  - Button: «اختر آية عشوائية» or «اختر بيتًا عشوائيًّا».
  - Shows a large number from the exam range, never the same number twice in a row, and «اقرأ الآية رقم <n>».
  - «اكشف» shows the verse or bayt.
- **EX-13** MUST: At the bottom, «→ <previous round>» and «الجولة التالية: <next round> ←». Both scroll to the round intro, below the sticky bar.
- **EX-14** MUST: On load, the last round is restored. If it has grades, the page scrolls to the first ungraded question (or the last question) and shows «تابعتَ من حيث توقفت: <k> من <n> مُقيَّمة في هذه الجولة.».
- **EX-15** MUST: The panel «المواضع التي تحتاج إلى مراجعة» lists every question graded متردد or خطأ in the current attempt, as «<tag> <round>: آية/بيت <refs> (<first 5 words of prompt>)», with the count «<k> موضع».
  - Empty state: «لا يوجد شيء بعد. اختر «متردد» أو «خطأ» لأي سؤال ليظهر هنا.».
  - Buttons:
    - «سجلي الكامل ←»;
    - «انسخ القائمة»: shows «نُسخت» for 1.5 s; falls back to selecting the text;
    - «ابدأ من جديد»: asks for confirmation with «سيُمحى تقييمك وجميع الإجابات المكشوفة.», «امحُ وابدأ» and «تراجع».
  - Reset clears grades, reveals and the random number of the current attempt. It never deletes history, and it starts a new session (DATA-41).
- **EX-16** MUST: Questions come only from the exam's data. Quran and Tuhfa text is always rendered from references (DATA-21), never from typed copies.
- **EX-17** MUST: Exam state persists across reloads, offline use and app updates.

### 3.3b «اختبار أي مدى» `/quiz/` (QZ) — v2.9, owner request 2026-12-08

Owner: «ممكن نغطي كل اجزاء القرءان الجاهزة عالسايت … بالجزء و بالسورة و بالصفحة و بالربع». One exam over any stretch of
the Quran. Nothing in it is written by hand: every round is made from the Tanzil text (CLAUDE.md rule 4), so it covers
all 114 suras. The written rounds (topic ends, look-alikes) stay in the exams of §3.3 and come rub' by rub', cited and
reviewed (rule 6). The outlines of «قبل أن تبدأ» are one file per sura since 2026-12-23 (QZ-19, DATA-64), written for
every sura in turn.

- **QZ-01** MUST: the span is chosen in one place — a kind («بالربع», «بالصفحة», «بالسورة», «بالجزء»), then «من» and «إلى»
  among the units of that kind (240 rub's, 604 pages, 114 suras, 30 juz'). The four kinds are four ways to choose the
  same thing, not four lists of exams. The page says how many verses the span holds and where it starts and ends.
- **QZ-02** MUST: changing the kind keeps the place: the unit of the new kind that holds the span's first verse.
- **QZ-03** MUST: «إلى» follows «من» (one unit by default) and is never before it.
- **QZ-04** MUST: «أكمل بعد الآية»: the end of a verse, the reader recites the next verse, reveals it and grades himself.
  The words shown are the least end of the verse that occurs once in the whole Quran (EX-31), from
  `data/quran/next-prompts.json`, made by `tools/gen-next-prompts.mjs` and checked in `npm run validate`: at least three
  words, reaching into the verses before it when the verse alone is not enough (464 verses), never across the start of
  its sura. 29 verses have no such end (mostly the opening letters) and are not asked. The last verse of a sura is
  answered by the first verse of the next, marked «أول سورة …».
- **QZ-05** MUST: a grade is kept on its verse (`quiz:g`), not on the span: any span that holds the verse shows it, and
  the page counts what was answered in the span shown. Pressing the same grade again clears it.
- **QZ-06** MUST: every grade is also a history event (`qid` `q/<sura>:<aya>/next`, source `quran`), shown in «سجلي» as
  «اختبار أي مدى»; the review of due questions asks it by its verse (QZ-17).
- **QZ-07** MUST: questions come in batches from a shuffled deck of the span, the verses not answered yet first
  («أسئلة أخرى», «السابقة» to go back), then «أعد المدى من أوله».
- **QZ-08** MUST: «أوائل الحروف» and «الإخفاء التدريجي» go through the span's verses in order, with the same tapping as in
  the exams (EX drill rounds).
- **QZ-09** MUST: a span may cross suras. The text of a sura is read when first needed and kept for offline use
  (`khayr-data-v1`); when it cannot be read the page says so and offers «أعد المحاولة» (§7.0: no dead ends).
- **QZ-10** MUST: the span, the round and the place in each deck are restored on return; `…/quiz/?by=<kind>&from=<n>&to=<n>`
  opens a span; the home page has a card for the page.
- **QZ-11** MUST (owner 2026-12-08: «ليه سايب امتحانات البقرة؟ مش دي خلاص متغطية بامتحانات المدى» — «ماتضيعش حاجة»): the
  written questions of the exams of §3.3 are part of this page. When the span holds their verses it shows their rounds
  («الصفحات», «نهاية الموضوع», «الكلمة المتكررة», «المتشابهات», «من وسط الآية», «السلاسل») after «أكمل بعد الآية», each
  with its count, and «قبل أن تبدأ» with the outlines and look-alike notes of those verses (the outlines come from
  `data/outlines/` since 2026-12-23, QZ-19; the look-alike notes still from the exams). A question belongs to one verse
  by the rule of EX-40. Nothing is copied or renamed: the questions keep their ids, their grades stay in the exam's own
  saved state (`exam:<id>`) and their history events keep their source, so every answer given in an exam is here and the
  reverse. The exams' own «أكمل بعد الآية» is the generated one: a grade given to it there moves, once, to the verse before
  its answer, unless that verse already has a grade.
- **QZ-12** MUST (2026-12-09): the exams' drills over any span, as in the exams: «رقم عشوائي» (a verse of the span by its
  number, recited then revealed), «ما رقمها؟» (the numbers offered are those of the verse's own sura inside the span),
  «رتّب الآيات» (four verses in a row, which may cross a sura's start; spans of four verses or more) and «خريطة الصفحة»
  (page and place of the verse). One card at a time, batches of ten (five groups), a miss comes back in the same batch,
  the first try is the history event (`q/<sura>:<aya>/<type>`); the place in each drill is restored on return.
- **QZ-13** MUST (2026-12-09): the voice check (REC-01…08) and the answer in the reciter's voice (AUD-14) on this page's
  questions, as in the exams: on every «أكمل بعد الآية» card (the microphone before the answer is shown; a right
  recitation shows the answer and grades the verse) and on the written questions whose answer is verse text. The marks
  of a written question are kept with the exam's own state (`exam:<id>`, `rec`), those of a verse in this page's state.
  Changing the round or the span ends a recitation in progress and the answer being heard.
- **QZ-14** MUST (owner 2026-12-08: «ليه سايب امتحانات البقرة؟» — «ماتضيعش حاجة»): with QZ-11…13 nothing of the Baqarah exams
  is missing here, so the home page no longer lists them: «اختبار أي مدى» is the one way into the Quran exams. Their
  addresses (`exam/?id=baqarah-N`, with or without `&rub=`) still open as before, for whoever kept one, with the same
  grades. The Tuhfa exam stays an exam page.
- **QZ-15** MUST (v2.9; owner 2026-12-12: «زود»): «من خطة اليوم» — when «خطة الحفظ» has pages, the picker offers today's pages of each of its lists («الجديد»: the page being learnt and those learnt today; «القريب»: the near pages due and yesterday's pages to recite in the morning; «البعيد»: the far pages taken today), each run of pages in a row as one choice («القريب: ص ١٢–١٤»). A tap makes it the span (by page) and brings the rounds into view; the choice that is the span shown is marked. The plan is only read here, on a copy: nothing of it is changed by this page.
- **QZ-16** MUST (v2.9; owner 2026-12-12: «زود», his wording «كمّل من حيث وقفت» written «تابِع من حيث توقفت»): under the picker, above the rounds, folded («تابِع من حيث توقفت (٣)»; open or folded as the reader left it): the last four spans left with something done in them (a deck moved on, an answer shown, a drill begun or answered), the latest first, each with its span, its round and how far it got («٨ من ٤٠»). A tap brings the span back with its round and its place in the decks something was done in, as they were — also when the span is chosen again any other way (the picker, a chip of today's plan, a link). The span shown is not in the list; one without progress is not kept. It is below the picker so that it never moves the «من» being used. (The span shown itself was already restored on return, QZ-10.)
- **QZ-18** MUST (v3.0, usability review 2026-12-22): when the text of the span cannot be read (offline, never saved), what the page said of the span before — the count of verses, the tally, its links, the round tabs — is cleared, so the message «…» with «أعد المحاولة» is the first thing under the picker; when the connection comes back, the span loads by itself.
- **QZ-19** MUST (v3.1; owner 2026-12-23: «نكمله ل باقي السور و يبقى فولدابل», and his answer 3 the same day: «الميسر + مقصد كل سورة»): «قبل أن تبدأ» shows the outlines of every sura that has a file (`data/outlines/NNN.json`, listed in `data/outlines/index.json`, DATA-64), not only al-Baqarah's. For the suras of the span (the files of those in the index are read with the span's text) it keeps the sections that hold an item whose first verse is in the span, and those items only; the exams' look-alike notes stay as in QZ-11. Everything is in Quran order: a sura's aim (CNT-04) once, above that sura's sections (since QZ-20 inside the sura's fold, above its sections), whatever part of the sura the span holds, and only when a section of that sura is shown — «مقصد سورة <name> عند <author>: «<the sentence>» – <book>», the book's name the link to its Shamela page (its tap target at least 24 px high, NFR-A11Y-02), in the small muted type that sets it apart from our text; a sura without an aim shows nothing in its place. A section is headed «الربع <k> – <sura> <from>–<to>: <title>» (the rub' that holds its first verse), or «سورة <sura> <from>–<to>» when the sura is one section; the verses of a heading never break across lines. An item with `src` shows «المصدر: …» with its link (CNT-02, which the quiz did not show before). The «ours» note heads the tab when a section shown is not reviewed; when an aim is shown it says that the aim is quoted and the rest is ours: «الملخص والتنبيهات من إعداد الموقع، ولم تُراجَع بعد؛ أما «مقصد السورة» فبلفظ صاحبه من الكتاب المذكور معه، دون عبارته التمهيدية، وعلامة «…» تدلّ على اختصاره.» A file that cannot be read never blocks the quiz: the span opens without those sections (QZ-18); a sura not in the index has none. No file holds the quiz (reviewer 2026-12-23, replacing a wait of up to 2 seconds): the rounds are drawn at once; `data/outlines/index.json` is precached, so when it names a sura of the span the tab «قبل أن تبدأ» is there at once, with «جارٍ التحميل…» inside it until the files arrive, and is removed only when, all of them answered, nothing of the span belongs in it. The tab never appears late, so the row of tabs does not shift sideways; a round saved as «قبل أن تبدأ» opens on it; the round the reader is on is not changed, and when what arrives redraws the tab or the row of tabs the focus stays on the control it was on (or on the tab of the round). A failed read of the span's text that belongs to a span already left neither clears the quiz nor shows the offline message. What arrives for a span the reader has left — outlines or the exams' questions and notes — is dropped (each load of a span has its number, QZ-11 included; tester 2026-12-23). The tab keeps its one name «قبل أن تبدأ» with no exam in the span (NFR-FEEL-09). TST-112.
- **QZ-20** MUST (v3.1; owner 2026-12-23: «نكمله ل باقي السور و يبقى فولدابل»; his answers with pictures the same day: Q1 «C مستويين», Q2 «B كله مقفول», Q5 «B أيوه، مطوية»): «قبل أن تبدأ» is folded. **The quiz:** one fold per sura of the span, headed «سورة <sura> <from>–<to>» (the part of the sura the span holds), holding the sura's aim line and, inside it, a fold for each of its sections, headed as in QZ-19; a sura whose span shows one section only (a sura of one section, or one rub' of a long sura) holds that section's list itself, headed by the section's heading (one tap, not two); the exams' look-alike notes are a fold inside their sura's. **Everything is closed when the tab opens** — a list of headings like a table of contents; a closed fold hides its aim line and its items, and is one row (its summary 2.75 rem high, a touch target; no room left for the hidden content). Native `<details class="panel sum">` / `<summary>` (Tab, Enter / Space, the expanded state read out; the focus stays on the summary); several may be open at once; no animation, a fold opens in place and nothing above it moves. What the reader opened is remembered per fold, not per span (`st.fold` of the page's saved state, keyed `s<sura>`, `<sura>:<from>` for a section, `l<k>` for look-alike notes), so a reload, or another span holding the same sura or section, shows it as it was left; the redraw when the files arrive keeps the focus on the summary it was on. **One key per section in every view** (tester 2026-12-23): a section of a long sura shown alone (its rub') is the same fold as that section inside its sura (`<sura>:<from>`), so opening or closing it in one view is seen in the other; a sura of one section keeps `s<sura>`. Above more than three folds one button «افتح الكل» opens every fold, both levels, and reads «اطوِ الكل» when none is closed; it folds them all; it changes no round; while more than one outline file is still coming its row is there already (so it never pushes the list down when the fourth fold comes; with one file pending, as for one rub', it is not drawn, so it does not flash; reviewer 2026-12-23), and a redraw keeps the focus on it. **Nothing on the screen moves when files come late** (tester and reviewer 2026-12-23): a sura that arrives is put in its place and the first fold on the screen after that place stays where it was, the page scrolling by the height that came above it (to the fraction of a pixel over several arrivals). **A fold opened or closed keeps its summary under the finger** (tester 2026-12-23): the page scrolls back by whatever moved it, and a fold closed near the bottom, where the page grows shorter than the screen's place, leaves the page its height until the next tap — on the exam page also until the round changes (its row of tabs is outside the folds' part of the page; reviewer 2026-12-23). The summaries' text is a heading to a screen reader (`role="heading"`, level 3 for a sura or an exam's block, 4 for a section; reviewer 2026-12-23). **The exam page (Q5):** each block of its «قبل أن تبدأ» (a rub's outline, «أوائل الصفحات», the look-alike notes; the Tuhfa's chapters, codes and look-alikes) is such a fold, closed until opened, remembered per exam (`exam:<id>` or its rub' view's key; a fold opened or closed is saved without a new `updatedAt`, since it is not a grade — reviewer 2026-12-23), the same button above more than three; «ابدأ الاختبار» comes right under the closed list. *Amended 2026-12-23 (tester: «on the first screen» is not true on an iPhone 13 in Safari, 390 × 664):* at 390 × 664 it is on the first screen on the Tuhfa exam and at most 200 px below it on the ten al-Baqarah exams (their four or three blocks; it ends at 713–848 px), and the first round's tab, in the row of tabs, is on the first screen and starts the same round — the cheapest choice that fits the budgets (no second button). The markup, the list of items and the state are one module for both pages (`core/fold.js`). The tab keeps its one name (NFR-FEEL-09). **The quiz page's load moves nothing** (tester 2026-12-23: it moved `#qs` by 0.054 at 390 × 844): the lines under the picker (the span, the tally, «استمع / اقرأ») are drawn as soon as the span is known, before its text arrives, and the row of tabs has its height while empty. TST-113.
- **QZ-17** MUST (v2.9; owner 2026-12-12: «زود»): «وِرد اليوم» (the review of due questions) asks the questions of this page by their verse: «أكمل بعد الآية» of any verse (the same end of the verse as here, `core/next-prompt.js`) and «ما رقمها؟» (its numbers within its sura), made again from the Tanzil text; the text of their suras is read first and kept offline. A grade given there to «أكمل بعد الآية» is the verse's grade here too (`quiz:g`). Its «رتّب الآيات» and «خريطة الصفحة» are not asked in the review yet, and are not counted on the home page's card either (`srs.js` `askable`, with the verses never asked of QZ-04), so the count there is what the review can ask; the review takes at most twenty a day (RND), and when the text of a sura is not on the device yet (offline) it says how many it could not show. A grade written by the review or by «التسميع الحر» is not undone by a later grade on this page (each writes only its own verse, one write after the other), and the page shows them when the reader comes back to it.

### 3.4 Random exam `/random/` (RND)
- **RND-01** MUST: Source chips, one per published exam, show the short name and sub-line (e.g. «البقرة ١ · آية ١–٤٣»). By default all are selected.
- **RND-02** MUST: Each selected text family gets range selects, «من» and «إلى»:
  - «نطاق سورة البقرة (الآيات)»: the options are only the verses covered by published Baqarah exams (1–74 today; gaps are not offered);
  - «نطاق تحفة الأطفال (الأبيات)»: 1–61.
  If «من» is set above «إلى», the other select is moved to the same value.
- **RND-03** MUST: Quick-range buttons:
  - Baqarah: «البقرة كلها» plus one per covered rub' (from rub' metadata);
  - Tuhfa: «المتن كله» plus one per chapter, using the chapter `short` name.
  The button that matches the current range is shown pressed.
- **RND-04** MUST: Set size chips ١٠ / ١٥ / ٢٥; the default is 15.
  - Below them: «الأسئلة المتاحة في هذا النطاق: <n>».
  - When n = 0: «لا توجد أسئلة في هذا النطاق، فوسّعه أو اختر مصدرًا آخر», and «اختبار جديد ↻» is disabled.
  - With no source selected: «اختر مصدرًا واحدًا على الأقل، ثم اضغط «اختبار جديد».», and «اختبار جديد ↻» is disabled.
- **RND-05** MUST: The pool is built as follows.
  - It contains every question of the selected sources that is gradable in random context and whose answer refs all fall inside the range.
  - A question that cites a verse outside the range (DATA-22 `outOfRange`) drops out of narrow ranges. This matches the baseline.
  - Each source also contributes up to 6 generated random-number questions within the range: «اقرأ الآية رقم <n> من سورة البقرة» or «اقرأ البيت رقم <n> من التحفة». Their qid is `<examId>/random-number/<n>` and they are graded (DATA-23).
- **RND-06** MUST: Building a set:
  - shuffle the pool and take min(size, pool) questions;
  - avoid the same source and type twice in a row where possible;
  - start a new session.
  On the first visit, a set is built automatically.
- **RND-07** MUST: The question view shows:
  - tags for source and type, and «سؤال <i> من <n>»;
  - the ask line, or the round's instruction when there is no ask;
  - the prompt (a large number for random-number questions);
  - «اكشف الإجابة» (not persisted) and the grade buttons (DATA-41);
  - «→ السابق», and «التالي ←» (scrolls to the top) or «النتيجة»;
  - progress dots.
- **RND-08** MUST: An unfinished set persists. On return, the page shows «تابعتَ من حيث توقفت · <d> من <n> مُقيَّم. أتريد البدء من جديد؟ اضغط «اختبار جديد ↻».».
- **RND-09** MUST: The results screen shows:
  - «أتممتَ الاختبار»;
  - the counts;
  - «راجع هذه» with the متردد and خطأ items, or «ما شاء الله، لا أخطاء.»;
  - the buttons «اختبار جديد ↻», «راجع الأسئلة من البداية» and «سجلي ←».
- **RND-10** MUST: Preferences persist.
- **RND-11** MUST: The random exam uses the exam data files directly. No separate copy of `random-data.json` is kept.
  - *AC:* editing a tip in `baqarah-1.json` changes it on both pages.

### 3.5 History «سجلي» `/history/` (HIS)
- **HIS-01** MUST: History reads every live event from every tool, all from one store.
  - *AC:* one grade in each of the three exams plus one in the random exam gives 4 events.
- **HIS-02** MUST: Source filter chips («الكل» plus one per source) appear when events come from 2 or more sources. Every section applies the filter.
- **HIS-03** MUST: Tiles:
  - «<n> إجابة»;
  - «<pct>٪ صحيح»;
  - «<m> سؤال راسخ (صحيح مرتين متتاليتين)», counting questions whose last two live events are ok;
  - «<d> أيام مراجعة», counting distinct local days, with «يوم» when d = 1.
- **HIS-04** MUST: «نقاط قوتك» lists (source, type) pairs with at least 4 events and an ok rate of at least 75 %. Sorted by ok rate, top 6. Otherwise the baseline explanation is shown.
- **HIS-05** MUST: «ما تحتاج إلى مراجعته», with the count «<n> سؤال».
  - It lists questions whose most recent event is not ok.
  - Sort order: last grade خطأ first, then by number of خطأ, then most recent first.
  - The first 30 are shown. When there are more than 30, the note «وهذه أول ٣٠ فقط.» is added.
  - Each item shows: source; type; «آخر مرة: <grade> · <date>»; «صحيح ×a · متردد ×b · خطأ ×c»; the ask line; the prompt; the answer refs and text.
  - When there is nothing to review: «ما شاء الله، كانت آخر إجابة في كل سؤال صحيحة.».
- **HIS-06** MUST: «حسب نوع السؤال» shows, per source, one row per type ID: a stacked bar and «<pct>٪ · <n>», sorted by ok rate ascending, with a legend. Rows group by type ID, so the same type from the exam page and from the random exam is merged.
- **HIS-07** MUST: «السجل الكامل» groups events by day, newest first, with the latest day expanded.
  - Day header: «<k> إجابة · <pct>٪ صحيح».
  - Each line shows: grade, time, source, type, and the first 70 characters of the ask line or prompt.
- **HIS-08** MUST: Two actions.
  - «انسخ الملخص» shows «نُسخ» for 1.5 s and copies:
    - line 1: «سجلي · <n> إجابة · <pct>٪ صحيح»;
    - line 2: «نقاط القوة: …»;
    - line 3: «يحتاج إلى مراجعة:»;
    - up to 30 lines in the form «• <source> · <type> · <unit> <refs>».
  - «امحُ السجل» asks for confirmation with «سيُمحى السجل كله من هذا الجهاز، ولا يمكن استرجاعه.». It removes all events but keeps exam attempts.
- **HIS-09** SHOULD: Each review item links to its question (IA-06).
- **HIS-10** MUST: Events for retired or unknown qids are shown from their snapshot, labelled «سؤال قديم».
- **HIS-11** MUST: Empty state: «لا يوجد سجل بعد», followed by the baseline explanation.
- **HIS-12** MUST (v3.0, usability review 2026-12-22): a question of «اختبار أي مدى» or of the review (`q/<sura>:<aya>/<type>`, src `quran`) is made from the verse, so it is never tagged «سؤال قديم»; its line ends with «اختبرني في الصفحة <p>», a link to «اختبار أي مدى» on the mushaf page of that verse.
- **HIS-13** MUST (v3.0, NFR-FEEL-04): the empty state has two buttons, «اختبار أي مدى» and «اختبار تحفة الأطفال».

### 3.6 Listening `/listen/` (LIS) — retired in v2.6
The Tuhfa listening page was merged into `/range/` «الاستماع والتكرار» (owner decision 2026-11-30, MAT-01); `/listen/` redirects there with the poem chosen. What became of its requirements:

| Was | Now |
|---|---|
| LIS-01 header, credit | MAT-03 (the poem's line under the page), RNG header with the material's credit |
| LIS-02, LIS-07…10 now-playing bar, loop, speeds, seek, Media Session | the page's one player (RNG-07/08, AUD-09/12/14), tested by TST-21 on `/range/` |
| LIS-03 the whole poem | MAT-03: «بالباب» from the first chapter to the last |
| LIS-04 chapter cards with their abyat | MAT-03 (ranges by chapter or by bayt); the text in «وضع العرض» and «متن التحفة» (MAT-05 «نص المدى» retired 2026-12-23, RNG-46) |
| LIS-05/06 selection mode | dropped: a range «من … إلى» by bayt replaces picked abyat (one way to choose for every material) |
| LIS-11 download state | RNG-13 (save this range) and SET-02 (everything) |
| LIS-12 audio off, the abyat still listed | RNG-12 and MAT-06 |
| LIS-13 reading view | STG-20…22 from the same page |

### 3.7 Settings `/settings/` (SET)
- **SET-01** MUST: Theme: «تلقائي», «فاتح» or «داكن». The choice persists and is applied before first paint.
- **SET-02** MUST: Audio:
  - «حمّل الصوت كله», showing the size;
  - progress and «أوقف»;
  - resume with «أكمل التحميل» (OFF-20);
  - once downloaded, «الصوت محفوظ ✓» and «احذف الصوت المحفوظ», which asks for confirmation.
  Hidden while audio is disabled.
- **SET-03** MUST: Storage: approximate usage (from `navigator.storage.estimate()`) and the persistence status: «محمي من الحذف التلقائي», or advice to install the app.
- **SET-04** MUST: Backup. Amended 2026-12-23 (the reviewer's finding on mobile step 1/2: a backup of an ordinary phone reader was refused, since `ui:swipeHint` is kept as a bare value): the settings kept as bare values — `ui:hold` (one of the three ways of AUD-53), `ui:swipeHint` (`1`), `ui:tail` (a number 0…1, AUD-47), `ui:reciter` (a collection's id, AUD-51) — have their own shapes and go out and come back in a backup; every other kv value is still an object. Amended 2026-12-23 (reviewer of QZ-20: a backup holding «اختبار أي مدى» or one rub' of an exam was refused): `quiz` (the span, its round, decks, the spans left lately and the open folds `fold`, each `1`), `quiz:g` (the grade of each verse, keyed `<sura>:<aya>`) and `exam:<id>:r<n>` (one rub' of an exam, EX-40, the shape of `exam:<id>`) go out and come back in, each checked by its shape (an exam's `fold` too); on import `quiz:g` keeps the verses graded on either device, this device's grade winning for a verse graded on both; `quiz` is stamped `updatedAt` when saved, so the newer of the two wins (a state saved before the stamp gives way). Re-review the same day: `stage:prefs` («تسميع» and «التفسير» of «وضع العرض», STG-28, STG-30: `{memo, taf, updatedAt}`) goes too; `admin:review` and `admin:open` (the admin page's notes), like `diag:log`, are this device's only — left out of the export, and skipped, not refused, in a backup that holds them. TST-08 (`tests/unit/logic.test.mjs`).
  - «صدّر نسختي» saves `khayrukum-backup-YYYY-MM-DD.json` through the platform adapter: a download, or the iOS share sheet.
  - «انسخ النسخة نصًّا» copies the same JSON to the clipboard.
  - «استورد نسخة» accepts a file (`accept=".json,application/json,text/plain"`) **or** text pasted into «الصق النسخة هنا».
  - Import validates and merges (DATA-61), then reports «أُضيف <n> إجابة، وحُدِّث <k> من الاختبارات».
- **SET-05** MUST: The version line «الإصدار <version> · <date>». When an update is waiting, «حدّث الآن» (OFF-10).
- **SET-06** SHOULD: «امحُ كل بياناتي» asks for confirmation twice, then clears all app storage and the audio cache.

### 3.8 About and Privacy (ABT)
- **ABT-01** MUST: «عن الموقع» contains:
  - the purpose;
  - the audio credit `credit.audio` and the permission statement (LIC-20);
  - the poem's author, «الشيخ سليمان الجمزوري»;
  - the Quran text source, with Tanzil's notice and a link (LIC-01);
  - the Tuhfa verification status (LIC-11);
  - font licenses;
  - the contact address info@khayrukum.app;
  - a link to the repository;
  - the licenses (D-5);
  - the version.
- **ABT-02** MUST: «الخصوصية» states in فصحى:
  - results stay on the device;
  - there are no accounts and no cookies;
  - Cloudflare Web Analytics (cookieless) counts page views only;
  - nothing is sold or shared;
  - how to delete your data;
  - the contact address.

### 3.9 Range player «مشغّل المدى» `/range/` (RNG) — v2.2, owner request 2026-11-22
The member picks a range of the mushaf and hears it continuously, with repeat. The recitation is a `quran`
audio collection made of part files with verse timings (AUD-34); today that is `minshawi`
(الشيخ محمد صديق المنشاوي، المصحف المرتل).
- **RNG-01** MUST: The page is linked from the hub (2.2 item 6). The header shows «مشغّل المدى», the usage line and the credit `credit.minshawi` = «تلاوة الشيخ محمد صديق المنشاوي · المصحف المرتل».
- **RNG-02** MUST: Everything the page offers is computed from data: the collection manifest (AUD-34) and `meta.json` (pages, rub's, sura lengths). Adding part files to the manifest extends the page with no code change.
- **RNG-03** MUST: Units: «بالصفحة» (Madinah mushaf pages), «بالربع» (hizb quarters), «بالسورة» (whole suras, v2.3: RNG-15), «بالآية» (a sura, then verses). Only units that the part files cover **completely** are offered; a unit kind with nothing to offer is disabled. A line states what is available («المتاح الآن: …»).
- **RNG-04** MUST: «من» and «إلى» selects. Choosing one end moves the other when the range would be reversed, or would run across verses that are not covered. The range is therefore always ordered and unbroken. A summary line shows the number of units, the duration and the first and last verse. **Amended v2.3 (RNG-16):** choosing «إلى» before «من» no longer moves «من»; it makes a closed loop. By verse, each option reads «آية <n> · <its first four words>…» (owner 2026-12-05: «حاول توضح بداية الآية»), from the Tanzil text; until the sura's text is loaded it reads «آية <n>». Choosing «من» sets «إلى» to the same item, so a new range starts at one unit and the reader then picks «إلى» (owner 2026-12-05: «لما أختار من، خلّي إلى تبقى زي من»).
- **RNG-05** MUST: Cutting. A range is played as *clips* (AUD-35), one per stretch that is continuous inside one part file; consecutive units in the same file are played through without a seek (joined by position in the file, never by time distance). For the pause before a verse V with `boundary` and `start`: the pause ends at `start`, its half-length is h = start − boundary, and it begins at boundary − h.
  - A range that **starts** at V begins at start − min(0.3 s, h): just before the first sound.
  - A range that **ends** before V stops at (boundary − h) + min(0.3 s, h): just after the last sound.
  - A range whose first verse opens a sura starts at that sura's basmala. The isti'adha that opens every part file and the closing formula after `end` are never played. A range that ends with the last verse of a part file stops at the item's `end`.
- **RNG-06** MUST: A range may cross from one part file to the next: the next clip starts in the next file at its first verse. One media element, `src` changed as in AUD-03.
- **RNG-07** MUST: Controls: play/pause; «كرّر» (on by default: after the last clip the range starts again; off: playback stops at the end and ▶ starts the range again); speed (٠٫٥× … ٢×, pitch preserved); the custom seek bar (AUD-12) over the **whole range**, also across files, with ±5 s; previous / next verse. A clip ends on time (AUD-35).
- **RNG-08** MUST: The now-playing line reads «يُقرأ الآن: سورة <name> · آية <n>» (or «بسملة سورة <name>»), with «ص <page>» below it, following `verses[].start`. Paused: «متوقف عند: …».
- **RNG-09** MUST: Fine-tune. «ضبط بداية المدى ونهايته»: − / + one second on the start and on the end of the current range. The offset is stored per boundary on the device (`range:prefs.tune`), applies to every range that starts or ends there, and can be reset. While playing, the moved edge is replayed at once.
- **RNG-10** MUST: State is remembered in `range:prefs` (DATA-51): unit, both ends per unit, sura, repeat, speed, fine-tunes, and the position inside the current range, from which ▶ resumes after a reload.
- **RNG-11** MUST: Background playback with Media Session (AUD-14): title = **the opening words of the verse being recited** (up to five words, «…» when it goes on; Uthmani signs a car or lock-screen font may lack are simplified there only), artist = its sura and number («سورة الأنبياء · آية ٣٠»), album = the collection; a bayt of the Tuhfa: its first hemistich, then its chapter and number; until the text is loaded, the sura and number as title and the reciter as artist; previous / next = previous / next verse. *(Revised 2026-12-02, owner: «عايز أسمّع الآية ببدايتها عشان أشوفها على الشاشة» — the car display showed only «سورة الأنبياء · آية ٣٠».)*
- **RNG-12** MUST: When the collection is not in the build (audio disabled, AUD-40, or its files were not provided), the page says «الاستماع غير متاح في هذه النسخة بعد.» (v2.6 wording), explains why, and links to «وِرد اليوم», the random exam and the hub. No play control is shown. The hub card stays linked.
- **RNG-13** SHOULD: «احفظ تلاوة هذا المدى للاستماع دون إنترنت (≈ <size> م.ب)» downloads the part files of the current range into the audio cache (OFF-06/09, verified by size and hash), and reads «تلاوة هذا المدى محفوظة على الجهاز ✓» once they are there. A part is also cached on its first online play, as for all audio.
- **RNG-14** MUST: «⛶ وضع العرض» opens the full-screen reading view (STG-10…12).
- **RNG-15** MUST (v2.3): Unit «بالسورة»: «من سورة … إلى سورة». Only suras covered from their first verse to their last are offered; each starts with its basmala. A sura may span any number of part files.
- **RNG-16** MUST (v2.3): **Closed loop.** When «إلى» is chosen before «من», the range runs from «من» to the end of the list and round from its beginning to «إلى» (e.g. الناس → الفاتحة). The summary ends with «↻ يدور من آخر القائمة إلى أولها». Stretches that do not follow each other in the recitation are played one after the other; nothing uncovered is played. Changing «من» past «إلى» still moves «إلى» (RNG-04). A loop passes over the extras of RNG-17 unless it starts or ends on one.
- **RNG-17** MUST (v2.3): **Extras.** A passage of a part file that is not Quran text (AUD-37; today «دعاء ختم القرآن» after An-Nas) is offered as an item of its own at the end of the «بالصفحة» and «بالسورة» lists. It can be played alone or after the item before it. Its text is not shown: «وضع العرض» shows its title only, until a reviewed text exists (rule 4).
- **RNG-18** MUST (v2.3): **«آخر ما استمعت إليه».** The last 8 ranges played are kept on the device and shown as chips above the selection; a tap selects the range and plays it. A range chosen while something is playing is remembered once it has played for a moment. Records hold the unit and the numbers of both ends (not list positions), so they survive new parts.
- **RNG-19** MUST (v2.3): **«المدى السابق / المدى التالي»** move the selection by its own length, inside the covered stretch it is in; disabled at its ends and for a closed loop.
- **RNG-20** MUST (v2.4): After «إلى» is chosen or a recent range is picked, the player scrolls into view by itself if it is not fully visible (smooth; instant under reduced motion). Changing the unit, the sura or «من» does not move the page.
- **RNG-21** MUST (v2.5): «التالي / السابق» pressed again while a jump is still under way (the audio has not reached the target yet, e.g. on a slow connection) count from the target of that jump, not from where the audio still is.
- **RNG-22** MUST (v2.5): `…/range/?resume=1` (a phone automation when the car connects, a home-screen shortcut) opens «وضع العرض» on the last range and place with one large ▶ (STG-31); nothing plays before the tap (AUD-05). The mark is read before the address is made canonical (IA-01) and is not kept in it.
- **RNG-40** MUST (owner 2026-12-12: «عند كل سكتة يقف بنفس المقدار عشان القارئ أو المستمع يعيد نفس المقطع … زي وقفة الشيخ مش على علامات المصحف … عجبتني فكرة بصوتك»): «الترديد» in «المدى». The recitation stops where the reciter stopped — every pause of his inside a verse (the phrase cues, STG-12) and every verse end — not at the mushaf's pause marks. The reader repeats, then it goes on by itself: after the stretch's own time at the speed heard (× 1, × 1.5 or × 2, at least 1.5 s), or «حتى أُنهي بصوتي»: the microphone's loudness only (no model, nothing recorded) — on once the reader has spoken (≥ 0.3 s) and been silent 0.8 s; the room is heard first, so its noise is not speech. «أكمل» goes on at once; play, a seek or «السابق / التالي» end the turn. The stop is just after his last sound before the pause, from his silences measured in each part (`tools/audio/pauses.py`, workflow «audio-pauses»: loudness every 20 ms against the file's own level; 2026-12-12: 90.6 % of verse starts and 92.3 % of his inner pauses fall at a measured silence, in `site/data/audio/words/<part>.json` as `pauses`); where none was measured, 0.3 s before the next phrase. The choice is kept (`range:prefs.echo`); since 2026-12-23 it is made on the player's chip «الترديد» (RNG-46). Without a microphone the time given is the stretch × 1.5. A pause of his closer than 0.65 s to the last stop is not a stop (it would cut into the phrase). Not yet: «وضع العرض» and «المصحف» do not show the turn; marking the words repeated waits for a word-by-word model (REC-16 follow-up). TST-102.
- **RNG-41** MUST (owner 2026-12-16, «الترديد» by voice in the car: «فضل يفتح و يقفل بسرعة», and the sound stuck when he turned «الترديد» off): «بصوتك» opens the microphone once. If the phone takes it away (the track ends: a car or a headset takes the line, a call), it is not opened again on this page — every turn takes the stretch's time and a half, and the reader is told once («أُغلق الميكروفون…»). When the microphone is closed or lost while the recitation plays, and the change of the audio session paused it, the recitation goes on by itself. Tests: TST-104.
- **RNG-45** MUST (owner 2026-12-22: «بعدين عايز ازود لابلكيشن عالموبايل» — «الصوت يكمّل والشاشة مقفولة»; 2026-12-23, asked when the sound stops on his locked iPhone: «بس مع «الترديد»», «مش بيقف»; plan `docs/plans/2026-12-22-mobile-app.md` step 2): a turn of «حتى أُنهي بصوتي» while the page is hidden (the phone locked: an iPhone stops a hidden page's microphone) takes the stretch's time and a half, as without a microphone, and its bar is not driven; a turn that starts hidden is timed the same way. Back in view the turn listens again (its long fallback still counted from the turn's start). A microphone whose track ends while the page is hidden is not «lost» (RNG-41 is not applied: no notice, not barred), and it is opened again when the page is back in view. Amended 2026-12-23 (the tester's findings on step 2): a microphone ended while hidden never resumes a recitation the reader paused (from the page or the lock screen); only one that was playing is guarded. TST-108.
- **RNG-46** MUST (owner 2026-12-23: «نص المدى ممكن نشيله عشان كده كده في تابع في المصحف و شاشة العرض. كمان الترديد ممكن يتحط في المشغل ايكون واحدة زي السرعة مثلا»): (a) The listening page has no «نص المدى»: the text of the range is read in «وضع العرض» (STG-*, every material — the Tuhfa's with its «الشرح», STG-35) and, for the Quran, in «المصحف» through «تابِع في المصحف» (MSH-13, where the mushaf is on). Its open state (`range:prefs.text`) is deleted when the page loads and is gone with the next save; a backup that still has it imports (SET-04). The text of a material that cannot be heard in this build stays readable (MAT-06). (b) «الترديد» is one chip in the player's row, after «كرّر» and the speed: the icon `i-echo` of `assets/icons/ui.svg` (a speech bubble and its echo, in the designer's line) and the mode in short — «الترديد» while off, «مهلة», «مهلة ونصف», «مهلتان», «بصوتي» — drawn as a pressed chip while on; its `aria-label` says «الترديد: <the mode in full>»; its width is fixed (7.25 rem), so nothing in the row moves when the mode changes; where the row is narrower than 18.25 em of its own text (a 320 px screen; a 390 px screen with text at 150 %) it is its icon alone (2.75 rem), the speed 4 rem, «كرّر» narrower, and the list leaves out its explanation, so the row stays one line and the list inside the player. A tap opens the list of the five modes of RNG-40 with its one-line explanation; the list (and the speeds', the same way) lies over the player above its chip — the player keeps its height, pinned or not, and nothing on the screen moves. Every option is at least 44 px (2.75 rem) tall. The list is never taller than the room above its row: in large text (200 %) it scrolls inside itself, on the screen. A choice closes it, as does a press anywhere but on the list and its chip (the header, the title, the footer and the margins too), the focus leaving the list and its chip (Tab), or Escape wherever the focus is (the focus goes back to the chip) (the reviewer's and tester's findings, 2026-12-23); opened from the keyboard, the focus goes to the mode chosen. One list is open at a time. Everything «الترديد» does is unchanged: the «دورك» row in the player, «حتى أُنهي بصوتي» (RNG-41, RNG-45), the locked screen (AUD-53). TST-111.

### 3.10 Full-screen reading view «وضع العرض» (STG) — v2.2, owner request 2026-11-22
One view, `core/stage.js`, used by the range player and by the listening page. It opens "like a video" and shows the text being recited in large type, following the audio.
- **STG-01** MUST: The view is a `role="dialog"` `aria-modal` layer over the page («وضع العرض»); the page behind is `inert`. It is opened by a tap and can be opened while nothing plays (it then shows the first verse of the range, or the last bayt heard, with ▶).
- **STG-02** MUST: It shows the context (sura, or «تحفة الأطفال · الباب <n> · <name>»), the text, and below it the verse number and page («آية <n> · ص <p>») or «البيت <n>», plus a thin progress line.
- **STG-03** MUST: Real full screen through the Fullscreen API where the browser allows it for elements; otherwise a CSS full-viewport layer (iPhone Safari). Portrait and landscape. Safe-area insets are respected.
- **STG-04** MUST: Type is as large as fits (up to 4.5 rem) and is scaled down for longer text. Text never scrolls and is never clipped. Quran text is never below 1.375 rem with line-height 2 (NFR-TYP-02). *(v2.4: «never scrolls» no longer holds for a verse too long for one screen — STG-27.)*
- **STG-05** MUST: A verse too long for one screen at the smallest size is shown one screenful at a time, breaking between recited phrases where possible; the screen shown is the one that holds the phrase being recited, and «<i> / <n>» is shown. A bayt first lets its hemistichs wrap before going smaller. *(v2.4: replaced by STG-27 — the verse is no longer split into screens.)*
- **STG-06** MUST: Minimal controls: close, previous, play/pause, next, and the repeat indicator (a toggle, `aria-pressed`). While playing they fade after 3 s and return on any tap, key press or focus; a faded control cannot be activated by a stray tap. A tap on the text shows or hides them. They never fade while paused.
- **STG-07** MUST: Escape, the close button and the browser's back button close the view (it pushes one history entry). Closing returns to the same page, scroll position and focus (the button that opened it); playback is not interrupted.
- **STG-08** SHOULD: While playing with the view open, a screen wake lock is held where available, released on pause and close, and taken again when the page returns to view.
- **STG-09** MUST: Keyboard: Space/Enter = play/pause, ArrowLeft = next, ArrowRight = previous (RTL), Escape = close; every control is a button with an Arabic label and a target of at least 44 px. Transitions are ≤ 200 ms, change no layout, and are off under `prefers-reduced-motion`.
- **STG-10** MUST (Quran): The verse shown is the Uthmani text of the site's Tanzil-derived sura files (DATA-12), never typed; the basmala before a sura comes from the same files. The isti'adha is shown only as the label «الاستعاذة». The verse number is shown as «﴿n﴾».
- **STG-11** MUST (Quran): The verse advances with `verses[].start` of the collection (AUD-34). The verse shown must be the one being recited.
- **STG-12** MUST (Quran): The phrase being recited is softly marked (by colour only: no change of layout, nothing drawn over neighbouring lines) using the collection's cues. Marking may be approximate (the cues come from speech recognition); a verse with a single phrase is not marked.
- **STG-20** MUST (Tuhfa): On `/range/` (formerly `/listen/`) the view shows the bayt being heard, from a single bayt, a selection, a chapter clip or the whole poem (AUD-15), as two hemistichs laid out as elsewhere (NFR-TYP-03), with «قيد المراجعة» where DATA-17 applies.
- **STG-21** MUST (Tuhfa): Previous / next move to the neighbouring bayt: inside a selection its previous / next item; inside a chapter clip or the whole poem a seek to that bayt; otherwise the single bayt is played.
- **STG-22** MUST: The view never creates a second media element (AUD-03).
- **STG-23** MUST (v2.3): The text takes the largest size at which it fits the screen (up to 10 rem), not a fixed cap; STG-05 still gives the minimum and the paging.
- **STG-24** MUST (v2.3): The controls and the close button float over the text and take no room of their own, so the text has the whole screen while they are hidden; they show on a tap and hide again after 3 s of playing.
- **STG-25** MUST (v2.4): A tap on the text hides the controls **at once**, also while paused, and the next tap shows them (STG-06 keeps the 3 s fade while playing).
- **STG-26** MUST (v2.4): A sideways swipe moves to the next verse / bayt (finger to the right, as turning a mushaf page) or the previous one (to the left). A swipe is not a tap: it neither shows nor hides the controls. Keyboard and buttons stay (STG-09).
- **STG-27** MUST (v2.4): A verse too long for one screen is shown **whole** at a comfortable size (never below NFR-TYP-02), scrolls inside the view, and the phrase being recited is kept near the middle with a smooth scroll (instant under reduced motion). After the reader scrolls by hand the view waits 4 s before following again.
- **STG-28** MUST (v2.4): «تسميع» (a toggle, `aria-pressed`, Quran only, remembered on the device through `store.js`): the words not yet recited are blurred, including the phrase being recited, which becomes clear when the next phrase starts; a new verse arrives already blurred. Layout does not change.
- **STG-29** MUST (v2.4): A pause mark never wraps away from its word (a no-break space inside the mark's element).
- **STG-30** MUST (v2.5): «التفسير» (a toggle, `aria-pressed`, Quran verses only, remembered on the device with «تسميع»): the «التفسير الميسر» of the verse being recited (TAF-01) is shown under the verse in small type (≥ 0.95 rem), headed by its credit (LIC-24), in its own box of at most 36 % of the screen height that scrolls by itself; the verse is fitted in the space left (STG-27 still holds). Not shown for the basmala, the Tuhfa and extras. When the sura's file is not on the device the toggle is not offered.
- **STG-35** MUST (owner request 2026-12-04: «زود حاجة زي التفسير … تشرح معنى البيت وأمثلة للحكم»): For a bayt of the Tuhfa the same toggle is «الشرح»: a plain explanation of the bayt and, where it states a rule, examples from the Quran, each with its sura and verse and what to notice, in the same box as STG-30. The explanation is **ours** (`data/source/tuhfa-sharh.json`) and is headed «شرح مبسّط من إعداد الموقع · لم يُراجَع بعد» until the owner or a teacher has reviewed it. The examples are never typed: `tools/import-tuhfa-sharh.mjs` finds their words in the Tanzil text and writes references (`site/data/tuhfa/sharh.json`), rendered from the Tanzil text; `npm run validate` fails when the file and its source differ or an example is not found exactly once. The file and the suras it quotes are fetched when the stage first shows a bayt and kept for offline use.
- **CNT-01** MUST (CLAUDE.md rule 4; independent review 2026-12-05): Text written by the project — titles of topics, summaries, tips, explanations — says so until reviewed. An exam carries `"by": "ours", "review": "unreviewed"`; its summary then starts with «عناوين الموضوعات والملخص والتنبيهات من إعداد الموقع، ولم تُراجَع بعد.» and every tip ends with «من إعداد الموقع · لم يُراجَع بعد». The Tuhfa explanation does the same (STG-35). Quran words and words of the poem inside such text are never typed: they are drawn from Tanzil or the poem text by the tools (`tools/import-tuhfa-sharh.mjs` fails on a quotation typed by hand).
- **CNT-02** MUST (owner 2026-12-13: «راجع تحفة الاطفال و كل الامتحانات … من مكتبة الشاملة», then «تمام» to the 15 corrections): Our explanations were checked against books in المكتبة الشاملة (Tuhfa sharh 61 abyat, 70 examples, the Tuhfa exam answers; al-Baqarah outlines; the 43 look-alike tips and their citations). A point corrected from a book carries `src: [[title, shamela page link]]` (sharh bayt in `data/source/tuhfa-sharh.json`, outline item as a 4th element in `data/source/outlines/*.json` or `src` in a hand-written exam) and shows «المصدر: …» with the link beside it; the tools fail on a link that is not `https://shamela.ws/book/<id>/<page>`. It stays «لم يُراجَع بعد» (CNT-01) until the owner or his shaykh confirms it.
- **CNT-03** MUST (v3.1; owner 2026-12-23: «نكمله ل باقي السور و يبقى فولدابل»; answer 3: «الميسر + مقصد كل سورة» — division and wording from «التفسير الميسر», ours; answer 6: rub's 1–4 marked like the rest): the outlines of «قبل أن تبدأ» are ours: a section's title and each item's short description of what its verses are about, in فصحى, written from «التفسير الميسر» (`site/data/tafsir/muyassar/`, never copied from it: LIC-24) and marked «من إعداد الموقع، ولم تُراجَع بعد» (CNT-01) until reviewed (a section's `reviewed: true`). `tools/write-outlines.mjs` (in `npm run validate`) fails, and writes nothing, when: a section does not start at a rub' start or the sura's first verse, or a rub' starts inside one; the sections do not tile the sura (in order, no gap, no overlap); the items do not tile their section; four words in a row of the item's verses, or of a section's title in its section's verses, are typed — looked up in three spellings: the Uthmani text with its marks dropped, the same with the dagger alif written «ا», and the Tanzil Simple-Clean text (`data/source/quran-simple-clean.txt`: «يا أيها», «الصلاة», «السماوات»), every word with its hamza seats, ta marbuta and alif maqsura folded and everything that is not a letter (… ؟ ! - – " [ ] and the like) dropped (reviewer and tester 2026-12-23; over the whole Quran no four-word run of the Simple-Clean text is missed, where the Uthmani spellings alone missed 8.61 %); `[[q:…]]` references are not text, and lie within the item's verses; a title is over 40 characters or a text over 120 (the plan's 110 would have refused an item of rub' 3, moved with no word changed); a text is empty, repeats the one before it, or holds a typed Quran bracket (﴾ ﴿); `src` is not `[[title, https://shamela.ws/book/<id>/<page>]]`. It warns when an item covers more than 250 Quran words or a section of a sura of several has no title. Al-Baqarah's rub's 1–8 (written by hand in the exams) and 9–20 (EX-41) are in `data/source/outlines/002.json` with no word changed, except one: the typed «كتاب الله وراء ظهورهم» in rub' 6 (2:99–101), which the new check found, is now the reference «[[q:2:101:16-19]]» to the same words. The exams `baqarah-1` and `baqarah-2` now carry `"by": "ours", "review": "unreviewed"`, so their «قبل أن تبدأ» says so too (the mark covers their questions as well, which are also ours). **The pilot (plan step 4, 2026-12-23; owner the same day, answer 3: «الميسر + مقصد كل سورة»):** suras 1, 3, 78 and 103–114 are written, `basis: "muyassar"`, from «التفسير الميسر» read passage by passage, at the grain of al-Baqarah (an item every two to four verses in al-Imran and al-Naba', one or two items for a short sura): 15 files, 25 sections, 125 items, no `[[q:…]]` reference and — beyond the tool's four — no three words in a row of the item's verses (a scan run on the pilot, not a check of the tool); each gets its aim from `aims-biqai.json`. The coarser grain (an item per subject, 5–10 verses) of al-Imran 1–32 and of al-Naba' was kept outside the repo for owner question 4; **his answer (2026-12-23, Q4 «A مفصّل»): the fine grain, as the pilot is written** — the pilot stays and the 22 batches follow it. **The content checker (2026-12-23)** read the pilot's 125 items against «الميسر»: 2 wrong (3:104–105 copied six words of «الميسر»; 78:27–30 left verses 29–30 without a landmark) and 8 doubtful (1:1, 107:1–3, 113:1–2 copied four or five words of «الميسر»; 104:1–3 «العيّاب» where «الميسر» says «مغتاب»; 3:21–22 ambiguous; 3:33–34 an order «ثم» neither states; 3:144–145 loose wording; 111:1–3 «كسبه» where «الميسر» says «ولده»), all ten reworded as it proposed. **Since then (the lead's request, 2026-12-23) the tool fails, for a source of `basis: "muyassar"`, on four words in a row of «الميسر»'s text of the item's verses** (each verse's text once, words folded as for the Quran check, punctuation dropped; LIC-24), so the next batches are caught by the tool; al-Baqarah's source (`basis: "earlier"`, written before) is not held to it — it has one such run today, 2:204–207 «نفسه طلبًا لرضا الله», left for its review. TST-112.
- **CNT-04** MUST (v3.1; owner 2026-12-23, answer 3: «الميسر + مقصد كل سورة»): each sura has one line on its aim — the only part of an outline file that is **not ours**: البقاعي's own sentence from «مصاعد النظر للإشراف على مقاصد السور» (مكتبة المعارف، الرياض، ط١، ١٤٠٨هـ, `https://shamela.ws/book/1404`), never reworded and never joined from two places. **What was verified (2026-12-23):** all 114 aims were collected from book 1404, one per sura, and checked page by page against Shamela by a second agent; 103 are the whole «ومقصودها» sentence and 11 (suras 2, 8, 24, 36, 45, 49, 52, 56, 66, 76, 80) are cut at the end of their first clause (`cut: true`). **Owner, 2026-12-23, with pictures, Q6 «B نكمّل لحد ما يتم»:** an aim that stops at the book's full stop before its meaning completes is carried on, in the book's words and punctuation, to where the meaning completes, and ends with «…» when the sentence still goes on; the lead read the continuations from Shamela the same day (book 1404, the same pages): 15 and 74 and 101 now end at their sentence's end, 53, 57, 59, 69, 73, 77, 78 (to «…ثابت ثباتاً، لا يحتمل شكاً ولا خلافاً بوجه»), 84 and 86 are cut there — 21 cut in all. **Q7 «B اللي قال عليه أحسن»:** for suras 50 and 114, where al-Biqa'i gives a second wording he prefers («وأحسن من هذا…»), that wording is the aim (50: «الدلالة على إحاطة القدرة. التي هي نتيجة ما ختمت به الحجرات، من إحاطة العلم لبيان أنه لا بد من البعث ليوم الوعيد…», carried on as Q6 says; 114: «أنها للاستعاذة من الشر الباطن، المأنوس به، المشروح إليه، فإن الوسوسة لا تكون إلا بما يشتهي.»), and the first wording of the page is kept as `first` for the record (not shown; the tool fails when `first` is set and `text` is not the «وأحسن من هذا» wording). The «التنزه» and «تنزيه الخلق» of 59 and 69 are as printed. They are in `data/source/outlines/aims-biqai.json` — `{ book, card, aims: [{ sura, text, first?, page_id, vol_page, url, cut, quotes? }] }` — the aims source (decision 2026-12-23: kept beside the sura sources and named in the tool, not moved), and `tools/write-outlines.mjs` gives each sura that has an outline file its aim by number: the book's lead words («ومقصودها:», «مقصودها:», «ومقصودها،» (96), «والمقصود من هذه السورة:» (2), and before them «وأحسن من هذا:» (114) or «وأحسن من هذا، أن يقال:» (50)) are dropped, because the quiz names whose aim it is, and a cut sentence ends with «…»; nothing else changes. The tool fails when the file does not hold 114 aims in sura order, an aim lacks the lead words, its `url` is not `shamela.ws/book/1404/<page_id>`, it is over 300 characters (the longest whole sentence has 299; the plan's 220 would have cut 21 more), or it holds a Quran bracket or reference. A quotation of the Quran in an aim is the author's and stays, but every run of four Quran words in it (searched in the whole Quran, the three spellings of TST-112) must be in a verse its `quotes` lists, and the tool lists them: suras 10 (16:75), 68 (67:29), 80 (79:45), 82 (2:48), and 95's two words «(ألم نشرح)» (94:1). **The site never shows these quotations typed (CLAUDE.md rule 4; reviewer 2026-12-23):** such an aim has `show` beside `text` in `aims-biqai.json` — the same sentence with each quotation replaced by a `[[q:sura:aya:words]]` reference to a listed verse, `text` staying the book's words as the source record — and `show` is what ships, with the Tanzil text of the verses it refers to (`aim.ayat`, verbatim from `site/data/quran/`, as `data/quran/extra.json` for the exams) so the quiz resolves the references without loading those suras. Today: 10 `[[q:16:75:6-9]]`, 68 `[[q:67:29:8-13]]`, 80 `[[q:79:45]]`, 82 `[[q:2:48:5-8]]`, 95 `[[q:94:1:1-2]]`. The tool fails when `show` is not `text` with its quotations swapped for references (letters compared without vowels, alif, waw and ya), a reference does not resolve or is not to a listed verse, or what ships holds Quran words not given as a reference: four in a row from anywhere in the Quran, two in a row of a verse the aim quotes (one typed word beside a reference counts), or two in a row of the Quran between parentheses (an unlisted short quotation such as «(ألم نشرح)»). Two words in a row from anywhere else in the Quran are not refused: pairs such as «من عند» or «عند الله» are ordinary Arabic. `tools/validate-data.mjs` checks that every shipped `aim.ayat` is the Tanzil text and that the aim's references resolve from it. A sura source holds an `aim` of its own only from the fallback book, `basair` (الفيروزآبادي، «بصائر ذوي التمييز»، `shamela.ws/book/9856`), for a sura the first book gives no line for — none today; it is then checked as before (a page of its book, 300 characters, no bracket, no four words of the sura). TST-112.
- **EX-31** MUST (independent review 2026-12-05; owner: «أطوّل السؤال»): In «أكمل بعد الآية», «نهاية الموضوع» and «الصفحات», the words shown occur once in the whole Quran (compared without diacritics), so only one answer is right; a prompt is lengthened, into the verse before when a whole verse repeats. Test: `tests/unit/prompt-unique.test.mjs`.
- **EX-32** MUST (independent review 2026-12-05): In «رتّب الآيات» the cards show at least six opening words, more until no two cards of the window read the same (2:68–70 share six words). Test: `tests/unit/order-openings.test.mjs`.
- **EX-33** MUST (CLAUDE.md rule 6; owner 2026-12-05: «خدها مرجع في أسئلة الامتحان، خصوصًا المتشابهات، ودايمًا في كل الامتحانات»): The look-alike round of every Quran exam draws on the two references — «البرهان في توجيه متشابه القرآن» (الكرماني) and «درة التنزيل وغرة التأويل» (الإسكافي). Every place one of them discusses whose al-Baqarah verse lies in an exam's range is a question of that exam: the phrase, the places it is compared with (found in the Tanzil text, never typed), a tip that summarises the book in our words, and `books` (book, entry, printed page), shown under the tip as «ملخّص من إعداد الموقع عن: <الكتاب>، ص <n>». Source: `data/source/mutashabihat/baqarah.json`; writer and check: `tools/import-mutashabihat.mjs` (`npm run validate` fails when an exam differs, or when a tip types Quran words by hand). A new exam adds its sura's entries the same way. The books' text is fetched for reading (OpenITI copies of the Shamela editions) and never committed.
- **EX-41** MUST (v2.9; owner 2026-12-09: «اه كمل», the written content for the rest of al-Baqarah): al-Baqarah after verse 141 is six more exams, two rub's each (`baqarah-5` … `baqarah-10`, rub's 9–20, verses 142–286), made only by tools. `tools/write-outlines.mjs` writes each exam's frame from `data/source/outlines/baqarah.json` (since 2026-12-23 `002.json`, DATA-64): «قبل أن تبدأ» with our outline of each rub' (titles and short descriptions worded by us; the tool fails on four words in a row taken from the verses an item covers, in the mushaf's spelling or the ordinary one, and writes nothing from a source that fails; ours and **not reviewed**, CNT-01; the items of a rub' must cover it exactly, in order) and the page starts from `meta.json`; it also fails when the exam's entry in `index.json` is not what the rub's and pages give. `tools/import-mutashabihat.mjs` writes their questions: the 23 places of the two references in these verses (al-Kirmani 28–50 except 45, a reading; al-Iskafi 14–23), by EX-33's rules; a question's number is its item's own (`b21` → `71`), so adding an item never renumbers another's saved grade; an item may word its own question (`ask`) where «ما الفرق؟» does not fit (the same words in both places); questions of other kinds in these files are kept. Reviewed against the two books by a second agent, 2026-12-09 (two tips corrected: `b21`, `b42`; a view is named by its book where the tip gives one book's; al-Iskafi 13 on the three verses of the qibla stays left out until its page is confirmed in print). Both run with `--check` in `npm run validate`. These exams have no card (QZ-14): their look-alikes and outlines show in «اختبار أي مدى» for a span that holds their verses (QZ-11), and their «أكمل بعد الآية» and drills are the generated ones. Every tip is listed for the owner in `/admin/` (ADM-03). Not written yet for these verses: «نهاية الموضوع», «الكلمة المتكررة», «من وسط الآية», «السلاسل», and the look-alikes the two books do not discuss.
- **EX-40** MUST (v2.9; owner 2026-12-08: «نكمل الامتحانات ونقسمها بالربع»): every Quran exam can be taken one rub' at a time. `exam/?id=<exam>&rub=<N>`, for a rub' listed in the entry's `rubs`, is the same exam within that rub': the questions whose answer's first verse inside the exam lies in it (a look-alike that begins in an earlier exam goes by its own verse; one whose answer lies wholly outside goes to the nearest rub'), so that every question belongs to exactly one rub', the drills over its verses only, its outline in «قبل أن تبدأ», the title «الربع N». (The home page showed a link per rub' under the exam's card until QZ-14 took the exams' cards off it.) No question id or file changes, so nothing answered before is lost: the rub' keeps its own place and drills (`exam:<id>:r<N>`), and its grades are the whole exam's own grades — a grade given in either shows in the other, and «ابدأ من جديد» inside a rub' clears that rub' only. An unknown `rub` shows the whole exam. (The exam page's script was at its limit: unused exports left the shared modules to make room.)
- **STG-31** MUST (v2.5): The view can be opened *ready* (RNG-22): the text of the current verse is dimmed and one large ▶ (≥ 7.5 rem, centred) starts the range; the first press on ▶ of any kind ends the ready state. No full screen is requested in this state (there is no user gesture yet).
- **STG-32** MUST (v2.6.2, owner request 2026-11-29/30): In «وضع العرض» the **word** being heard is marked (colour only), for a verse and for a bayt (whose words are rendered one by one); nothing else is marked. No word timings exist: the time of a phrase (its cue to the next cue; the last phrase to the start of the next verse; a bayt from its start to its end) is shared among its words by length (letters, more for a madd sign and a shadda). A verse without phrase cues is one phrase and is marked the same way. «تسميع» still reveals by phrase (STG-28). A pause mark takes the colour of its word. No word is marked before the first word of the verse or bayt is heard (owner 2026-12-05: «أول كلمة بتبقى ملونة حتى لو لم تقرأ بعد»).
  - *AC:* at any moment of playback exactly one word is marked; after «التالي» the first word of the next verse is marked at once.
- **STG-33** MUST (v2.6.2, revised v2.6.3): A pause mark stands above the end of its own word, where the font draws it, and never among the letters of another line (NFR-TYP-07). (v2.6.2 moved the mark down instead of giving the line its height; on an iPhone that put it among the harakat.)
- **STG-34** MUST (v2.6.3, owner request: «ليه معملتهاش بالموديل؟»): Where the word times of a part have been **measured** (forced alignment of the site's text to the sound, `tools/audio/align/wordalign.py`, imported by `tools/audio/import-words.mjs` into `data/audio/words/<part>.json`, listed in `data/audio/words.json`), the marked word follows them instead of the estimate of STG-32; a word number may go back (the reciter repeats words after a breath). A part without measured times keeps the estimate. The file of a part is fetched when a range of that part is chosen and kept for offline use once read (as TAF-02); it is not in the precache.
- **STG-34a** MUST (v2.9, owner 2026-12-06: «في السايت مش عايز تقدير آلي»): every recitation part on the site has measured word times; `import-words.mjs --check` (in `npm run validate`) fails for a part without them, so the estimate of STG-32 is never what the reader sees. Parts 20–34 were measured the day they were added (word-timings run 47669512555).

### 3.11 Materials on the listening page (MAT) — v2.6, owner request 2026-11-30
«عايز حل عام عشان في المستقبل ممكن نزود ونغير»: listening is one page, and what it plays is data. How to add a material and the adapter contract: `docs/MATERIALS.md`.
- **MAT-01** MUST: There is one listening page, `/range/` «الاستماع والتكرار». The materials are the audio collections of `data/audio/index.json` whose type has an adapter; each has its own units, pickers, player's words and notes. Since v3.0 the hub's card chooses the material and the page offers only the recitations of that one (RNG-44: «القارئ» for the Quran; nothing for the Tuhfa). `/range/?m=<id>` opens on that material; `/listen/` redirects to `/range/?m=tuhfa`. A material whose audio is not in the build is listed disabled, with «لم يُضَف صوتها إلى الموقع بعد: …» (MAT-06). With no audio at all the page is RNG-12.
  - *AC:* the hub has one listening card; the first visit opens on the Quran; no request is made for a collection that is not in the build.
- **MAT-02** MUST: The page (`pages/range.js`) contains nothing specific to verses or abyat. One adapter per collection **type** (`core/materials/<type>.js`, registered in `core/materials.js`, static imports, ARCH-07) gives it units, lists, labels, clips, the reading view and the text. Another collection of an existing type is data only. The Quran adapter carries RNG-01…22 unchanged.
- **MAT-03** MUST: A recited poem (type `poem`; today «تحفة الأطفال») is chosen «بالباب» or «بالبيت», «من … إلى», with the same player, closed loop, fine-tune, recent ranges, save-for-offline and «وضع العرض» as the Quran. «السابق / التالي» move by bayt. The whole poem is «بالباب» from the first chapter to the last. Rule 5 of CLAUDE.md is unchanged: its audio is in a build only when the permission is recorded.
- **MAT-04** MUST: `range:prefs` = `{ m, sel: { [material]: choice }, recent: [{ m, … }], tune, pos, loop, rate, echo, t }` (`text`, the open state of «نص المدى», dropped 2026-12-23 by RNG-46: deleted on load, still accepted in a backup). Each material gets its own last choice back; «آخر ما استمعت إليه» is kept as one list, but shows only the ranges of the material chosen (RNG-43). Preferences saved before v2.6 are migrated on load, and backups of both shapes import (DATA-60).
- ~~**MAT-05**~~ retired 2026-12-23 by RNG-46 (owner 2026-12-23: «نص المدى ممكن نشيله عشان كده كده في تابع في المصحف و شاشة العرض. كمان الترديد ممكن يتحط في المشغل ايكون واحدة زي السرعة مثلا»): the range is read in «وضع العرض» and «المصحف». It was: «نص المدى» (a disclosure under the player, its state remembered) lists the chosen range as text: verses with their numbers under sura headings, abyat with their numbers under chapter headings; the heading is printed wherever the group changes, also when the range starts inside a sura or a chapter. The row being heard is marked; a tap on a row moves there and plays. Quran text comes from the Tanzil-derived files only (LIC-01). It is the first, simple form of «seeing the whole matn / mushaf» (owner note 2026-11-30); a fuller reader is a later design.
- **MAT-06** MUST (v2.6.1): What cannot be heard in this build can still be read. A release build leaves a collection without a recorded grant or without files out of `data/audio/` altogether (AUD-33), so the page does not learn of it from the audio index: every adapter type may name the materials it can show as text (`readable`). Such a material is listed in «المادة» disabled, named in «لم يُضَف صوتها إلى الموقع بعد: …», and its whole text is under the page in «نص <title>» (rows of numbered abyat under chapter headings, nothing to play). This holds in a build without any audio too (under RNG-12). `/range/?m=<id>` of such a material — so also `/listen/` — opens with that text open and in view. This restores what the Tuhfa page showed without audio (old LIS-12).
  - *AC:* in a build with the Quran recitation only: the Tuhfa chip is disabled, 61 abyat under 10 chapter headings can be read, `data/audio/tuhfa.json` is never requested.

### 3.12 Reciting by voice «التسميع» (REC) — v2.7, owner request 2026-11-30 / 2026-12-01
The design, the owner's decisions and the stages are in `docs/RECITATION.md`. Stage 2 (exams) is specified here.
- **REC-01** MUST: The speech model runs **on the device**, in a worker (`assets/js/rec/worker.js`, Transformers.js with ONNX Runtime Web, WebAssembly); no audio leaves the device. Neither the model (`models/<name>/`, from `tools/asr/export.py` via R2) nor the runtime (`assets/asr/`, `tools/asr/vendor.mjs`) is in Git or in the precache; they are fetched on the first use and kept offline by the service worker. `data/asr.json` says whether the build carries a model (`{ model: null }` otherwise); without one there is no microphone anywhere. A model file larger than the host allows (25 MiB) is split into parts and joined by the worker.
- **REC-02** MUST: The model is chosen by measurement on recitation whose text is known (`tools/asr/bench.py`, workflow `asr-bench`): no false alarm on correct recitation, also through a phone-like channel, and a word cut out or replaced is caught. Round 1 (2026-12-02, 248 clips of Minshawi): Tarteel «whisper-base-ar-quran» (Apache-2.0) — 0 % false alarms in both, 98 % of cut words and 97 % of replaced words caught; it is the model of stage 2. The 8-bit export is checked through Transformers.js itself (`tools/asr/node-check.mjs`).
- **REC-03** MUST: The comparison (`core/recite-check.js`) is the site's own and deterministic: every expected word (the Tanzil text of the answer, pause marks left out) ends as «صحيحة», «قريبة», «خطأ» or «لم تُقرأ». Spelling of the mushaf, long vowels, hamza seats and joined or split words are not mistakes of the reader; a skipped word is never hidden by a join.
- **REC-04** MUST: In a Quran exam **and in the random exam** (its Quran questions; owner request 2026-12-02), every question whose whole answer is Quran text has «سمّع الإجابة» above its buttons. A tap starts recording (with a level meter and «انتهيت»); the first use also starts fetching the model, with its progress («يُنزَّل نموذج التصحيح مرة واحدة (…٪)، ثم يعمل دون إنترنت.»). After «انتهيت» the answer is checked, the words are shown marked, with «سمعتُ: …», the answer is revealed and the grade is set: صحيح when no word is wrong or missing and at most one is close; متردد when at most one word in ten (at least one) is wrong or missing; خطأ otherwise. The reader can change the grade as before (EX-10). Recording stops by itself after two minutes.
- **REC-05** MUST: The marks and what was heard are kept with the attempt (EX-17) and shown after a reload; «سمّع مرة أخرى» records again. A refused microphone or a failed check says so on the card and changes nothing else. A word's mark can be changed by tapping it (right → near → wrong → missing → right) and the grade follows (owner 2026-12-02). A word marked wrong or missing is let off as near when the model, asked about the known word itself (teacher forcing), finds it likely enough — the «second opinion» for unclear reading (owner 2026-12-02: «لو قرأت بشكل مش واضح بيطلع غلط»); its threshold (`KNOWN_TH` = −1, mean token log-probability) is measured with tools/asr/combine.mjs: asr-bench 2026-12-02, the page's own code and 8-bit model (node-check --known) — on the reciter's clear voice the model alone leaves 100 % of recited verses with no false alarm (over a phone 98 %); at −1 the second opinion keeps that (phone 100 %) and still catches 92 % of cut and 95 % of replaced words (without it 97 % / 95 %); at −2 it lets too much off (90 % / 89 %). Its gain is on unclear reading, which the reciter's audio does not have — to be tuned on the readers' own recordings.
- **REC-06** SHOULD: The Tuhfa exam gets the same once a model is measured on recited poetry (the Quran models are not).
- **REC-07** MUST (owner request 2026-12-02: «نسمع الإجابة بصوت الشيخ» as in the Tuhfa): the revealed answer of a Quran question, in a Quran exam and in the random exam, has «▶ استمع إلى الإجابة» when its verses are in the recitation: it plays them from the boundary before the first to the one after the last (two clips when they cross parts), and turns into «⏸ إيقاف» while playing.
- **REC-08** MUST (v2.9; owner 2026-12-08: «ليه الموديل في التسميع مش بيظهر كلمة كلمة و التصحيح بياخد وقت طويل», on a whole page or a long verse): a recitation is heard **while it goes on**. The model hears a stretch at once, never word by word, so the samples go to the worker as they come (`start` / `pcm` / `end`), and `rec/live.js` cuts them at the reciter's own pauses (a pause of 0.45 s once a piece is 8 s long; with no pause, the quietest place before 25 s; silence alone is not heard; pieces that wait while the model is busy are heard together). After each piece the words recited so far are marked on the card (the comparison's `open` form: the words after the last one heard are not «لم تُقرأ» yet); they cannot be changed by a tap before the end. When the reader stops, only what is left is heard, then the whole text is compared as before (REC-03) and the grade set. The second opinion (REC-05) is asked per piece, about the words that piece was heard to hold, so a whole page gets it too (PLN-21 had none). Measured with the page's own code on Minshawi (asr-bench run 47995960163, 2026-12-08), piece by piece against whole clips / 30 s windows: single verses the same (correct 100 %, over a phone 98 %, a cut word caught 97 %, a replaced word 97 % against 95 %); whole pages recited correctly graded «متقن» 15 of 18 against 11 (over a phone 13 against 10), words marked on them at the 90th percentile 6.5 % against 13 %, a verse left out still caught on 17 of 18. `PAGE_TH` stays. Not measured: the time on a phone (the bench machine hears at 0.1 × real time), and WebGPU. The owner's phone decides.
- **REC-09** MUST (v2.9; owner 2026-12-09: «لما اخلص تسميع مش لازم ادوس انتهيت لو الصفحة خلصت و اتصححت؟»): when the marks that come during the recitation (REC-08) reach the last word of the text, the recitation ends by itself as if «انتهيت» were pressed: what is left is heard, the whole text compared and the grade set. The button stays for stopping earlier. A last word not heard yet (the piece still open), or one of the last two words marked wrong or missing, does not end it: a stumble near the end can pair a repeated word with the last word as «wrong» (reviewer's simulation, 2026-12-09: 763 of 4281 stumbles reached the full length, the last word «wrong» in 746). A tap within 1.5 s after it ended by itself starts no new recitation (it was meant for «انتهيت»). The notice while listening says so: «أستمع… ينتهي عند آخر كلمة، أو اضغط «انتهيت».» Not verified: a model that completes the end of a verse from memory before it is recited, and how long the last piece takes on a phone (a last piece under 8 s is heard only when it reaches 8 s with its silence, so on a short answer the tap comes first).
- **REC-10** MUST (v2.9; owner 2026-12-09: «تصريح استخدام الصوت ساعات بيعلق ولازم اقفل الصفحة و افتحها تاني»): opening the microphone never needs the page closed. Once it was allowed on this page, a request not answered within 8 s fails with the «أعد المحاولة» notice (until 2026-12-10 it was made once more after 5 s: withdrawn, REC-13); the first request keeps its 30 s (the reader is reading the browser's question). A microphone that opens after its request was given up is closed at once. A tap on the button while the microphone is still opening gives the attempt up and the card returns to «سمّع» (it used to wait for the microphone). One recitation is one object (`live === me`): a microphone, marks or a timer that come late from an attempt given up never touch a newer one, on this card or another; a recitation dropped while it is being checked fails at once («cancelled») instead of waiting. A refused or unanswered request puts the 30 s back. A request that runs out says «تعذّر فتح الميكروفون. أعد المحاولة.». The cause on the iPhone is not known; this is the way out, not a cure. Not verified on an iPhone: whether a second request mutes a live microphone, and whether Safari asks again inside one page.
- **REC-13** MUST (v2.9; owner 2026-12-10, a screenshot from his iPhone showing «لم يُسمح بالميكروفون…» in «التسميع الحر»: «السماح للميكرفون دي بتشتغل بس لما اقفل البراوزر و افتحه تاني»; the same complaint as REC-10). The browser gives no reason, so every candidate found by the reviewer is closed, none verified on the phone:
  - the audio session: a page that has played sound keeps the session for playing only (`navigator.audioSession.type = 'playback'`, AUD-02); while a recitation is recorded it is `play-and-record`, and given back after;
  - asked once only: the second request of REC-10 (5 s, then again) is gone — it was outside the tap, and one more start and stop of the capture; a request that does not answer in 8 s (30 s the first time) says «تعذّر فتح الميكروفون. أعد المحاولة.»;
  - a page that is left (`pagehide`) closes every microphone it holds and gives up a request still pending; a card restored from the browser's memory does not say it listens; a microphone that opened before a failure is closed;
  - the refusal says what the browser said — its error's name and message and the time it took, in parentheses (a refusal in under about 0.3 s means no question was shown) — and «اسمح به من إعدادات المتصفح» only for `NotAllowedError`. WebKit bug 319706 (the capture device lost after an audio reset, cured only by closing the browser) gives that same name with the message «No AVAudioSessionCaptureDevice device»: if that is what the owner sees, it is the browser's bug and the site can only say so.
  - Owner, 2026-12-12, after trying on his iPhone (a recitation, then «تسميع حر» on the same page): «شغال». Which of the candidates above was the cause is not known.
- **REC-11** MUST (v2.9; owner 2026-12-09: «في التسميع التصحيح بيفضل مفتوح لما اروح للسؤال اللي بعده .. ممكن يخفى بعد الانتقال»): a recitation's result (the marks, their key, what was heard) is a foldable block under the line «التصحيح». It is open when it arrives, after a mark is changed, and after a reload (REC-05); a tap anywhere outside its card (the next question, «انتقل», a tab, another result's line) folds it in place, and what is under the finger stays where it was on the screen (the page moves by what the lowest folded result above the tap gave up). A tap on the player's bar or a notice does not fold it (the reader may be comparing the reciter with the marks). The line shows ＋ / － like the other foldable blocks. A tap on «التصحيح» opens or folds it by the reader's choice, kept while the page is open. Nothing is deleted: the marks and the grade stay with the attempt. «سمّع مرة أخرى» stays visible when folded.
- **REC-12** MUST (v2.9; owner 2026-12-09: «ينفع و التسميع شغال الايات تطلع لفوق عشان يبان دايما الجزء اللي بيتسمع؟»): while a recitation goes on, each time new marks come (REC-08) the page scrolls, smoothly and only as far as needed, so that the last words marked and the «انتهيت» button under them are in view, clear of the plan's bottom bar and the sticky tabs (also on an iPhone with a home indicator). A reader who scrolled the button off the screen on purpose is not pulled back; a reader who asked the system for less motion gets the move at once, not animated. It moves in steps, with the pieces (a piece is heard at a pause, 8 s or more apart), not word by word. The words not recited yet are never shown (it is a recitation from memory).
- **REC-14** MUST (v2.9; handover 2026-12-10, task 3: «جداول القياس الأربعة تخرج لأصوات الأعضاء من الفرع asr-bench»): the bench (`tools/asr/bench.py`) measures recordings from outside the reciters' parts. A folder holds the audio and a `clips.json` (`schemas/asr-clips.schema.json`): per clip its file (named from its reader's number: `r1-…`), its reader as a number (`r1`, never a name), its text **by reference only** (`2:255`, `2:1-3`, `t:12`, `t:12:2` with the grammar of `core/refs.js`; the words come from `site/data/`, never typed) and whether it was recited as it should be (`ok`) or with a real mistake (`del` / `sub` and the word, counted inside the reference). `tools/asr/clips.mjs` checks the whole file before any audio is read and names every problem. A clip recited as it should be gives `ok` and `phone`; with `--derive` its word times are found by forced alignment (`tools/asr/fa.py`, the MMS_FA of `tools/audio/align/`) and `del` / `sub` are cut from it as from the reciters' parts, the replaced word taken from another text of the same reader — only when every word's gop is at least `FA_TRUST` (−1.5, provisional: five verses of one reciter, n = 5). Rows carry `reader` and `origin` (`recorded` / `derived`); `score.mjs --by reader` and `--by origin` split the four numbers. In the asr-bench workflow, `.github/asr-bench-clips` names a set of the private bucket's `members/` folder (nothing else of the bucket can be named), or `self`, which writes the reciter's own clips out as such a set first (`bench.py --export-clips`). **Privacy (NFR-PRV, §7.6):** the recordings are never uploaded as an artifact, printed or committed; what the models heard, with reader numbers and references, stays in artifacts kept 1 day and out of the summary (`--no-examples`) — the repository is public, so this is public. docs/RECITATION.md («What becomes public») lists it; a member's written consent must cover it; naming a members' set is the owner's decision, and the owner deletes its bucket folder when the measurement is reported or the consent's period ends.
- **REC-15** SHOULD (v2.9; handover 2026-12-10, task 4: «تجربة بلا تدريب: محاذاة قسرية للنص المعروف … للحكم على كل كلمة», measured on the Tuhfa against the handover's ≈62 %): with `.github/asr-bench-fa` every clip of the bench is forced-aligned on its known words (`bench.py --fa`: per word its mean posterior, frames per letter, and three gop values — over the word, over its letters only, its worst letter) and `tools/asr/fa-score.mjs` gives the four numbers for the alignment alone and over the model («and» / «or»), with two bases: the model's text alone and the page as it runs (with the second opinion at `KNOWN_TH`). Which gop and which thresholds are chosen on one half and the numbers given on the other — by reader when there are several, else by text; a clip that could not be aligned is not clean, or counted apart for cut and replaced words; recorded and derived clips are shown apart. A measurement only: nothing changes on the page. First run, 2026-12-11 (the Tuhfa, 61 abyat): «model text and alignment» 67 % of correct abyat clean, 67 % over a phone (the page today 43 % / 26 %), cut words caught 93 %, replaced words 60 % (the page 93 %); docs/RECITATION.md has the table and its cautions: the word times the bench cuts at are MMS_FA's own (the Tuhfa's and al-Minshawi's), derived cases are chosen by the same statistic, one reader is on both halves, and MMS_FA (≈300 M parameters) does not fit a phone page — a good number would mean a small aligning model has to be found or made (an owner decision).


---

## 4. Data model and file schemas

All content is static UTF-8 JSON under `/data/`. Quran and Tuhfa texts are kept **byte-exact** from their sources, with no Unicode normalization: NFC would reorder marks (e.g. kasra and shadda). Every other string is NFC. Every file carries `"schema"` and `"version"`. A JSON Schema for each file lives in `/schemas/`, and `tools/validate-data.mjs` enforces it (TST-10).

### 4.1 Reference grammar
| Form | Meaning |
|---|---|
| `2:27` | Surah 2, verse 27 |
| `2:27:5-9` | Uthmani words 5–9 of 2:27 (1-based, inclusive) |
| `2:27:-4` / `2:27:4-` | Last 4 words / word 4 to end |
| `2:1-10` | Verse range |
| `t:16` | Tuhfa bayt 16 (both hemistichs) |
| `t:16:1`, `t:16:2` | First / second hemistich |
| `t:16:2:3-4`, `t:16:1:-2`, `t:16:2:3-` | Words of a hemistich |
| Inline token `[[q:2:171:-6]]`, `[[t:25:2:2-5]]`, `[[q:2:54:4-6\|2:54:9-10]]` | Text quoted inside `ask`, `tip`, `note` or summary strings. Rendered from the corpus in its own typography. Multiple refs joined with `\|` render separated by « … ». |

- **REC-16** MUST (owner 2026-12-12: «ينفع نخلي التصحيح أسرع في القرآن؟» — the wait at the end of each piece): every page is cross-origin isolated (`Cross-Origin-Opener-Policy: same-origin`, `Cross-Origin-Embedder-Policy: require-corp`; `_headers` for the host, and `sw.js` adds them to every page it serves, so the pages are isolated offline and on a host without headers once the worker is in place), so the speech model runs on up to 4 cores (one left for the page) instead of one. **Held (2026-12-12):** on the trial site the check on several cores never finished (a page served by the worker, isolated), and the fallback did not see it; until that is understood the model runs on one core unless the page is opened with `?asr=threads`, which the trial smoke sets in a separate, non-failing step that prints the time and the worker's console. Looked into (2026-12-12): with a small stand-in model the same runtime starts and runs on 3 threads here, with and without the service worker (no hang, and no gain on 2 cores); on the trial runner the Whisper model loads on 3 threads and its first inference never returns. It needs the real model, which only the workflows have, so the next step is a diagnosis inside a regular deploy, not pushes of its own (rule 7). A browser where the model does not start on several cores starts it again, once, on one. Everything the pages load comes from the site itself; a cross-origin script (the analytics beacon of DEP-07, when its token is set) must send `Cross-Origin-Resource-Policy` or is blocked, silently (ARCH-06). The trial smoke prints whether the page is isolated and the time of the second check (3 s of silence: 6 s with one core on the runner, 2026-12-12). Word-by-word marks need another kind of model (a small CTC model aligned to the known text), measured by the helper first (REC-15 follow-up).
- **REC-17** MUST (v2.9; owner's task message of 2026-12-12, step 4, quoted: «شوف ليه التسميع حتة حتة بـ Whisper نزل لـ ٠٪ على تسجيلاتنا»): the bench's second-opinion table (`tools/asr/combine.mjs`) counts every clip. Heard piece by piece (REC-08, `node-check.mjs --live`), the second opinion is asked only about words marked wrong or missing, so a clip with none has no `known` and was left out: the table then counted only clips that already had a false alarm («as now» 0 % clean on the Tuhfa, asr-bench run 48709471552, where the plain comparison of the same rows, `score.mjs`, gave 31 %, and the clips heard whole 31 %), and left out a replaced word the model missed (the «caught» share flattered). A clip with no `known` is now judged by the comparison alone, as the page judges it; a row lacking one text form only is left out of that form. Heard piece by piece, the Tuhfa clips were heard as the whole clips were (the same texts in both summaries): the drop was in the counting, not in `rec/live.js`.
- **REC-18** SHOULD (owner 2026-12-22, after the «واذكروا» app announced an experimental check of harakat and tajweed: «اه ابعتله»): the check should one day mark mistakes of harakat and tajweed (madd counts, ghunna, ikhfāʾ, iqlāb, idghām, qalqala), not only of words — the Tuhfa needs it most. Measured first by the helper in asr-bench (asked on PR #16, 2026-12-22), with the JS job deciding (skill quran-speech-pipeline): (1) HisnLabs/tajweed-v2 (Apache-2.0, 20.6 M parameters, 23 MB ONNX int8, Hafs and Warsh, per-word tajweed remarks) — the first candidate: does it run in the page with onnxruntime-web, its time on a mid-range phone, clean-without-false-alarm on correct and phone clips and the Tuhfa, mistakes caught; (2) adnanfet/khatma-model (CC BY 4.0, ≈89 MB, onnxruntime-web; words only, no tajweed) against today's whisper-base; (3) Quran Muaalem (Wav2Vec2BERT, licence not stated; likely too large for a phone) only if a small or ONNX version exists. Nothing changes on the page before the numbers and the owner's decision; a closed app's model is not used.
- **REC-19** MUST (owner 2026-12-22: «ابدأ القياس انا عايز اوصل لسرعة و كلمة وكلمة و التحفة»): the candidates are measured on the reciters' clips, the Quran parts and the Tuhfa in one run of asr-bench (job `engines`, `.github/asr-bench-engines`), beside the page's model (whisper-base with its second opinion) — the four numbers of `score.mjs` (clips with no false alarm, false alarms per word, the changed word caught, speed × real time on two cores). Tilawa v3 (`@tilawa/core` 2.5.1, MIT since 2.4: weights and SDK; `lite` 25 MB, `full` 68 MB) through its own engine following the declared verse word by word (`tools/asr/tilawa-check.mjs`: its confirmed mistakes as the words' marks; telemetry off), and its «Pronunciation Mode» (the v5 word verifier, 2.2 MB: harakat, shadda, madd, tafkheem, ghunna, qalqalah) for false notes on correct recitation (`pron-score.mjs`; catching real tajweed mistakes needs recordings that make them — not in this set). Tilawa's word numbers are Tanzil's (checked over the 6,236 verses of `ref-v3`, 2026-12-22); it covers the Quran only, not the Tuhfa. CTC models in ONNX (`tools/asr/ctc-check.py`: greedy decoding, raw-audio graphs only) on both sets; `inspect:` lists a repository's files and graphs (HisnLabs/tajweed-v2, Khatma's own package) to write their readers next. Nothing changes on the page before the numbers and the owner's decision.
- **REC-20** MUST (owner 2026-12-22: «بعدين عايز ازود لابلكيشن عالموبايل … المايك أثبت في التسميع»; plan `docs/plans/2026-12-22-mobile-app.md` step 1 — the microphone and lock-screen complaints happen only on the real iPhone and nothing recorded them): «سجل الجهاز», a log of what the phone did, kept on the device only. `core/diag.js` `log(kind, text)` keeps the last 80 lines in kv `diag:log` (DATA-51), written 300 ms after the call (after the UI), one write at a time; it never throws, also when the storage fails. Each line is the local time to the millisecond and the event. Logged: the first line of each page (date, path, iOS major, `app` for the installed app or `tab`, online / offline); `core/recite.js` — the microphone asked (its time-out), answered (ms), refused (error name, message, ms), timed out, or opened too late; the track's `ended` / `mute` / `unmute`; the audio context's `statechange`; every change of `audioSession.type`; a recording's start (sample rate), cancel, and at stop the samples received against those expected from the time it ran; `core/audio.js` — a `pause` the page did not ask for (position, visibility), `visibilitychange` (playing / paused / held), «الترديد» hold start and release (ms held), `mediaError` (code, position). `/admin/` shows it under «سجل الجهاز» (a read-only box) with «انسخ السجل» and «امسح السجل»; as ADM-05, the owner copies it himself and nothing is sent anywhere (NFR-PRV-02). Not in the backup (`makeBackup` leaves `diag:log` out). Amended 2026-12-23 (the tester's findings on step 1): the waiting lines are written at once when the page is hidden or left (they were lost within 300 ms of a reload); the page's own pause no longer hides the next system pause after `stop()` or a change of file (the flag is cleared on `emptied`); the `playback` session set by the player is logged too; a «الترديد» hold ended by a seek, a stop, another item or the reader's pause logs `release <ms> <cause>`; «انسخ السجل» says «تعذّر النسخ…» when the copy failed. Amended again 2026-12-23 (DATA-54): the lines are written at once only when the page is hidden without being left (the screen locked); once `pagehide` has fired (until `pageshow`) the log opens no database and its lines wait in memory. Amended 2026-12-23 (the reviewer's finding): this is checked again when a write that waited its turn begins and between its read and its write, and the lines of a write not made go back to the queue. TST-107.
- **DATA-01** MUST: Word indexing.
  - **Quran:** the words are the stored **Uthmani** verse split on spaces. Tokens made only of Quranic annotation marks (U+06D6–U+06ED, including pause marks and ۞) are not words. A mark between two selected words is rendered. A mark right after the last selected word is not rendered.
  - **Tuhfa:** the words are the stored hemistich split on spaces.
  - Indices always refer to these tokens, never to imla'i spellings. Example: «يا أيها الناس» is the 2 tokens `2:21:1-2`.
  - *AC:* unit tests on 2:2 (which contains pause marks), 2:21 and t:25.
- **DATA-02** MUST: Quoted Quran or Tuhfa text inside content strings is written as inline tokens.
  - The content lint fails on any run of 2 or more Arabic words inside «» that is not a token, unless the quote is listed in that file's `plainQuotes` allow-list. The allow-list is for chapter and rule names and other quotes that are not from the corpus.

### 4.2 Item model (used by prompts, answers, chain entries and summary items)
```json
{ "ref": "2:27:5-9" }                                  // one reference
{ "refs": ["2:54:4-6","2:54:9-10"], "join": "dots" }   // gapped: rendered «… » between parts
{ "text": "حروف الإظهار الحلقي" }                      // non-corpus text (prompt only)
// optional on any of the above:
"dots": "before"|"after"|"both"   // leading/trailing «…»
"label": "الكتاب"                  // rendered before the text, followed by «: »
"note": "قمرية"                    // rendered after the text in parentheses, may hold tokens
"showRef": true                    // append the verse/bayt number in parentheses, e.g. «(٤٩)»
"outOfRange": "bridge"|"lookalike"|"context"   // ref intentionally outside the exam range
```
Exactly one of `ref`, `refs` or `text` is set. Examples from the baseline:
- «ولهم عذاب عظيم (الكافرين)» → `{"ref":"2:7:-3","dots":"before","note":"الكافرين"}`
- «الكتاب: قمرية (ابغ حجك وخف عقيمه)» → `{"text":"الكتاب","note":"قمرية · [[t:25:2:2-5]]"}`
- «إنكم ظلمتم أنفسكم … فاقتلوا أنفسكم» → `{"refs":["2:54:<a>-<b>","2:54:<c>-<d>"],"join":"dots"}`, where the porting tool fills in the indices.

Chain answers are an explicit ordered list:
```json
{ "chain": [ {"ref":"2:63:1-3"}, {"ref":"2:64:1-2"}, …,
             {"ref":"2:68:1-2","note":"ما هي"}, {"ref":"2:69:1-2","note":"ما لونها"} ],
  "sep": " · " }
```
There is also a shorthand, which the loader expands into an explicit list:
`{"chainFrom":"2:43","chainTo":"2:30","words":2,"override":{"2:35":3}}`.
- `chainTo < chainFrom` is allowed and gives a reversed chain (baseline 43→30 and 74→63).
- `words` is the default number of words per verse; `override` sets it per verse.

Non-consecutive chains, such as «كل «وإذ» في الربعين بالترتيب» (49, 50, 51, 53 …) and «كل «والثان / والثالث»» (t:9, 12, 13, 21, 22), use the explicit list, with `showRef` where the baseline shows numbers.

### 4.3 Quran corpus
- **DATA-10** `data/quran/source.json`:
  ```json
  { "source": "Tanzil Quran Text", "edition": "Uthmani", "version": "1.1",
    "url": "https://tanzil.net", "retrieved": "YYYY-MM-DD", "sha256": "…",
    "options": { "pauseMarks": true, "sajdah": true, "rubElHizb": true,
                 "superscriptAlefTatweel": false, "basmala": "separate" },
    "notice": "<verbatim Tanzil notice>" }
  ```
  `options` records the exact download options, so TST-11 can reproduce the byte check. (Independent review 2026-12-05: the text said `sajdah` and `rubElHizb` were off; the imported text has both signs, so «۞» shows in answers — the requirement now states what ships.)
- **DATA-11** `data/quran/meta.json` holds:
  - `suras`;
  - `pages` (604 Madinah page starts);
  - `rubs` (240 hizb quarters);
  - `mushaf`: «مصحف المدينة».
  It is generated from Tanzil metadata by `tools/import-tanzil.mjs`.
- **DATA-12** `data/quran/002.json` is `{ "sura":2, "basmala":"…", "ayat":[…], "notice":"<Tanzil notice>" }`. The notice is included in every verbatim copy, as Tanzil requires.
  - The rub'-el-hizb sign is **not** included in the text (`rubElHizb:false`). The UI adds «۞» only where the design calls for it (PL-02).
  - v1 shipped surah 2 only. v2.2 also ships surahs 1, 3, 4, 20, 21 and 79–114 (`001.json` …), the suras the recitation collection covers (STG-10); the list is `SURAS` in `tools/import-tanzil.mjs`. For every sura but Al-Fatiha, the basmala Tanzil prefixes to verse 1 is stored apart (`basmala`, `basmalaPrefixed: true`). TST-11 checks every file.
- **DATA-13** MUST: Rub' openings for the plan are references: `data/quran/rub-openings.json` = `{ "2": [{"rub":1,"ref":"2:1:1-1"}, …] }`.
- **DATA-14** MUST: `import-tanzil.mjs` is the only writer of `data/quran/*`. TST-11 recomputes every verse from the original download.

### 4.4 Tuhfa corpus
- **DATA-15** `data/tuhfa/abyat.json`:
  ```json
  { "title":"تحفة الأطفال", "author":"سليمان الجمزوري",
    "source":{"file":"tuhfa-tashkeel.json","verifiedAgainst":null},
    "chapters":[{"n":1,"name":"المقدمة","short":"المقدمة","from":1,"to":5}, …],
    "abyat":{"1":["…","…"], …},
    "review":{"26":"pending","28":"pending","57":"pending"} }
  ```
- **DATA-16** MUST: Chapter names are defined once.
  - `name`: the long names from the listening page, used on the listening page and in headings.
  - `short`: the exam's names («المشددتان», «اللامات», «المثلان», …), used for quick ranges and tags.
  - Boundaries: 1–5, 6–16, 17, 18–23, 24–29, 30–34, 35–41, 42–47, 48–57, 58–61.
- **DATA-17** MUST: Any bayt whose `review` value is not `"verified"` is shown everywhere with the small note «قيد المراجعة». The build prints a warning listing these abyat, and LIC-11 governs release.
- **TAF-01** MUST (v2.5): `data/tafsir/muyassar/NNN.json` = `{ schema: "tafsir", id: "muyassar", sura, source: { file, sha256 }, ayat: [one text per verse] }`. `tools/import-tafsir.mjs` is its only writer, from `data/source/tafsir/muyassar/NNN.json` (the edition distributed by quran.com, taken from github.com/spa5k/tafsir_api, commit 311a038b). The importer drops the sura introduction the source puts before the first verse (up to «[التفسير]»), checks one entry per verse against the Tanzil verse count, and `--check` (part of `npm run validate`) fails when a shipped file differs from what it writes. Today: the suras that have recitation (1–4, 20, 21, 79–114). v2.6.1: every sura whose text is on the site has its tafsir (the importer fails otherwise); the source of Al-Ma'ida has the sura introduction without the «[التفسير]» mark, so there the introduction is recognised by its two headings and its «• …» paragraphs.
- **TAF-02** MUST (v2.5): Tafsir files are not in the precache (OFF-05). The service worker keeps a sura's file in the app cache the first time it is read; choosing a range reads the tafsir of its suras, so a range chosen online has its tafsir offline.

### 4.5 Exams and question bank
- **DATA-20** `data/exams/index.json`. Example entries:
  - `{"id":"baqarah-1","kind":"quran","status":"published","title":"اختبار ١ · البقرة ١–٤٣","short":"البقرة ١","sub":"آية ١–٤٣","card":"الربعان الأول والثاني · ص ٢–٧","sura":2,"range":[1,43],"rubs":[1,2],"pages":[2,7],"file":"baqarah-1.json","unit":"آية"}`
  - `{"id":"baqarah-3","status":"soon","card":"الربعان الخامس والسادس", …}`
  - `{"id":"tuhfa","kind":"tuhfa","range":[1,61],"file":"tuhfa.json","unit":"بيت","audio":"tuhfa", …}`
  - *AC:* a new published entry and its file appear on the hub, in the random exam and in history, with no code change (TST-30).
- **DATA-21** Exam file `data/exams/<id>.json`:
  ```json
  { "id":"baqarah-1", "version":"…",
    "summary":[ {"kind":"outline","title":"الربع الأول (١–٢٥): أصناف الناس",
                 "items":[{"range":"2:1-5","text":"المؤمنون: … وختامها «[[q:2:5:-3]]»"}]},
                {"kind":"pageStarts","pages":[3,7]},
                {"kind":"lookalikes","items":[{"refs":["2:36","2:38"],"text":"«[[q:2:36:1-2]]» بالواو، وبعدها «[[q:2:38:1-2]]» من غير واو"}]},
                {"kind":"codes","items":[{"label":"الإدغام","ref":"t:9:2:2"}]},
                {"kind":"chapters","playable":true} ],
    "rounds":["summary","pages","next", …,"random-number"],
    "roundText":{},
    "plainQuotes":[],
    "questions":[
      {"id":"baqarah-1/pages/01","type":"pages","page":{"from":2,"to":3,"dir":"forward"},
       "prompt":[{"ref":"2:5:-3","dots":"before"}],"answer":[{"ref":"2:6"}]},
      {"id":"baqarah-1/next/05","type":"next","prompt":[{"ref":"2:18","dots":"before"}],
       "answer":[{"ref":"2:19"}],"tip":"في السورة نفسها (آية ١٧١): «[[q:2:171:-6]]»، وهنا «[[q:2:18:-2]]»."},
      {"id":"baqarah-1/chain/05","type":"chain","ask":"التحدي الأكبر: بالعكس من ٤٣ إلى ٣٠",
       "prompt":[{"ref":"2:43:1-2"},{"text":"←"}],
       "answer":[{"chainFrom":"2:43","chainTo":"2:30","words":2,"override":{}}]},
      {"id":"tuhfa/quran-to-tuhfa/01","type":"quran-to-tuhfa",
       "prompt":[{"ref":"2:5:4-5","note":"البقرة ٥"}],"answer":[{"ref":"t:12"}],
       "tip":"إدغام بغير غنة: نون ساكنة بعدها راء"} ],
    "retired":[] }
  ```
  - `pages` questions carry `page`. Their `ask` is generated from the template «آخر صفحة <from>، فما أول صفحة <to>؟» (and «بالعكس: …» when `dir` is `back`). The validator checks the refs against `meta.pages`.
- **DATA-22** MUST: Question IDs have the form `<examId>/<type>/<nn>`. They are unique and never reused; removed IDs go into `retired`. The validator rejects:
  - duplicate IDs and reuse of retired IDs;
  - unknown types;
  - refs that do not resolve;
  - word ranges out of bounds;
  - answer or prompt refs outside the exam `range` that are not marked `outOfRange`. For example, baqarah-2's bridge to 2:43 and its look-alike citations of 2:35, 2:37 and 2:38 are marked `outOfRange`.
- **DATA-23** `data/round-types.json`:
  ```json
  {"id":"next","title":{"quran":"أكمل بعد الآية"},"intro":{"quran":"…"},"gradable":{"exam":true,"random":true}}
  ```
  - `random-number` has `"gradable":{"exam":false,"random":true}`.
  - `summary` is gradable in neither context.
  - These titles are the only source of round labels. History groups rows by type ID.
- **DATA-24** MUST: Porting the baseline content produces these question counts: baqarah-1 = 59 (pages 8, next 13, topic-end 7, repeated-word 9, lookalikes 9, mid-verse 8, chain 5), baqarah-2 = 61, tuhfa = 86. Any difference is explained in the porting log (DATA-26).
- **DATA-25** MUST (B1 comparison method): `tools/port/align.mjs` converts every baseline phrase into references.
  1. Normalize both the baseline phrase and **Tanzil Simple-Clean** (used only as a tool input, never shipped). Normalization:
     - remove tashkeel, Quranic marks and tatweel;
     - map أ إ آ ٱ to ا;
     - map ى to ي;
     - map ة to ه;
     - map ؤ to و and ئ to ي.
  2. Find the phrase's word span in the Simple-Clean verse.
  3. Map Simple-Clean word indices to Uthmani token indices with a per-verse alignment.
     - When the word counts are equal, the alignment is the identity.
     - Otherwise, an Uthmani token aligns to 2 Simple words when its normalized form equals their joined form, e.g. «يا» + «أيها».
     - Anything still unresolved is resolved by an entry in `tools/port/align-overrides.json`, written by a human.
  4. Write an alignment table for every phrase: `qid · field · baseline phrase · ref · normalized source phrase · match | mismatch | override`.
  - Tuhfa phrases are matched against `abyat.json` with the same normalization.
  - *AC:* 0 rows are `mismatch`. Every `override` row has a one-line reason.
- **DATA-26** MUST: Porting deliverable `tools/port/porting-log.md`. It lists every question whose content changed while porting: wording moved to فصحى, a ref resolved differently than the typed text suggested, or a split or merge. It gives the old text and the new text for each.

### 4.6 Audio manifest
- **DATA-27** `data/audio/tuhfa.json` (DATA-25 in v1):
  ```json
  { "reciter":"الشيخ أحمد مهدي", "format":{"codec":"mp3","bitrate":128000,"sampleRate":44100},
    "bayt":{"1":{"src":"audio/tuhfa/bayt/01.mp3","bytes":…,"dur":9.85,"sha256":"…"}, …},
    "chapter":{"1":{"src":"…","bytes":…,"dur":63.95,"sha256":"…"}, …},
    "full":{"src":"audio/tuhfa/full.mp3","bytes":…,"dur":680.93,"sha256":"…","chapterOffsets":[…]},
    "segments":{"1":[0,8.43,18.23], …} }
  ```
  `bytes`, `dur`, `sha256` and `chapterOffsets` are written by `check-audio.mjs --write` (AUD-30).

### 4.7 Plan definition
- ~~**DATA-30**~~ retired in v2.8 (`data/plan/baqarah.json` stays for reading old data). The plan's state: PLN-17 and the comment at the top of `core/hifz-logic.js`.

### 4.8 Storage (one namespace)
- **DATA-50** MUST: All state lives in the IndexedDB database `khayrukum`, in two stores:
  - `kv`;
  - `events` (keyPath `id`; indexes `t`, `qid`, `src`).
  The one exception is the localStorage key `khayrukum.theme`. Cache Storage holds only the caches in OFF-02.
  - *AC:* after using every tool, the localStorage keys are a subset of {`khayrukum.theme`}, and the only IndexedDB database is `khayrukum`.
- **DATA-51** `kv` keys:

| Key | Value |
|---|---|
| `device` | `{id, createdAt}` |
| `exam:<examId>` | `{round, grades:{qid:g}, open:{qid:true}, rand:{n,open}, session, startedAt, updatedAt}` |
| `exam:<examId>:r<n>` | one rub' of an exam (EX-40): the shape of `exam:<examId>`, with `fold:{key:1}` (QZ-20) as there |
| `stage:prefs` | «وضع العرض»: `{memo, taf, updatedAt}` (STG-28, STG-30) |
| `quiz` | «اختبار أي مدى»: `{updatedAt, kind, a, b, round, decks, stage, all, recent:[…], recentOpen, rand, rec, fold:{key:1}}` (QZ-01…20) |
| `quiz:g` | the grade of each verse in «اختبار أي مدى»: `{'<sura>:<aya>': g}` (QZ-17) |
| `random:prefs` | `{src:[examId], n, ranges:{quran2:[a,b], tuhfa:[a,b]}, updatedAt}` |
| `random:current` | `{set:[qid], idx, grades:[g], session, startedAt, done, updatedAt}` |
| `plan:baqarah` | `{pair, week:{reps[7], checks{}, clean, satBannerDismissed}, mistakes:[{id,text,deleted,updatedAt}], done:[pair], history:[{pair,clean,endedAt}], updatedAt}` |
| `plan:hifz` | «خطة الحفظ» (PLN-17): `{v:1, set, pages:{[page]:{t,S,D,last,learned,n,ext,C,fc,hist,mis,prov,rep}}, next, cur, curSteps, gmis, day, log, ov, at}` (`core/hifz-logic.js`) |
| `listen:prefs` | `{sel:[n], rate, loop, open:{}, updatedAt}` |
| `range:prefs` | `{unit:'P'\|'Q'\|'A', P:[from,to], Q:[from,to], A:{sura,from,to}, loop, rate, tune:{<part>/<key>/<s\|e>: seconds}, pos:{k,p}, updatedAt}` (RNG-10) |
| `ui:install`, `ui:inapp`, `ui:standaloneHint` | `{dismissedAt}` |
| `ui:hold` | AUD-53: `'silent2'` (default) \| `'silent1'` \| `'timer'` — the way a locked phone is kept sounding during a turn of «الترديد», chosen on `/admin/` |
| `diag:log` | «سجل الجهاز» (REC-20): `[line]`, the last 80; on this device only — left out of the backup |

- **DATA-52** MUST: All storage access goes through `store.js`.
  - *AC:* a grep finds no `localStorage` or `indexedDB` anywhere else, except the inline theme script.
- **DATA-53** MUST: On first run the app calls `navigator.storage.persist()` and shows the result in SET-03. Safari may otherwise erase a non-installed site's storage after 7 days without a visit.
- **DATA-54** MUST: Other tabs learn of state changes through BroadcastChannel `khayrukum`. The hub refreshes on `visibilitychange`.

### 4.9 History events
- **DATA-40** Event:
  ```json
  {"id":"<uuid>","t":…,"updatedAt":…,"dev":"<uuid>","session":"<id>","tool":"exam"|"random",
   "src":"baqarah-1","type":"next","qid":"baqarah-1/next/05","g":"ok"|"mid"|"bad","deleted":false,
   "snap":{"ask":"…","prompt":"<≤160>","answerRefs":["2:19"],"answer":"<≤160>","unit":"آية"}}
  ```
- **DATA-41** MUST: Grading rules. They keep the baseline semantics.
  - **Sessions.** A session is one exam page load or one random set. On the exam page, «ابدأ من جديد» also starts a new session. The baseline did not do this, and a reset followed by a re-grade then overwrote the earlier attempt's event; the new session keeps both attempts.
  - **Grade, or re-grade in the same session.** If the qid already has a live event in the current session, that event is updated (new `g`, new `updatedAt`). Otherwise a new event is appended.
  - **Clear.** Only an event of the **current** session is tombstoned (`deleted:true`). If the current session has none, for example because the grade was made in an earlier session and restored from `exam:<id>`, history is unchanged and only the attempt's grade is cleared.
  - **Re-grade in a new session.** The previous grade was restored from `exam:<id>`; the new grade appends a new event.
  - All statistics ignore tombstones.
- **DATA-42** MUST: `snap` is written when the grade is given.
- **DATA-43** MUST: At least 20,000 live events are kept. Beyond that, the oldest events are pruned, and tombstones older than 90 days are removed.
- **DATA-44** MUST: Merging (import now, sync later):
  - Events are merged as a union by `id`; the newer `updatedAt` wins.
  - kv keys are last-writer-wins, using `updatedAt`.
  - `plan.mistakes` is merged per item `id` with tombstones, so deleted mistakes do not come back.
  - `plan.done` is merged as a union.
- **DATA-60** Backup = `{format:"khayrukum-backup", schema:1, exportedAt, appVersion, device, kv, events}`.
- **DATA-61** MUST: Import:
  - validates the backup against its schema;
  - shows a summary and asks for confirmation;
  - merges per DATA-44;
  - is idempotent and never deletes data.
- **DATA-62** MUST (v2.9, 2026-12-08; found 2026-12-06): no sura file keeps the basmala inside its first verse. Tanzil writes the basmala it prefixes to 95:1 and 97:1 with the shadda of idgham on its first letter, so the importer, the validator and the recitation tools compare the first word without shadda; the stored `basmala` stays 1:1. The word times of part 61 were measured again on the corrected text (only 95:1 and 97:1 moved).

### 4.10 Legacy progress migration (not in v1, D-6)
~~MIG-01…04~~ are retired from v1. Members start fresh. If the owner asks for migration later, use this design.
- **Origins.** There are 3 legacy origins:
  - the hub bundle: hub, plan, exams 1–2, random, history;
  - the Tuhfa exam artifact;
  - the Tuhfa listening artifact.
  Only the first two hold progress worth moving; listening preferences are not migrated.
- **Export.** Each of the two old artifacts gets a button «انقل تقدّمي». It **copies** `{"format":"khayr-legacy","origin":"hub"|"tuhfa-exam","keys":{…}}` to the clipboard, because file downloads from a sandboxed artifact are not guaranteed. A download is offered only as a secondary option. The member pastes the text into SET-04.
- **Mapping.** Mapping is per exam, through `tools/migrate/legacy-map.json`:
  - positional IDs such as `pages0` and `next4` map to qids;
  - round titles in both فصحى and colloquial wording map to type IDs;
  - for Tuhfa, `next` maps to `next-bayt`;
  - `tool` is best-effort.
- **Keys.**
  - `khayr-history-v1`: events.
  - `baqarah-exam-public-1/2` and `tuhfa-exam-1`: `exam:<id>`.
  - `baqarah-plan-v1`: `plan:baqarah`.
  - `random-exam-prefs`: `random:prefs`.
  - `random-exam-current`: discarded.

---

## 5. Audio requirements

### 5.1 Assets
| Set | Files | Size | Used by |
|---|---|---|---|
| Per bayt | `audio/tuhfa/bayt/01–61.mp3` (from `abyat2/`) | ≈ 9.8 MB | Bayt buttons, selections, Tuhfa exam |
| Per chapter | `audio/tuhfa/chapter/01–10.mp3` (from `audio2/`) | ≈ 11 MB | «▶ الباب», exam summary |
| Whole poem | `audio/tuhfa/full.mp3` | ≈ 10.9 MB, 680.93 s | «شغّل التحفة كاملة» (D-2) |

Measured format: MP3, 128 kbps, 44.1 kHz, stereo. Total ≈ 31.7 MB.

- **AUD-01** MUST: A single bayt or a selection plays the per-bayt files. Bayt playback never seeks inside a chapter file or `full.mp3`.
- **AUD-02** MUST: Playback uses an `HTMLAudioElement` with `playsinline` and `preload="auto"`. Web Audio is never used for playback, because the iPhone silent switch mutes it. Where available, set `navigator.audioSession.type="playback"`.
- **AUD-03** MUST (amended 2026-12-23 by AUD-53): Each page has exactly one media element for the recitation; a second, silent one exists only during a turn of «الترديد» (AUD-53, way `silent2`) and is removed when the turn ends. A sequence moves to the next item by changing `src` inside the `ended` handler.
- **AUD-04** MUST: The whole poem plays `full.mp3`, and a chapter plays its own clip. In a selection, the gap between abyat (cached files) is at most 300 ms, measured from `ended` to the next `playing` event (TST-21, M-04).
- **AUD-05** MUST: `audio.src = …; audio.play()` runs synchronously inside the tap handler: no `await`, fetch or timer comes before `play()`.
- **AUD-06** MUST: Play failures:
  - If `play()` rejects with something other than a media error, retry once on `canplay`.
  - On a media error, fetch the file (from cache if possible), play it from a `blob:` URL, and resume at the same position.
  - If that also fails, show «تعذّر تشغيل الصوت. تحقّق من الاتصال أو من تحميل الصوت.» in a `role="status"` toast for 8 s, and reset the play button.
- **AUD-07** MUST: Early-end recovery. If `ended` fires while `currentTime < dur − 1.5 s`, reload the file from a blob URL, seek to that position and resume. This is done at most once per item.
- **AUD-08** MUST: Only one item plays at a time on the page.
- **AUD-09** MUST: Set `playbackRate` and `defaultPlaybackRate`, and `preservesPitch=true` (plus the webkit alias). Apply them again after every `src` change.
- **AUD-10** MUST: Pause and resume keep the position. A seek into a range that is not seekable falls back to the blob URL.
- **AUD-11** MUST: When a selection plays, the next 3 items are fetched into the audio cache in the background.
- **AUD-12** MUST: The seek bar is a custom slider, never `<input type=range>`:
  - `role="slider"` with `aria-valuemin`, `aria-valuemax`, `aria-valuenow` and `aria-valuetext` (e.g. «٠:٤٢ من ١:٠٤»);
  - `touch-action:none`, pointer capture, a preview while dragging, and the seek applied on release;
  - RTL mapping (start = right edge);
  - keys: ArrowLeft = +5 s, ArrowRight = −5 s, Home, End.
  - *AC:* a touch drag at 375 px leaves the page scroll position unchanged.
- **AUD-13** MUST: Time and position update at least 4 times per second while playing. Polling stops when nothing is playing.
- **AUD-14** MUST: Media Session:
  - title (LIS-02), artist «الشيخ أحمد مهدي», album «تحفة الأطفال», 512 px artwork;
  - actions: play, pause, seekbackward and seekforward (5 s), previoustrack and nexttrack (selection items, or chapters in the whole poem), stop;
  - `setPositionState` on every change.
- **AUD-15** SHOULD: In chapter and whole-poem playback, highlight the current bayt using `segments` and the measured `chapterOffsets`.
- **AUD-16** MUST (spike on the first day of the build): On the current iOS, check that background audio keeps playing with the screen locked, in Safari and as a home-screen web app, including advancing through a selection. If the home-screen web app fails, record this as a known limitation in «عن الموقع» and the README. It does not block release.

### 5.2 Audio launch switch
- **AUD-40** MUST: `site/config.json` contains `{"audio":{"enabled":true|false}}`. When `false`:
  - No audio file is deployed: the build leaves out `site/audio/`.
  - The audio manifest is not precached.
  - Every audio control is hidden (EX-07, EX-11, SET-02, LIS-11). `/range/` shows RNG-12. The hub card text follows 2.2.
  - *AC:* TST-36 builds with `false` and finds no `.mp3` in the artifact, no 404s, and no visible play control.
- **AUD-41** MUST: Audio files are not committed to the public repository until LIC-20 is granted. Until then they are kept out of Git (listed in `.gitignore`) and added to CI from private storage, or the site is built with `audio.enabled=false`. A public repository is itself a form of publishing.

### 5.3 Audio verification
- **AUD-30** MUST: `tools/check-audio.mjs` (using ffmpeg and ffprobe) fails CI when any of these holds:
  1. a file is missing, or its codec, sample rate or bitrate differs from `format`;
  2. a per-bayt duration differs from its segment's end − start by more than 0.15 s (current maximum 0.113 s), or from `dur` by more than 0.05 s;
  3. a per-bayt file has an internal silence of 0.6 s or more (`silencedetect=noise=-40dB`; the current maximum is under 0.4 s);
  4. a chapter file or `full.mp3` has an internal silence of 2.5 s or more (current maximum 1.61 s);
  5. a per-bayt file is non-silent for less than 85 % of its duration, or its mean volume is below −30 dB;
  6. the sum of chapter durations differs from the `full` duration by more than 0.5 s (current difference 0.37 s);
  7. `chapterOffsets` were not **measured**. The tool cross-correlates the first 3 s of each chapter clip against `full.mp3` and writes the offsets. The check fails if a match is weak (peak correlation below 0.8) or if an offset differs from the stored value by more than 50 ms;
  8. `sha256` or `bytes` do not match the files.
  These checks catch the earlier fade-at-the-wrong-timestamp bug, which silenced most of each bayt.
- **AUD-31** SHOULD: The tool writes a waveform PNG for each chapter as a CI artifact.

---


### 5.x Multi-collection audio from the same reciter (v2.1, owner input 2026-11-07)
The owner states that الشيخ أحمد مهدي will also provide **Quran recitation** and **lessons (دروس)**, not only the Tuhfa abyat.
- **AUD-32** MUST (was a second AUD-30): The audio manifest is collection-based: `collections[]` each with `id`, `type` (`poem` | `quran` | `lesson`), `reciter` (reference to a `reciters[]` entry with name and credit string), `items[]`, and optional `segments` (per bayt / per ayah / chapters with timings). The Tuhfa is one collection of type `poem`. v1 ships only this collection; adding a Quran or lesson collection is data-only plus audio files (TST: add a fixture `quran` collection with 2 ayat and a `lesson` with 2 chapters; pages that list collections pick them up without code changes).
- **AUD-33** MUST (was a second AUD-31): Quran recitation items are addressable by `surah:ayah` (and optionally by page and rub'), so exams can attach "listen to this ayah" to any Quran question later. In v1 this button stays hidden unless a `quran` collection containing that ayah exists.
- **AUD-32** SHOULD (later phase, not v1): a lessons page listing `lesson` collections (title, duration, chapters, speed, resume position per lesson, offline download per lesson).
- **AUD-33** MUST: Credit and permission are tracked per collection (`permission: {granted: bool, date, scope: ["web","apps","offline","segmenting","speed"]}`); a collection with `granted:false` is never served or committed (the release check enforces this per collection, extending the audio gate).
- **AUD-34** MUST (v2.2): A `quran` collection may consist of **part files** that each hold many verses. Its manifest has items of kind `part` (`src`, `bytes`, `dur`, `sha256`, `from`, `to` = first and last verse, `end` = where the recitation ends in the file) and `segments[<part id>] = { verses: [key, boundary, start(, q)], cues: [time, key, word] }` (schema `recitation-segments`):
  - `key` is `sura:aya`, `basN` (the basmala before sura N) or `pre0` (the isti'adha that opens the file); times are seconds in the part file; `boundary` is the middle of the pause before the entry, `start` its first sound, `q` (`amb` | `nopause` | `fallback`) marks a less certain start.
  - `word` is the 1-based word of the stored **Uthmani** verse (DATA-01) heard first in a speech chunk. The source timings count Simple-Clean words; `tools/audio/import-recitation.mjs` converts them (the same position when the word counts are equal, the DATA-25 alignment otherwise, scaled where that fails), so the site never needs Simple-Clean.
  - The manifest is written only by `tools/audio/import-recitation.mjs` from `data/source/recitation/<id>-timings.json`; the validator (TST-10) checks order, gaps, overlaps between parts, times, cue words against the shipped text, and that the manifest equals what the tool writes.
  - Verses are addressable by `sura:aya` through the index built by `core/range-logic.js` (extends AUD-31).
- **AUD-35** MUST (v2.2): `audio.js` plays **clips**: an item with `start` and `end` plays only that stretch of its file. In a sequence, the next clip in the same file continues without touching `src`; a clip in another file changes `src` (AUD-03). `state().time`, `dur` and `seek` are relative to the clip. A clip ends on time: once less than 0.5 s of playing time is left, a one-shot timer is set for exactly that time and cleared on pause, seek, rate change and clip change; the check on `timeupdate` and on the poll remains as the fallback for throttled timers (background tabs).
- **AUD-36** MUST (v2.2): The build handles audio **per collection**: with audio on, the files of each collection are copied from the audio folder and checked against its manifest; a collection none of whose files is present is left out of the build (manifest and index entry), and so is, in a `--strict` (release) build, a collection without a recorded grant. Audio files may be `.mp3`, `.mp4` or `.m4a`; the service worker serves all three from the audio cache with Range support (OFF-07) and their own media type.
- **AUD-37** MUST (v2.3): A part item may list `extras`: `{ id, start, end }`, passages after the end of the recitation that are not verses. They are written by `tools/audio/import-recitation.mjs` from the timings file, must lie after `end` and inside the file (validator), and their titles are UI strings keyed by `id`.
- **AUD-38** MUST (v2.5): After the media element's source changes, the position it reports is not trusted until the new file's metadata is loaded (some browsers keep reporting the old file's position): until then `state().abs` is the position asked for and no clip is ended. Without this a clip that ends earlier in its file than the previous clip did is skipped at once.
- **AUD-39** SHOULD (v2.5): When playback has been waiting for data for more than 1.5 s, a toast says «الاتصال بطيء… جارٍ تحميل الصوت» (offline: the «not saved» text). It is never shown while the audio plays.
- **AUD-42** MUST (v2.5): The files of a published collection are **not in Git**. `data/source/recitation/hosting.json` records the folder URL they are fetched from (`AUDIO_BASE_<ID>` overrides it); `tools/audio/fetch-audio.mjs` downloads them into the audio folder, checks each against the manifest's sha256 and keeps files already there. `build.mjs --audio auto` (script `build:site`) switches audio on when the files of at least one collection are there, and off otherwise, so a hosted build never fails for lack of audio.
- **AUD-43** MUST (v2.9; owner 2026-12-06, in his car: «الوقت تقريبا مربوط بوقت الفايل مش وقت المدى»): the time given to the lock screen and a car (`setPositionState`) on the listening page is the range's own: its whole length and the place in it, whatever files it is read from; a seek from there is a seek in the range. It is given again at every verse and every file change.
- **AUD-44** MUST (v2.9; the same report: «اللوجو كل اية بيروح و ييجي»): from verse to verse the title and place are changed in the same `MediaMetadata` object; a new one (with its picture) is made only when the picture changes. Whether a given car still reloads the picture on a new title is the car's doing: to be checked by the owner. The media-session code is `core/audio-session.js`, handed to the player by the listening page (`audio.useSession`); the exam pages, which only play an answer, no longer set lock-screen details (their size budget, NFR-PERF).
- **AUD-45** (v2.9, 2026-12-06, owner upload): parts 21–34 (Al-Anfal 45 … Ta-Ha 128) join the collection, timed by `audio-import` (runs 47662908998 and 47664668194); the verses its report names are to be checked by ear by the owner. Part 20 now runs to Al-Anfal 44: its file always held verses 43 and 44 (its name in the bucket said «1_4»), they were played as the tail of verse 42; its checked timings are kept and the two verses added. Six original files were renamed in the bucket to their true ranges (16, 19, 20, 21, 23, 31). Word times (STG-32) of the new parts are not measured yet.
- **AUD-46** (v2.9, owner's review of 2026-12-06 on `/admin/`): of the sixteen verse starts named first, fourteen are right as placed (`q` = ok now), Ta-Ha 1 moves 1.5 s later (its one word with it), Al-Anfal 53 is still open. The entry «البسملة – التوبة» is removed: At-Tawba has no basmala (the importer had laid one before every sura but Al-Fatiha; `chunkalign.py` now leaves At-Tawba out).
- **AUD-47** MUST (v2.9; owner 2026-12-06, after moving thirty verse starts on `/admin/`: «معظم الايات بتقطع متاخر في اخرها و بييجي اول الاية اللي بعدها», on the phone's own speaker, «جزء صغير جدا»): the sound around each start he moved was measured in 0.1 s steps (`snap.py`, audio-snap run): for 23 of 27 the start already lay on the first sound after a pause of 0.9–2.0 s, and a browser seeks an MP3 of this encoding within 0.06 s (measured). What he heard is the phone sounding on after a pause. So (1) those 23 starts are put back on the measured first sound, the four the sound confirms keep his value (`owner-shifts.json`); (2) the player ends a clip `tail` seconds of real time early (`audio.setTail`), the device's own value kept as `ui:tail`, 0 until measured.
- **AUD-48** MUST (v2.9; owner 2026-12-07, iPhone: «لما المدى يكون شغال و اخرج للصفحة الرئيسية ده بيحصل», an empty home page): leaving a page while it plays releases the audio element (`pagehide`: pause, drop `src`, `load()`), and a page restored from the back-forward cache after that reloads. `getJson` gives up after 10 s and asks once more; when the home page still cannot load its data it says so with «أعد المحاولة» instead of staying empty (§7.0: no dead ends). Not reproducible outside WebKit: waits for the owner's word.
- **AUD-49** MUST (v2.9; owner 2026-12-08, iPhone, after AUD-48: «المشكلة حصلت لما دست تابع في المصحف و المدى شغال», the mushaf page empty under its title): (a) the service worker read the whole cached file (tens of MB) again for every Range request of the media element, and the requests of the page opened next waited behind those reads: the file being played is now read once and kept in the worker's memory (the last two files), and a Range request for it does not touch the cache; (b) every page: if `#main` is still empty 12 s after it started, it shows «تعذّر تحميل المحتوى…» as a button that loads the page again, with a number saying where it stopped (1 the device's storage, 2 its data) — §7.0, no dead ends. Cause (a) is a reasoned guess: not reproducible outside WebKit, waits for the owner's word.
- **AUD-50** (v2.9, 2026-12-20, owner upload «رفعت باقي اجزاء القراءة»): parts 36–59 (Al-Hajj … An-Naba') join the collection, so the whole Quran is recited. Timed by `audio-import` (run 50651362213), verse starts re-placed by forced alignment (audio-realign run 50654044329: 545 of 3198 starts moved by more than 0.5 s, 115 by more than 2 s; these, and a few more, carry `q` = fallback and are on the review list of `/admin/`), word times (word-timings run 50658139546, as many uncertain words per part as before) and the reciter's pauses (audio-pauses run 50658139487). Five original names overlap or leave verses out; their ranges are set in `tools/audio/align/ranges.json` and checked by the time per letter of the verses at their edges (all between 0.9× and 1.5× of the part's median): m45 ends at Fatir 37 and m46 begins at 38; m57 ends at Al-Qalam 33; Al-Muzzammil 1–18 close m58; An-Naba' closes m59. The range unit tests follow the whole coverage.
- **AUD-51** MUST (v2.9; owner 2026-12-20: «الحصري» — «ابدأ ب١ بعدين نزود ٣»: the murattal first, the teaching edition later): a second Quran reciter, Sheikh Mahmoud Khalil al-Husary, the murattal. Made from everyayah.com's one file per verse (`Husary_128kbps`) by `tools/audio/align/perayah.py` (workflow audio-husary): the verse files are joined into 61 parts cut like al-Minshawi's, with the basmala (the file of 1:1) before every sura but Al-Fatiha and At-Tawba; every verse start is exact (the first sound of its file; the boundary halfway through the silence before it; `nopause` where there is none, 37 of 6348); one gain to −18 LUFS; MP3 mono 24 kHz 48 kb/s in the private R2 bucket (`husary/`). Timings in `data/source/recitation/husary-timings.json`, manifest `site/data/audio/husary.json` (one cue per verse); word times (word-timings run 50716869328, as many uncertain words per part as al-Minshawi's) and the reciter's pauses (audio-pauses run 50716869561), measured as for al-Minshawi — the workflows take the recitation from `.github/recitation-collection` (default «minshawi»). In the site: the range player shows one chip per reciter («القرآن الكريم – المنشاوي», «… – الحصري»); Settings offers «قارئ المصحف» (`ui:reciter`), which «المصحف», the answers by voice and «حمّل كل التلاوات» use; it is one choice (owner 2026-12-21: «اخترت الحصري و شغلت مدى مما سبق و شغل المنشاوي … ضغطت تابع في المصحف راح مشغل المنشاوي»): a Quran chip in the range player sets it too, the range player opens on it, a recent Quran range plays the reciter chosen now, and «تابِع في المصحف» carries the range's reciter (`&r=`); its manifest is not in the precache (OFF-05) but kept once read. Tests: TST-105.
- **AUD-52** MUST (v2.9; owner 2026-12-21: «ابدأ و كمل كله للاخر عشان اجرب كره واحده» — the third item after «ابدأ ب١ بعدين نزود ٣»): the Husary teaching edition, «المصحف المعلّم» (everyayah.com `Husary_Muallim_128kbps`), made as AUD-51: 61 parts (`u01`…`u61`, collection `muallim`, its own R2 folder), exact verse starts (19 of 6348 without a pause before them), word times and pauses measured as for the other two. Its verse files are the sheikh alone (about 1.1× the murattal's time), no children's repetition. A verse file whose sound touches its edges is reported, not refused (the files are cut close; joined, a file's first sound is its verse's start). In the site a second edition of one reciter is named by its edition: the range player's chip «القرآن الكريم – الحصري المعلّم» (`short` of the collection), and in Settings «الشيخ محمود خليل الحصري – المصحف المعلّم». On the trial address only (LIC-28). Tests: TST-105.
- **AUD-53** MUST (owner 2026-12-22: «بعدين عايز ازود لابلكيشن عالموبايل» — «الصوت يكمّل والشاشة مقفولة»; 2026-12-23, asked when the sound stops on his locked iPhone: «بس مع «الترديد»», «مش بيقف»; plan `docs/plans/2026-12-22-mobile-app.md` step 2): «الترديد» goes on with the screen locked. A locked phone suspends a page with nothing sounding within seconds, so the timer of a turn never fired and the recitation stayed paused. While a turn waits (`core/audio.js` `holdAt` / the hold at a clip's end, until `release()` or the turn ends otherwise) the page keeps sounding: way `silent2` (default) — a second `<audio>` loops one second of silence (a WAV made on the device, `core/audio-session.js` `wav()`, 8 kHz, 8 bits, mono, played from a blob URL; CSP `media-src blob:`), the recitation's element stays paused at its place, so `release()` is unchanged; `silent1` — the same element plays the silence and goes back to its file and place after (the page shows the turn as with `silent2`: ▶, the time where it stopped); `timer` — nothing (as before). The way is chosen on `/admin/` «تجربة الشاشة المقفلة» (kv `ui:hold`, read by the listening page) so that the owner can try each with the phone locked; «سجل الجهاز» (REC-20) records `keep <way>` / `keep no <error>` / `keep off`, `hold`, and `release <ms>` (with its cause — `seek`, `stop`, `start`, `pause`, `off`, `end`, `leave` — when the turn did not end by itself or «أكمل»). The losing ways are deleted after the trial. During a turn the Media Session says `playing` (the lock screen keeps the player); its pause ends the turn and pauses (no timer goes on after it); its play goes on as «أكمل». Nothing visible changes on the page. With «بلا توقف» no second element is ever made. Amended 2026-12-23 (the tester's findings on step 2): an iPhone refuses `play()` to an element never started in a tap, so the second element is made once and started then paused (`keep unlock`) inside the reader's tap on play (or on «الترديد», or play from the lock screen), and the same element serves every turn (added to the page only during a turn); a system pause of it is logged `pause keep <visibility>`. With `silent1` the silent clip's own `play`/`playing` events do not count as the recitation playing, and the change of file back marks the player paused, so the lock screen's pause during a turn leaves a player that one ▶ resumes. With `timer` nothing sounds, so the lock screen says `paused` during a turn. The lock screen's ±5 s moves on the range's clock as the page's ±5 buttons; during a turn it ends the turn and the recitation goes on. Amended 2026-12-23 (the reviewer's findings on mobile step 1/2): the system pausing the silence during a turn (a call, Siri, headphones pulled out, a car gone) ends the turn as the lock screen's pause does — the recitation stays paused, its place kept, and ▶ goes on as «أكمل» — with both `silent2` (the second element paused) and `silent1` (the same element paused while it plays the silence); before, the turn's timer then played the recitation by itself, perhaps on the phone's speaker. For the battery, a turn that has sounded silence for 3 minutes ends the same way (logged `keep cap`). TST-108.
- **DATA-54** MUST (v2.9; owner 2026-12-08 23:45, iPhone: the notice of AUD-49 showed «1» — the page waited for the storage): no write to the database is begun when a page is left (the listening page wrote its place on `pagehide`; on iPhone that write was never finished and the next page's first transaction waited behind it — the place is kept every five seconds while it plays and on every pause instead), and a page that is left closes its connection (`pagehide`), reopening it if it is shown again. This is the cause the notice pointed at; AUD-49 (a) stays as it lightens the worker, but was not the cause. Owner, 2026-12-09, on the iPhone: «اعتقد شغالة كويس».
- **ADM-08** MUST: `/admin/` has «معايرة القطع على هذا الجهاز»: it plays the end of Al-An'am 95 up to the measured start of 96 and lets the owner raise the tail in steps of 0.05 s until nothing of 96 is heard; the value is kept on the device, used by the listening page, and is the first line of the copied text (`tail 0.25`).

## 6. Offline / PWA requirements

- **OFF-01** MUST: Manifest:
  - `name` «خيركم من تعلّمه», `short_name` «خيركم»;
  - `lang` "ar", `dir` "rtl";
  - `start_url` "/?source=pwa", `scope` "/", `display` "standalone";
  - theme and background colours;
  - icons: 192, 512 and 512 maskable, plus a 180 apple-touch-icon. The icons are derived from `group-icon-baqarah.png` and total at most 150 KB. The 672 KB original is not shipped.
- **OFF-02** MUST: `/sw.js` with scope `/`. It uses exactly four caches (independent review 2026-12-05: the text said two, the code had three):
  - `khayr-app-<buildHash>`: all precached HTML, CSS, JS, fonts, icons, `/data/**` and `config.json`;
  - `khayr-audio-v1`: audio files, kept independent of the app version;
  - `khayr-asr-v1`: the speech model (REC-03), kept across versions;
  - `khayr-data-v1`: files kept once read (OFF-05a), kept across versions.
- **OFF-05a** MUST (independent review 2026-12-05): The files too large for the precache that are kept once read — the tafsir (TAF-02), the word times (STG-34) and the speech runtime (REC-03) — live in `khayr-data-v1`, which no deploy deletes; served from it at once and refreshed in the background when the network answers. Before, they were in the versioned app cache, so each update emptied it and the voice check stopped working offline. Test: TST-24 reads a tafsir file under build A and reads it offline under build B.
- **OFF-02a** MUST (B2, precache integrity):
  1. The build **inlines** `BUILD_HASH` and the precache list (`[{url, sha256, bytes}]`) into `sw.js`. Every deploy that changes any file therefore changes the bytes of `sw.js`.
  2. The SW is registered with `updateViaCache:'none'`.
  3. During `install`, each file is fetched with `cache:'reload'` from the URL `<url>?__v=<sha256[0..8]>`. This bypasses both the HTTP cache and GitHub Pages' CDN edge cache, which is keyed on the full URL.
  4. Each response body is hashed with SHA-256 and compared with the list. The file is stored under its clean URL only if the hashes match.
  5. If any file mismatches or fails, the SW retries it once after 5 s. If it still fails, `install` throws. The previous SW stays in control unchanged, and the browser's next update check retries the install.
  - *AC:* see TST-24b.
- **OFF-03** MUST: The precache completes during `install`, and the page is then notified (HUB-09).
  - *AC:* after the first visit completes, every canonical URL works offline, and grading works offline.
- **OFF-04** MUST: Navigation requests are served cache-first from the app cache, ignoring the query string (`/exam/?id=…` is served `/exam/index.html`), with `/404.html` as the fallback. `/data/**` is served cache-first.
- **OFF-05** MUST: Excluding audio, the precache is at most 2.0 MB. The build fails if this is exceeded. (2026-12-20: with the whole recitation's manifest the trial build reached 2.17 MB; the build now writes every JSON file without spaces — the data stay readable in Git — and the trial precache is about 2.0 MB minus 40 KB. The next step, if it grows again, is to keep each part's verse and phrase times in their own file, read once like the word times.)
- **OFF-06** MUST: Audio is cached in two ways:
  - on the first online play, by a full non-range background fetch that is deduplicated;
  - by «حمّل الصوت كله».
  Cached audio survives app updates.
- **OFF-07** MUST: Range handling. For a request with a `Range` header whose URL is in `khayr-audio-v1`, the SW responds from the cached body:
  - `206` with `Content-Range: bytes s-e/total`, `Content-Length`, `Accept-Ranges: bytes` and `Content-Type: audio/mpeg`;
  - supported forms: `bytes=s-e`, `bytes=s-` and `bytes=-n`;
  - an unsatisfiable range gets `416` with `Content-Range: bytes */total`;
  - a request without `Range` gets `200` with the full body.
- **OFF-08** MUST: A `206` response is never stored. Uncached Range requests go to the network unchanged.
- **OFF-09** MUST: Audio is cached only if its body's `bytes` (and `sha256`, when downloading all) match the manifest.
- **OFF-10** MUST (update flow, multi-tab safe):
  - The new SW installs per OFF-02a, then waits.
  - Pages show «يتوفر تحديث» with «حدّث الآن», except on a page that is playing audio, which shows it after playback stops.
  - «حدّث الآن» posts `SKIP_WAITING`.
  - On `controllerchange`, every open tab reloads exactly once. The guard reloads only when the previous controller was not null and this tab has not already reloaded for this controller.
  - A tab that is playing audio instead shows «يتوفر تحديث — أعد التحميل بعد انتهاء الاستماع». Because all modules load statically (ARCH-07), it keeps working until then.
  - Activation is also announced on BroadcastChannel `khayrukum`.
  - Nothing reloads without a user tap, except the coordinated reload after the user chose «حدّث الآن».
- **OFF-11** MUST: On `activate`, old `khayr-app-*` caches are deleted, and so are audio entries whose URL (including `?v=<sha8>`) is not in the current manifest. `khayr-audio-v1` itself is never deleted on update.
- **OFF-12** MUST: The SW is registered after `load`. The app works if registration fails.
- **OFF-20a** MUST (owner request 2026-12-02: «نعمل أوبشن أوفلاين ينزّل الكاش كله على التليفون»): the button reads «حمّل كل التلاوات للاستخدام دون إنترنت» and takes **every recitation** of the build (the Tuhfa and the Quran parts), then the speech model of «سمّع الإجابة» when the build has one; the service worker keeps the model (its own cache `khayr-asr-v1`, kept across versions) and the speech runtime once fetched, so the voice check works offline.
- **OFF-20** MUST: «حمّل الصوت كله» is **driven by the page**:
  - it shows the size;
  - it checks `storage.estimate()`, and if space is short shows «لا توجد مساحة كافية على الجهاز»;
  - it calls `persist()`;
  - it fetches 3 files at a time and writes each verified file to `khayr-audio-v1` as soon as it is complete;
  - it shows «<k> من <n> ملفًا · <MB>», with «أوقف»;
  - it ends with «الصوت محفوظ على الجهاز ✓».
  Leaving the page stops the download. The settings and listening pages then offer «أكمل التحميل (<k> من <n>)», which skips files already cached.
- **OFF-21** MUST: «احذف الصوت المحفوظ» deletes `khayr-audio-v1`.
- **OFF-22** MUST: Audio status is computed from the cache.
- ~~OFF-23~~ Merged into HUB-06.
- **OFF-30** MUST (v3.0, usability review 2026-12-22): Settings «المصحف دون إنترنت» has «احفظ المصحف كله (≈ <MB> م.ب)»: the text of the 114 suras, and when the build has «المصحف» its 13 line files and 606 page fonts (`core/offline-pack.js`), read four at a time into `khayr-data-v1` (the cache the worker serves them from, kept across updates). The size is the build's (`config.json` `pack.bytes`, tools/build.mjs). It shows progress «يُحفَظ <k> من <n>…» with «أوقف»; leaving the page stops it; what was kept stays (the suras already in the precache count too) and under the button «على جهازك منها <k> من <n>، ويُحفَظ الباقي فقط.» — only the rest is read; a failure says «انقطع الحفظ…» and keeps what was saved; when everything is there it says «المصحف محفوظ على جهازك ويعمل دون إنترنت ✓».
- **OFF-31** MUST (v3.0): the offline banner promises only what was saved (OFF-24).
- **OFF-32** MUST (v3.1; owner 2026-12-23: «نكمله ل باقي السور و يبقى فولدابل»): the outlines follow the sura texts (PLN-20, OFF-05a): `data/outlines/index.json` and the outlines of the precached suras (`data/quran/source.json` `precache`) are precached; the others are kept once read in `khayr-data-v1` (the worker's keep-once rule matches `data/outlines/NNN.json` as it does `data/quran/NNN.json`), so a span read once has its «قبل أن تبدأ» offline after any update; «احفظ المصحف كله» (OFF-30) reads the outline files of the index too, and its size counts them. TST-112 (offline reload), TST-24 (read under build A, offline under build B).
- **OFF-24** MUST: When `navigator.onLine` is false, a banner reads «أنت الآن دون اتصال — يعمل ما حُفظ على جهازك (لحفظ المصحف كله: الإعدادات)» (v3.0, OFF-31: until then «كل شيء يعمل من الجهاز», which was not so for a mushaf page or a sura never opened). «هذا الصوت غير محفوظ بعد» appears only when an uncached file is requested while offline or after its fetch failed.

---

## 7. Non-functional requirements

### 6.9 Usability review, second list (v3.0, 2026-12-22)

- **GEN-10** MUST: A number in a text box is shown in Arabic-Indic digits (`type="text"`, `inputmode="numeric"`), the digits typed are turned into them, and Arabic-Indic, Persian and Latin digits are all read (`fmt.num`); the version number in «الإعدادات» and «عن التطبيق» is written the same way.
- **GEN-11** MUST: A count agrees with its noun in Arabic (`fmt.count`): one and two by the word alone or its dual, 3–10 with the plural, 11–99 with the accusative singular, hundreds with the singular.
- **MAT-07** MUST: The credit line of the teaching edition names it: «تلاوة الشيخ محمود خليل الحصري – المصحف المعلّم».
- **DATA-63** MUST: Sura names are spelled correctly («إبراهيم»); the correction is made by `tools/import-tanzil.mjs`, never by hand in the generated file, and never touches Quran text.
- **DATA-64** MUST (v3.1; owner 2026-12-23: «نكمله ل باقي السور و يبقى فولدابل»): the outlines are one source file per sura, `data/source/outlines/NNN.json` — `{ schema: "outlines-source", sura, basis, aim?, sections: [[from, to, title, [[from, to, text, src?]], reviewed?]] }`, a section being the piece of the sura between two rub' starts (the whole sura when it holds none), `basis` `muyassar` («التفسير الميسر», CNT-03) or `earlier` (al-Baqarah's, written before), `plainQuotes` the short quotations that are not Quran words (as in exams), `exams` / `handExams` al-Baqarah's exams (EX-41), `version`, `note`; any other top-level key fails — checked and written by `tools/write-outlines.mjs` (`tools/lib/outlines.mjs`) into `site/data/outlines/NNN.json` — `{ schema: "outline", version, by: "ours", sura, aim?, sections: [{ from, to, rub, title, review, items: [{ range, text, src? }] }] }` (`schemas/outline.schema.json`, minified by the build) — and `site/data/outlines/index.json`, the suras that have a file (`schemas/outline-index.schema.json`), so a sura not written yet is not taken for a failed read. `tools/validate-data.mjs` validates both, every item inside its section and its sura, every reference; `tools/content-lint.mjs` checks their titles and items (GEN-01, DATA-02). Besides the sura sources the directory holds one file, `aims-biqai.json`, the aims source (CNT-04). For al-Baqarah the same tool still writes the exams `baqarah-5` … `baqarah-10` (EX-41) and fails when the outline blocks of `baqarah-1` … `baqarah-4` differ from the source (one source of truth). TST-112.
- **MSH-18** MUST: Entering «ملء الشاشة» of «المصحف» or «متن تحفة الأطفال» adds a history entry; the phone's «رجوع» closes full screen and stays on the page; leaving by the button removes the entry.
- **MSH-19** MUST: On a phone held upright the page buttons of «المصحف» and «متن تحفة الأطفال» stay at the foot of the screen, inside the safe area, and «اسحب لتقليب الصفحة» is shown once (`ui:swipeHint`) until tapped or a page is turned.
- **MTN-09** MUST: The explanation a tap opens is scrolled into view (at once under reduced motion).
- **EX-42** MUST: The opening of an exam has one start button.
- **RNG-42** MUST: The player's title wraps to two lines instead of being cut.
- **RNG-43** MUST (owner 2026-12-22: «لما اختار التحفة ليه بيعرض عليا القرءان لسه؟»): «آخر ما استمعت إليه» (RNG-18) shows only the ranges of the material chosen — with the Tuhfa, its ranges; with the Quran, its ranges of every reciter (AUD-51 plays them in the one chosen). The others are kept and come back with their material.
- **RNG-44** MUST (owner 2026-12-22, on «الاستماع إلى التحفة»: «مش عايز اشوف المادة دي خلاص ريداندانت»): the material is chosen on the hub — «الاستماع والتكرار» under «القرآن الكريم» (`range/?m=quran`), «الاستماع إلى التحفة» under «تحفة الأطفال» (`range/?m=tuhfa`) — so the page offers no choice of material. With the Tuhfa it shows no material chips and is titled «الاستماع إلى التحفة»; with the Quran and two or more recitations it shows them under «القارئ» by name only («المنشاوي»، «الحصري»، «الحصري المعلّم»: AUD-51/52), titled «الاستماع والتكرار»; with one recitation, nothing. The usage line reads «اختر المدى وشغّله: …». Another material is reached from the hub (or «تابِع»).
- **NFR-PERF-07** MUST: Layout shift on opening «متن تحفة الأطفال», an exam and «اختبار أي مدى» at 1440 px is at most 0.05.
- **NFR-A11Y-10** MUST: The home link is a target at least 44 px high.
- TST-106: GEN-10/11, DATA-63 and MAT-07 — `tests/unit/fmt.test.mjs`; the rest — `tests/e2e/review.test.mjs` (and `reciter.test.mjs` for MAT-07).

### 7.0 Product feel (NFR-FEEL) — standing requirement (owner, 2026-11-11)

The product must always be **interactive, fast, smooth and seamless**. This applies to every page and every
feature, now and later, and outranks convenience in implementation. A change that makes the app slower,
jumpier or less direct is a regression even if every functional test passes.

- **NFR-FEEL-01 Interactive** MUST: Learning features ask the reader to act (tap, choose, order, reveal,
  recite) and answer every action with immediate, visible feedback. Reading-only screens are the exception.
- **NFR-FEEL-02 Fast** MUST: A tap shows its result within 100 ms on a mid-range phone (4× CPU throttling in
  Chromium); interaction to next paint ≤ 200 ms. Pages open from the cache within 1 s, offline included. Local
  data never shows a spinner. The UI is updated first and saved after, never the other way round.
- **NFR-FEEL-03 Smooth** MUST: No layout shift when answering, revealing or moving to the next question; the
  scroll position follows the reader's focus (the next question comes into view; the page never jumps to the
  top). Motion is short (≤ 200 ms), never blocks input, and is off under `prefers-reduced-motion`. Audio
  repeats and joins without gaps.
- **NFR-FEEL-04 Seamless** MUST: No dead ends: every finished state offers the next step. Work is never lost:
  every answer, position and setting survives reload, closing the app and going offline, and the reader
  resumes where they left. No confirmation dialogs except for destructive actions. Wording, controls and
  behaviour are consistent across pages and rounds.
- **NFR-FEEL-05 Gate** MUST: Every feature is checked against FEEL-01..04 before release, on a phone-width
  viewport, and the check is recorded in its commit or PR. Measurable parts become automated tests (TST-60).
- **NFR-FEEL-06** MUST (2026-12-12, TST-101): a place given by a link (`?p=` in «المصحف», `?b=` in «متن التحفة») is used once and dropped from the address, and saved, so that a reload — or Safari bringing a tab back — returns to where the reader is.
- **NFR-FEEL-07** MUST (owner 2026-12-12: «ليه عالكمبيوتر الشاشة بتبان صغيرة كأنها تليفون؟»): on a wide screen (≥ 64em) everything is drawn larger (112.5 %, 125 % from 90em), the hub's cards stand in two columns (62rem), and «المصحف» / «متن التحفة» drop the page title (the sura and juz choosers say it) so that the two pages take the height of the screen with the buttons still in view (1440×820: 378×590 each; 1920×1080: 544×850). A phone is unchanged.
- **NFR-FEEL-08** MUST (owner 2026-12-12, a phone screenshot: the page ran under the bar in «ملء الشاشة», and closing the tafsir left a large empty room): in «ملء الشاشة» the page takes exactly the room between the bars as drawn (measured: the page buttons may take two lines, «التسميع الحر» adds a row at the top); the room made under the page for the tafsir sheet goes when the sheet closes (TST-101 b).
- **NFR-FEEL-09 A map the reader understands** MUST (owner 2026-12-22: «في سهولة الاستخدام ان المستخدم يفهم الخريطة بسهوله»): a first-time reader can tell from the hub what the site holds and where each thing is, without trying cards at random.
  - The hub is ordered by what the reader does, and each section is named by what is in it (2.2, HUB-11). A new feature goes into the section of what it is for, never into a new section at the end.
  - One name per thing, the same on the hub card, the page title, the back links, Settings and the strings of other pages. One word keeps one meaning (e.g. «وِرد» is the plan's pages of the day; the review of mistakes is «مراجعة الأخطاء»).
  - Every page says where the reader is (its title; the sura, page, juz', range or bayt shown) and has a way home.
  - Pages that show the same stretch lead to each other for that stretch (HUB-13): the Quran's «المصحف» ↔ «الاستماع والتكرار» ↔ «اختبار أي مدى», the plan's pages to all three; the Tuhfa's «المتن والشرح» ↔ «الاستماع» ↔ «الاختبار».
  - The common tasks take at most two taps from the hub: continue in the mushaf, today's pages of the plan, the last range heard («تابِع», HUB-12), listen to a range, be tested on a range, the Tuhfa exam.
  - Nothing is reachable only by a typed address (except `/admin/`).
- **NFR-FEEL-10 Usability review** MUST (owner 2026-12-22): before a release, and after a batch of features, a separate review agent (one that did not build them) walks the site at phone width (390 px, RTL, light and dark) and at 1440 px, as a first-time and as a returning reader, online and offline, and reports by priority with evidence. It measures, not guesses: time to first content, layout shift (CLS ≤ 0.05 per page), tap targets (≥ 44 px), text cut or overflowing at 390 px, contrast, elements under fixed bars, dead ends, wording that is not فصحى or differs between pages, digits (GEN-03), the taps of the common tasks of NFR-FEEL-09, and three questions a new reader asks (e.g. «أين أراجع وِرد اليوم؟», «أين أسمع الشيخ يردّد؟», «أين أختبر نفسي في التحفة؟»: taps and wrong turns). It draws the map as it is. What it could not test (real audio and microphone, iPhone Safari) is listed for the owner. The first review (2026-12-22, v1 at 7d891a6) led to HUB-11…14, HIS-12/13, OFF-30/31, QZ-18 and the fixes of v3.0.

### 7.1 Performance (NFR-PERF)
- **NFR-PERF-01** SHOULD: Lighthouse mobile on `/` and `/exam/?id=baqarah-1`: Performance ≥ 90, LCP ≤ 2.5 s, CLS ≤ 0.05. This is advisory in CI (TST-26).
- **NFR-PERF-02** MUST: Bytes transferred until the `load` event, excluding the SW precache: at most 400 KB gzip for `/`, and at most 250 KB more for each other page, excluding the data JSON it needs.
- **NFR-PERF-03** MUST: First-party JS is at most 150 KB uncompressed per page, as native ES modules with no framework (120 KB until 2026-12-10; owner decision that day: «زوده» — six pages had reached 104–120 KB, about 40 KB as transferred, and staying under it cost readable code three times in one day; NFR-PERF-02 and the 2 MB precache keep guarding what a phone downloads). CSS (`app.css` and `fonts.css` as shipped) is at most 44 KB (40 KB until 2026-12-23; owner decision that day, for the visual redesign VIS-01…07: «نرفع الحد لـ٤٤ كيلو»; the design needed about 3 KB and 4 bytes were left — what a phone downloads grows by about 1 KB gzip).
- **NFR-PERF-04** MUST: With 20,000 events, in Chromium with 4× CPU throttling, a grade updates the UI within 100 ms and `/history/` renders within 1 s.
- **NFR-PERF-06** MUST (owner 2026-12-12: «المصحف و التحفة في نقل الصفحات و في المدى عند الضغط على سابق أو تالي» — the site felt heavy): in Chromium with 4× CPU throttling at phone width, a page turn in «متن التحفة» and in «المصحف» is drawn within 150 ms. Text widths are measured once, in one layout, and again only when a font has come in (a turn in «متن التحفة» took ~850 ms, a forced layout per hemistich; now ~20 ms). A seek in a playing range is answered from the file kept in memory (AUD-49): the second Range request had read `cached.headers` of nothing, dropped the file and read the whole audio file from the cache again at every «سابق / تالي» and seek, keeping the worker busy while «المصحف» fetched its page fonts (TST-100).
- **NFR-PERF-05** MUST: Fonts are self-hosted WOFF2 with `font-display:swap`. Google Fonts are not used at runtime.

### 7.2 Accessibility (NFR-A11Y), WCAG 2.2 AA
- **NFR-A11Y-01** MUST: axe-core reports zero violations with impact serious or critical on every page, in both themes. Moderate and minor violations are reported but do not fail.
- **NFR-A11Y-02** MUST: Every interactive target is at least 24 × 24 CSS px with no overlap (WCAG 2.5.8). This is the tested minimum. SHOULD: targets are at least 44 × 44 where the layout allows. Named exceptions to the 44 px goal: day tabs, rub'-map cells, speed chips, and progress dots (which are not interactive).
- **NFR-A11Y-03** MUST: Contrast:
  - at least 4.5:1 for text, and 3:1 for large text and UI boundaries, in both themes;
  - grades are never shown by colour alone.
- **NFR-A11Y-04** MUST: Full keyboard operation:
  - `:focus-visible` outlines;
  - the ARIA tabs pattern;
  - `aria-pressed` and `aria-expanded`;
  - `role="status"` for toasts.
- **NFR-A11Y-05** MUST: `prefers-reduced-motion` is respected.
- **NFR-A11Y-06** MUST: Reflow. No horizontal scroll:
  - at 320, 360, 375, 390, 414, 430, 768 and 1280 px with default text;
  - at 375 px with text at 200 %;
  - at 320 CSS px equivalent with 400 % page zoom (WCAG 1.4.10).
  The design targets 375–430 px, with a maximum content width of about 720 px.
- **NFR-A11Y-07** MUST: Safe-area insets are respected by sticky bars and toasts.
- **NFR-A11Y-08** MUST: `overflow-x:hidden` and `overflow:hidden` are never set on `html` or `body`; they break `position:sticky`. Fix overflow at its source, or use `overflow-x:clip` on an inner wrapper. The lint in TST-12 enforces this.
- **NFR-A11Y-09** MUST: Sizes are in `rem`.

### 7.3 RTL and typography (NFR-TYP)
- **NFR-TYP-01** MUST: Fonts by role:
  - titles — the hub's title, the h1 of every page, the hub's section names, the cartouches of the range text and the plate's «تابِع» — Amiri 700 (`--f-title`, VIS-02, since 2026-12-23); other headings: the body face, bold (Reem Kufi was dropped from the build; independent review 2026-12-05);
  - UI text: IBM Plex Sans Arabic 400/500/600, at least 16 px;
  - abyat and the hadith: Amiri 400/700, both files cut to the letters the site shows (VIS-02);
  - Quran: Amiri Quran, which supports the Tanzil Uthmani encoding.
  All fonts are self-hosted and licensed under the OFL.
- **NFR-TYP-02** MUST: Quran text:
  - at least 1.375 rem with line-height at least 2.0;
  - verse numbers in «﴿٦﴾» style;
  - never `text-align:justify`.
- **NFR-TYP-03** MUST: A bayt shows two hemistichs, stacked on phones and side by side from 600 px. «قيد المراجعة» is shown where DATA-17 applies.
- **NFR-TYP-04** MUST: Only logical CSS properties are used. The only exception is the seek knob.
- **NFR-TYP-05** MUST: Arabic punctuation («،», «؛», «؟», «»), and no Latin text in the UI except the domain and email.
- **NFR-TYP-06** MUST: No text is rendered as an image. Quran and Tuhfa diacritics are never stripped.
- **NFR-TYP-07** MUST (v2.6.3): Quran text in «Amiri Quran» is set with a line height of at least 2.45 (the font's own: its harakat and pause marks reach 1.86 em above the baseline), wherever it is shown — the reading view, exams, the range text, flash cards, lists. Checked in Chromium (e2e) and on an Apple text engine (`render-check` workflow, Core Text).

### 7.4 Themes (NFR-THM)
- **NFR-THM-01** MUST: Light and dark themes are defined as CSS custom properties. The default follows the system. The `data-theme` attribute overrides it.
- **NFR-THM-02** MUST: Both themes define accent, surface, line, muted, and the ok/mid/bad colours with soft variants. `theme-color` is set for both: the page's background (`#f7f3ea` / `#0d1513`), on the hub the plate's green (`#0f3f37` / `#0a2621`, VIS-04). The manifest's `theme_color` is the plate's green `#0f3f37` too (was the old `#1f6b5c`; the reviewer's finding, 2026-12-23).
- **NFR-THM-03** MUST: No flash of the wrong theme: an inline script, allowed by a CSP hash, applies the theme before first paint.

### 7.5 Browser and device matrix (NFR-BRW)
| Tier | Platform | Versions | Level |
|---|---|---|---|
| A | iOS Safari and the iOS home-screen web app | iOS 17+. Tested on the current major (26.x) and the previous major. iOS 16.4 is best-effort. | Full, except a home-screen background-audio limitation if AUD-16 finds one |
| A | Chrome on Android | Latest 2 major versions, Android 10+ | Full |
| A | Samsung Internet | Latest | Full |
| B | Desktop Chrome/Edge, Safari 17+, Firefox | Latest 2 | Full; install where the browser supports it |
| C | WhatsApp, Instagram and Facebook in-app browsers | Current | Functional, with the GEN-06 hint |

- **NFR-BRW-01** MUST: Before any release that touches audio, the SW or storage, Tier A passes TST-50 on real devices.

### 7.6 Privacy and security (NFR-PRV)
- **NFR-PRV-01** MUST: No accounts, cookies, fingerprinting, third-party scripts or third-party fonts. The only exception is the Cloudflare Web Analytics beacon.
- **NFR-PRV-02** MUST: User data leaves the device only through an export or copy that the user starts.
- **NFR-PRV-03** MUST: Analytics:
  - Cloudflare Web Analytics only, without custom events;
  - skipped when DNT or GPC is set;
  - not loaded in the phase-2 apps unless the owner decides otherwise.
- **NFR-PRV-04** MUST: CSP is set with a `<meta http-equiv>` tag: `default-src 'self'; script-src 'self' 'sha256-<theme>' https://static.cloudflareinsights.com; connect-src 'self' https://cloudflareinsights.com; img-src 'self' data: blob:; media-src 'self' blob:; font-src 'self'; style-src 'self'; object-src 'none'; base-uri 'self'; form-action 'none'`.
  - Because inline style attributes are blocked, dynamic styles (bar widths, swatches) are set only through the CSSOM (`el.style.setProperty`), never as `style="…"` in markup.
- **NFR-PRV-05** MUST: User and imported text is always escaped before rendering. Imports are schema-validated.
- **NFR-PRV-06** MUST: `referrer` policy is `strict-origin-when-cross-origin`.

### 7.7 Visual design «ورق المصحف» (VIS) — v3.1, owner 2026-12-23
The owner asked for a review by a designer («عايز برضه ايجنت بخبرة جرافيكس ديزاين يراجع الجرافيكس بتاعة السايت و يتارجت حاجة اسلامية و مبهرة و بسيطة», 2026-12-23); the review, its mockups and its spec are `docs/design/2026-12-23-visual-review.md`, `docs/design/mockups/`, `docs/design/icons.svg`. His answers the same day: the direction «زي الصور بالظبط» (as the mockups, with the hub's green plate); titles in Amiri bold, both Amiri files cut to the letters used; the CSS budget «نرفع الحد لـ٤٤ كيلو»; the splash screen and the hub's status bar deep green «أيوه»; the line «رفيقك…» stays under the hadith until he says otherwise. One sentence: the whole app is set like the page of a mushaf — warm paper, the logo's green for what is acted on, gold leaf only for ornament, Amiri for titles, one eight-pointed star as the only motif. Quran words are never restyled: the Tanzil text keeps «Amiri Quran», the mushaf its page fonts (CLAUDE.md rule 4).
- **VIS-01** MUST (tokens): the theme tokens of the spec in both themes (`:root` and the two dark blocks of `app.css`): paper `--bg #f7f3ea` / `#0d1513`, `--surface #fffdf8` / `#15201d`, the logo's green `--accent #16594c` / `#6cbfa9`, and three new ones — `--leaf #b8924a` (gold leaf: ornament only, never text, never a meaning), `--line-strong #8f8670` / `#6f7d76` (the edge of buttons, fields and selects, ≥ 3:1, WCAG 1.4.11), `--band #0f3f37` / `#0a2621` (the hub's plate); `--pa` the paper under Quran text outside the mushaf. Every text pair stays ≥ 4.5:1 in both themes (NFR-A11Y-03). Dark «المصحف»: the frame's inner rule `--f2` is `#2f7468` (quieter at night); the words beside it (the page's sura and juz', a sura's header, the rub' marker) are in the accent, which reads in both themes. TST-110, `unit/contrast`.
- **VIS-02** MUST (titles): the hub's title (2.1 rem), the h1 of every page (1.9 rem), the hub's section names (1.25 rem, accent) and the cartouches are Amiri 700 (`--f-title`). Both Amiri files (400, 700) are cut by `tools/fonts/subset-amiri.py` from the files as distributed (sha256 recorded; kept outside Git in `local-fonts/`) to the characters the site's text uses (its strings and pages, the Tuhfa, the hadith, exam titles, the Tanzil text — Amiri is the Quran face's fallback) plus basic Latin, all OpenType features kept: 149 → 61 KB and 140 → 62 KB (the precache 1644 → 1490 KB; the hub's first visit stays within NFR-PERF-02). The subset draws the site's text exactly as the full files do (render check 2026-12-23: every UI string, the 144 Tuhfa lines and 47 verses drawn in both, pixel-identical in Chromium); a unit test reads the shipped files' cmap and fails when the text gains a letter the subset lacks. The hub preloads Plex 400 and both Amiri files, so its first draw does not shift. TST-110, `unit/fonts-subset`.
- **VIS-03** MUST (icons and motif): the cards of the hub, «تابِع», the player and the footer's «الإعدادات» draw the icons drawn for the app (`assets/icons/ui.svg`, from `docs/design/icons.svg`, precached) through `ui.icon()` — one icon per kind of action (read, listen, test, plan, review, random, history), the section naming the material; in a tile of 2.75 rem (green; gold in the Tuhfa's section); a chevron in `--line-strong`. The letter tiles («ص», «م», «ت», «؟», «٪», ✓, ☀, ↻, ▶) and their strings are gone; an icon is decoration (`aria-hidden`), the label says what it is. The eight-pointed star (`--star`, a CSS mask) appears only before a section's name (with a hairline that fades), in the plate's lattice, as the player's seek knob, beside a cartouche and before a question's number. Amended 2026-12-23 (owner, on the parts the tester found missing against the mockups: «اعملهم»): the way back at the top of every page is the drawn chevron of `ui.svg` (`i-chev`, turned to point back) and the hub's name «خيركم من تعلّمه» — no typed arrow — a target of at least 44 px; a gold tile of the Tuhfa's section is a tile like the others (2.75 rem, no edge: the grade buttons' style is `button.g`, so `.ic.g` no longer takes it). TST-110, `unit/icons`.
- **VIS-04** MUST (the hub's plate): the hub opens on a green plate from edge to edge (`#plate`, outside the page's column; a lattice of the star at 16 %, `assets/icons/girih.svg`): the logo (4 rem, ringed in gold leaf), the title, the hadith in gold with «رواه البخاري», the line «رفيقك…», and «جاهز للعمل دون إنترنت» in a place kept for it. «تابِع» (HUB-12) is one panel lifted over the plate, its rows read before the page is drawn, so nothing below it moves; without it the plate is shorter. The install box is one row («أضِف التطبيق…», «ثبّت التطبيق», «لاحقًا»); on an iPhone «ثبّت التطبيق» opens the steps. At ≥ 64 em the sections, not the cards, form two columns. The hub's `theme-color` is the plate's green and the manifest's `background_color` is `#0f3f37` (the Android splash is the green plate with the gold star). The rest of the page is hidden until the hub is drawn in one go (layout shift on opening 0.0004, was 0.027). Amended 2026-12-23 (owner, on the parts the tester found missing against the mockups: «اعملهم»): each row of «تابِع» has its second line, read with the rest before the page is drawn: «المصحف: الصفحة <p>» — the sura and verse the page begins with and its juz' as the mushaf's head names it («البقرة ٧٧ – الجزء ١»); «وِرد اليوم: ص <runs>» — today's pages as runs («ص ٥٠–٥٢، ١٠٠–١٠١», two runs then «…»), over a bar of today's items done and «أتممتَ <k> من <n>», counted as the plan's own ring counts them (PLN, `items`/`isDone`); «آخر ما استمعت إليه» — the range as its chip names it, with «– يتكرر» when it repeats. «الاستماع والتكرار» keeps that name with the entry (`range:prefs.recent[i].t`), so the hub does not load the materials; an entry from before has no second line until it is heard again. Amended 2026-12-23 (the reviewer's finding: the line named the range heard last, the tap opened the one chosen last): the line names what the tap opens — «الاستماع والتكرار» keeps the name of the range chosen now (`range:prefs.t`) each time it saves its choice, and the hub shows that (prefs from before: the last range heard, only when it is of the material chosen). TST-110.
- **VIS-05** MUST (the Quran on paper outside the mushaf): the range text («نص المدى») is set as a page of the mushaf — paper, a gold-leaf hairline and a green rule (dark: `#2f7468`), each sura's name in a cartouche (Amiri 700, star marks); the verse heard is tinted with gold leaf (30 %) and its words in the accent. The exam's Quran prompt sits on paper (`.prompt:has(.qf)`), the answer under a gold-leaf rule. Amended 2026-12-23 (owner, on the parts the tester found missing against the mockups: «اعملهم»): on the verse heard, its number takes the row's accent (it was the gold, 4.11:1 on the tint in light; now 5.8:1 light, 4.6:1 dark). TST-110. Amended 2026-12-23 by RNG-46: «نص المدى» is gone, so its paper and the tint of the verse heard go with it; the exam's prompt keeps its paper.
- **VIS-06** MUST (grades): the three grades are one row of equal buttons (≥ 3 rem high) in their colours, each with a sign and a word («✓ صحيح», «~ متردد», «✗ خطأ»; the sign is hidden from screen readers), filled when chosen — everywhere grades are given (exams, «اختبار أي مدى», the random quiz, the plan). Amended 2026-12-23 (the reviewer's finding): each sign is first given as a plain `content` value, then in the form that hides it from screen readers, which Safari before 17.4 drops — so older iPhones still show the signs. Amended 2026-12-23 (owner, on the parts the tester found missing against the mockups: «اعملهم»): the exam's head is its title over one short line — its card on the hub («البقرة ١–٤٣ – ص ٢–٧»; a rub' of it: the exam's title) — instead of the long line above the title; the score keeps its words and draws a bar of the three grades over the exam's questions; a question graded shows its grade as a badge under the question («صحيح» with the test icon on the soft green; «متردد», «خطأ» in their colours, as words) — in exams, «اختبار أي مدى» and the random quiz. TST-110.
- **VIS-07** MUST (the player): the play button is 4.25 rem, ringed in gold leaf, an icon (▶ / ⏸ drawn, not typed); the verse before and after it are round buttons with their icons and names (`aria-label`); «كرّر» and the speed are chips at the sides; the position and the repeat count are one line above the seek bar, whose knob is the star in gold leaf. What the controls do is unchanged. «اضغط زر التشغيل ليبدأ المدى» replaces the line with a typed triangle. On a short screen (≤ 32 em high: a phone on its side) the player is not sticky, so it never covers what it leads to. Amended 2026-12-23 (owner, on the parts the tester found missing against the mockups: «اعملهم»): the page is drawn as the mockup: the range in one line — its name as «آخر ما استمعت إليه» names it, over its count and length — with «غيّر المدى», which brings the range picker (now under the player) into view with its unit in focus; «نص المدى» above the player; the play button alone between the verse before and after it (no longer «كرّر» and the speed at its sides); under them, in the same card, «كرّر» (drawn icon) and the speed as chips, then «تابِع في المصحف» and «اختبرني» (the range's pages in «اختبار أي مدى», the address of `core/go.js` `go.test`; the Tuhfa: its exam). The line «اختر المدى وشغّله…» under the title is gone (the button says it). As the text is above it, the player is sticky at both edges: under the text while it is read, on top once passed. The first line of the player is balanced (`text-wrap: balance`; where that is not supported it keeps its two lines' height). Amended 2026-12-23 (the tester's and reviewer's findings): «كرّر» and the speed (and the speeds list when opened), and the «دورك» row of «الترديد», are inside the player's card, so they stay on screen with it while the text is read (the owner uses them while listening); «تابِع في المصحف» and «اختبرني» stay under it. Pinned at the foot of the screen the player keeps clear of the iPhone's home bar (`env(safe-area-inset-bottom)`, the strip under it covered), is rounded whole, lifts the toasts over itself and keeps a focused control from hiding under it (`scroll-padding-block-end`). «اختبرني» is not shown for a range that wraps (RNG-16): no one span of pages stands for it. A control whose action draws «نص المدى» again above it (the units, «من», «إلى», the sura, «المدى السابق / التالي», the material, the fine-tune) stays under the finger without the browser's scroll anchoring (Safari has none; NFR-FEEL-03). TST-110. Amended 2026-12-23 by RNG-46 (owner 2026-12-23: «نص المدى ممكن نشيله عشان كده كده في تابع في المصحف و شاشة العرض. كمان الترديد ممكن يتحط في المشغل ايكون واحدة زي السرعة مثلا»): no «نص المدى» above the player (the range line, then the player); the row of chips is «كرّر», the speed and «الترديد», and their lists lie over the player instead of opening below it (it no longer grows); a control of the range picker still stays under the finger.
Not done yet (the spec's remaining text triangles): «▶ استمع» in the exams' answers, «▶ اسمع» of `core/go.js`, «▶ تلاوة» of «المصحف», the controls of «وضع العرض» and of `/admin/` still use typed ▶ ⏸ → ←.

---

## 8. Content sourcing and licensing

- **LIC-01** MUST: The Quran text is Tanzil Uthmani 1.1 with full tashkeel, imported by script and never typed (D-1). Tanzil's terms:
  - verbatim copies only;
  - attribution with a link to tanzil.net;
  - the notice is kept in every copy (DATA-12).
  The notice is also shown on «عن الموقع».
- **LIC-02** MUST: The Quran text is never modified. Word ranges are rendered from the unmodified verse. The baseline showed unvocalized, hand-typed text; v1 replaces it.
- **LIC-03** MAY: The King Fahd Complex (KFGQPC) Hafs text and its font may be used instead, but only after its license terms are confirmed in writing and recorded in `source.json`.
- **LIC-04** MUST: Page and rub' boundaries come from Tanzil metadata (Madinah Mushaf, 604 pages, D-3), and the `page` fields of questions are validated against them.
- **LIC-05** MUST: Every baseline question is ported through DATA-25 (alignment table with 0 unexplained mismatches) and DATA-26 (porting log).
- **LIC-10** MUST: Tuhfa text comes from `tuhfa-tashkeel.json`, byte for byte.
- **LIC-11** MUST: Release gate with a fallback.
  - The gate: a qualified person checks abyat **26** («…وَرَمْزُهَا فَعِ»), **28** («وَاللَّامَ الُاولَى… الُاخْرَى…») and **57** («…الْأَرْبَعْ عَشَرْ… قَطَعْكَ…», as the owner-checked text has it) against a named printed edition, and records edition, page, verifier and date in `review` and in `source.verifiedAgainst`.
  - The fallback: if verification is still pending at launch and the owner agrees (OWNER-2), v1 ships with those abyat marked «قيد المراجعة» (DATA-17), and «عن الموقع» states the status.
  - SHOULD: spot-check the remaining abyat against the same edition.
- **LIC-20** MUST: Release gate with a fallback.
  - The gate: written permission from الشيخ أحمد مهدي (or the rights holder). It must cover the website and, as a separate scope, the store apps. It is recorded in `data/audio/permission.json` as `{status, date, scope, ref}`; the document itself is kept outside the repository.
  - The fallback: if permission is pending and the owner agrees (OWNER-1), v1 ships with `audio.enabled=false` (AUD-40, AUD-41).
  - `release-check.mjs` passes only if `status=="granted"` **or** `audio.enabled==false`.
- **LIC-21** MUST: The credit text is defined once, as `credit.audio` = «بصوت الشيخ أحمد مهدي» in `strings.ar.js` («تلاوة» is reserved for the Quran). It appears on `/listen/`, on the Tuhfa exam, on «عن الموقع» and in Media Session.
- **LIC-22** MUST: The audio cutting and fading steps can be reproduced from the scripts in `tools/audio/`.
- **LIC-23** MUST (v2.2): The recitation of الشيخ محمد صديق المنشاوي (collection `minshawi`) is **not committed and not published**. Its timings and manifest are data in the repository; its part files stay outside Git (`*.mp4` is git-ignored) and are used only in local builds (`--audio on --audio-dir local-audio`). `permission.json` records it as `pending`; whether and where it may be published is OWNER-9. The release check fails while audio is enabled and this collection has no recorded grant (AUD-33), and a `--strict` build leaves it out (AUD-36). *(v2.5, owner decision of 2026-11-29: the recitation is **published with the site**. `permission.json` records `status: "owner-decision"` — not a grant: no document from a rights holder exists, and who holds the rights to this edition stays an open question the owner has taken on. The build and the release check accept this status for this collection and say so; the files still never enter Git (AUD-42). The Tuhfa recording is unaffected: LIC-20 stands.)*
- **LIC-24** MUST (v2.5): «التفسير الميسر» (مجمع الملك فهد لطباعة المصحف الشريف) is shown only verbatim, with the credit «التفسير الميسر · مجمع الملك فهد لطباعة المصحف الشريف» wherever it appears. It is not ours and is never edited by hand; Quran words it quotes inside ﴿ ﴾ come from the source edition, not from Tanzil (owner decision of 2026-11-29, an exception to DATA-14's «only Tanzil» for text inside the tafsir). Text written from it (the outlines, CNT-03) never copies its wording: `tools/write-outlines.mjs` fails on four words in a row of its text of the item's verses (added 2026-12-23 at the lead's request, after the content checker found four such items in the pilot).
- **LIC-25** MUST (v2.9; owner decision 2026-12-06, OWNER-10: «عايزه في الموقع الرسمي كمان»): the page fonts of «المصحف» are the work of مجمع الملك فهد لطباعة المصحف الشريف (KFGQPC). The Complex's font licence ("Electronic End-User License Agreement", © 2009 KFGQPC; copy at openhub.net/licenses/KFGQPC, read 2026-12-06) grants use, copying and distribution free of cost and forbids selling, modifying, altering, translating, reverse-engineering or decompiling the font software, and grants no intellectual-property rights in it. The site therefore serves the files unchanged, as fetched from the pinned commit (the web-font files Quran.com's data is distributed with; `tools/mushaf/qpc2.json` holds each sha256), never edits or subsets them, sells nothing, and names the Complex in «عن التطبيق». The licence text read does not name the page fonts one by one; if the Complex states other terms for them, they take precedence and the owner decides again.
- **LIC-26** (owner decision 2026-12-12: «هستنى حل أحسن»): no colour tajweed mushaf for now. The King Fahd Complex publishes none (its font list, its computer-publishing mushaf and its app checked 2026-12-12); Quran.com's «V4 Tajweed» fonts use the same glyph codes but are a volunteer's modification of the Complex's fonts (whose licence forbids modifying), their licence is «not yet confirmed» on QUL and their colours are not yet proofread; a separate tajweed view on the Tanzil text (cpfair/quran-tajweed, CC BY 4.0, unreviewed) was offered and declined. Revisit when the Complex or a body with a clear licence publishes a proofread one.
- **LIC-27** (owner decision 2026-12-20, answering PR #16: «احنا مش هنعملها تجاري و كل هيبقى متاح لكل الناس»): the app is not commercial and everything in it is available to everyone free, so recognition models and training or test recordings under non-commercial licences (CC BY-NC and the like) may be measured and used; each keeps its licence and credit (LIC-01), and a licence that forbids publishing or redistribution still rules it out. Should the app ever become commercial, every model or recording taken under this rule must be looked at again. Recordings for measuring and training come from what is freely available online under such a licence (owner: «يشوف اصوات متاحة اونلاين للتدريب»), never recordings of the group's members without their permission; none goes into Git (rule 5).
- **LIC-28** (owner decision 2026-12-20, after he was told that everyayah.com and the like let the recitations be used freely and not commercially, the rights staying with their holders, as for al-Minshawi): the Husary murattal (AUD-51) is on the owner's trial address only; permission.json records it as pending, so a release build leaves it out (AUD-33) until the owner decides as he did for al-Minshawi (LIC-23).
- **LIC-30** MUST: The OFL license texts ship in `/assets/fonts/LICENSES/`. The hub hadith is attributed «رواه البخاري».
- **LIC-31** MUST: Licensing follows D-5:
  - `LICENSE` (MIT) covers code;
  - `data/quran/` is under Tanzil's terms;
  - `audio/` is all rights reserved to the reciter;
  - other content is © the project, all rights reserved.
- **LIC-32** MUST (v3.1; CNT-04): «عن التطبيق» names, under «ملخّصات «قبل أن تبدأ» ومقاصد السور», that the outlines are ours and not reviewed, written for the other suras from «التفسير الميسر», and that each sura's aim is quoted from البقاعي، «مصاعد النظر للإشراف على مقاصد السور» with a link to its Shamela card (`https://shamela.ws/book/1404`); the fallback book is named there too once an aim is taken from it. Each aim names its book beside it (QZ-19).

---

## 9. Repository structure and deployment

### 9.1 Build step
A **minimal Node build** (Node ≥ 20, no bundler or transpiler) is used. The source in `site/` runs as-is, e.g. with `npx http-server site`; in dev mode the SW does not precache. The build is justified because four jobs cannot be done reliably by hand:
1. generating `sw.js` with the inlined hash list (OFF-02a);
2. data validation, alignment checks and content lint;
3. the audio check;
4. budget checks.
Nothing in the output is minified or rewritten, apart from `sw.js` and the generated files.

### 9.2 Layout
```
<repo>
├─ site/   index.html  plan/ exam/ random/ history/ listen/ settings/ about/ privacy/  404.html
│          sw.template.js  manifest.webmanifest  config.json  robots.txt
│          assets/css/  assets/js/{core,types,pages}/  assets/fonts/(+LICENSES)  assets/icons/
│          data/{quran,tuhfa,exams,plan,audio}/  data/round-types.json
│          audio/tuhfa/{bayt,chapter}/ full.mp3        # git-ignored until LIC-20 (AUD-41)
├─ schemas/
├─ tools/  build.mjs validate-data.mjs content-lint.mjs check-audio.mjs import-tanzil.mjs release-check.mjs
│          port/{align.mjs, align-overrides.json, porting-log.md}   audio/
├─ tests/  e2e/  unit/  fixtures/
├─ .github/workflows/ ci.yml  deploy.yml
├─ LICENSE (MIT)  README.md (adding an exam; releasing)
```

### 9.3 Deployment (DEP)
- **DEP-01** MUST: The repository is public and owned by the GitHub owner `khayrukum`. The account type (organization or personal) is OWNER-5; the default is an organization. Pages is deployed from GitHub Actions (`upload-pages-artifact` then `deploy-pages`). The deploy runs only if build, validation, the audio check (or audio disabled), unit tests and Playwright all pass.
- **DEP-02** MUST: The custom domain `khayrukum.app` is configured and verified for the owner (TXT `_github-pages-challenge-<owner>`), and «Enforce HTTPS» is on.
- **DEP-03** MUST: Cloudflare DNS records, all **DNS only**:
  - apex A: 185.199.108.153, 185.199.109.153, 185.199.110.153, 185.199.111.153;
  - apex AAAA: 2606:50c0:8000::153, 2606:50c0:8001::153, 2606:50c0:8002::153, 2606:50c0:8003::153;
  - `www` CNAME `<owner>.github.io`;
  - if any CAA record exists, add `0 issue "letsencrypt.org"`.
- **DEP-04** MUST: The apex is canonical, and `www` redirects to it.
- **DEP-05** MUST: `.app` is HSTS-preloaded, so browsers always use https, and `http://` links are upgraded automatically. HTTPS must be working, with the certificate shown as issued in Pages, before any link is shared.
- **DEP-06** MUST: Email for `info@khayrukum.app` uses Cloudflare Email Routing (MX and SPF), forwarding to the inbox chosen in OWNER-6, plus a DMARC record with `p=none`.
- **DEP-07** MUST: Cloudflare Web Analytics is set up as a manual site. Its token is in `config.json`.
- **DEP-08** MUST: GitHub Pages limits apply:
  - `max-age=600` cannot be changed (handled by OFF-02a);
  - no custom headers;
  - at most 1 GB per site;
  - about 100 GB/month soft bandwidth, roughly 3,000 full audio downloads. Beyond that, move the audio to a CDN (LATER).
- **DEP-10** MUST (v2.5): Hosting moves to Cloudflare Pages when the audio is added (owner decision): the project is connected to the GitHub repository, build command `npm run build:site`, output `dist`; the recitation files are served from Cloudflare storage whose folder URL is recorded in `hosting.json` (AUD-42). Until the owner has set this up, the trial site on GitHub Pages stays without audio.
- **DEP-11** MUST (v2.6.2, owner decision 2026-11-30: «مش هنشر الموقع حاليا بس عايز اجرب كل حاجة»): A **trial** deployment is started by a push to the branch `trial` (`git push origin v1:trial`; `.github/workflows/trial-cloudflare.yml`) and goes to the Cloudflare Pages preview address `trial.khayrukum.pages.dev` only, served with `X-Robots-Tag: noindex`. It is not a release: no release gate, no `--strict`; it includes every recitation whose files are in the R2 bucket, also one without a recorded grant (the Tuhfa: `tuhfa/…` or `tuhfa-audio.zip` in the bucket). Production (`v*` tags) is unchanged: `--strict` still leaves out a collection without a grant (AUD-33, LIC-20), and no audio file is in Git.
- **DEP-09** MUST: Release process:
  1. tag the release;
  2. `release-check.mjs` passes;
  3. TST-50 is signed off in the release PR.

---

## 10. Test plan outline

CI runs Playwright on Chromium (Pixel 7 profile), WebKit (iPhone 14 profile; real iOS is covered by TST-50) and Firefox desktop.

| ID | Test | Method | Covers |
|---|---|---|---|
| TST-10 | Schemas, qid rules, ref resolution, word bounds, `outOfRange`, `page` fields vs `meta.pages`, contiguous chapter boundaries, chain expansion (including reversed), question counts | node | DATA-01, 11, 15–24, LIC-04 |
| TST-11 | Every verse byte-equal to the Tanzil download made with the recorded `options`; `notice` present in every Quran file | node | DATA-10…14, LIC-01/02 |
| TST-12 | Content and code lint: colloquial word list («إنت», «اللي», «ده», «إيه», «كمّل», «يقرا», «جت», «التانية», …); untokenized quotes (DATA-02); `<title>`/`<h1>` equal to strings; no `overflow-x:hidden` on html/body; no physical margins; no origin in JS outside `strings.ar.js`; no storage access outside `store.js`; no `<input type=range>`; no `style="` in JS template strings; no dynamic `import()` | node | GEN-01/02, DATA-02/52, ARCH-01/07, NFR-A11Y-08, NFR-TYP-04, NFR-PRV-04, AUD-12 |
| TST-13 | axe-core on every page × both themes × 375 px | Playwright | NFR-A11Y-01, 03, 04 |
| TST-14 | `scrollWidth ≤ clientWidth` at every NFR-A11Y-06 width and zoom; sticky bars visible after scrolling; target-size check ≥ 24 px. Visual review is manual, at release. | Playwright | GEN-09, NFR-A11Y-02/06, EX-03, LIS-02 |
| TST-15 | Unit tests: word indexing (2:2, 2:21, t:25); item rendering (gapped, note, label, showRef); chain shorthand expansion; history aggregates; plan arithmetic (x, y, day done, Saturday banner); random pool; merge rules including mistake tombstones; DATA-41 cases (re-grade in the same session updates; clear in the same session tombstones; clear of an earlier-session grade leaves history unchanged; re-grade in a new session appends; reset starts a new session) | node:test | DATA-01, 41, 44, HIS-03…06, PL-03/08/15, RND-05/06 |
| TST-16 | Alignment: `align.mjs` on the baseline gives 0 mismatches; every override has a reason; porting log present | node | DATA-25/26, LIC-05 |
| TST-20 | End-to-end flows for hub, exam, random, history, plan and settings, including copy feedback texts and empty states | Playwright | HUB-*, EX-*, RND-*, HIS-*, PL-*, SET-01/04 |
| TST-21 | Audio engine with fake media: `play()` called synchronously; one `<audio>` element; selection gap ≤ 300 ms (`ended` to `playing`); loop; rate and pitch persist; early-end recovery; seek drag does not scroll | Playwright | AUD-02…13, LIS-05…09 |
| TST-22 | Offline Range requests: `bytes=0-1`, `bytes=1000-`, `bytes=-500`, out-of-range → exact bytes and headers, 416; no 206 responses in the cache | Playwright | OFF-07/08 |
| TST-23 | Offline: first visit → precache → offline → every URL, grading, cached bayt plays; uncached bayt shows its message only when offline | Playwright | OFF-03/04/24 |
| TST-24 | Update: build A, then build B; toast; «حدّث الآن»; **two tabs**: the second tab reloads once and works; a tab playing audio defers the reload; audio cache survives; stale audio entries are removed | Playwright | OFF-10/11 |
| TST-24b | Integrity: serve build B with `Cache-Control: max-age=600` behind a proxy that returns one stale file from build A. B's install fails, A keeps control offline and online, and the next check after the proxy is fixed installs B | Playwright + proxy | OFF-02a |
| TST-25 | Download all: progress, «أوقف», navigate away (download stops), return («أكمل التحميل» skips cached files), short-quota path, delete | Playwright | OFF-20…22, SET-02, LIS-11 |
| TST-60 | Feel: with 4× CPU throttling, a tap on a grade / choice / reveal / next updates the DOM within 100 ms on every round type; no layout shift (CLS 0) between question and answer; «التالي» keeps the question in view | Playwright | NFR-FEEL-02, NFR-FEEL-03 |
| TST-26 | Byte budgets (precache, per-page JS/CSS/transfer up to `load`) as gates. Installability: the manifest parses, icons load, the SW controls the page, Chromium fires `beforeinstallprompt`. Lighthouse on `/` and `/exam/` is advisory. | build + Playwright + LHCI | OFF-01/05, NFR-PERF-01…03 |
| TST-27 | Privacy: network log shows only same-origin and analytics requests; analytics absent with GPC/DNT; **0 CSP violations** | Playwright | NFR-PRV-01…04 |
| TST-28 | Storage namespace; storage blocked → warning and the app still usable; 20k-event performance with 4× throttling | Playwright | DATA-50, GEN-05, NFR-PERF-04, DATA-43 |
| TST-30 | Data-only extension: a `baqarah-3` fixture appears on the hub, in the random exam (rub' 5–6) and in history, with no code changes | Playwright | DATA-20, ARCH-02, RND-01…03 |
| TST-31 | Canonical URLs and rewrites; unknown and `soon` exams; `#q=` | Playwright | IA-01…06 |
| TST-32 | Unified history (4 events from 4 tools); per-type merge; retired qid shows «سؤال قديم»; HUB-02 ignores retired qids | Playwright | HIS-01/06/10, HUB-02 |
| TST-35 | `check-audio.mjs` passes on the shipped files and fails on synthetic bad files (3 s silence, wrong duration, wrong offset) | node + ffmpeg | AUD-30, LIC-22 |
| TST-36 | Build with `audio.enabled=false`: no `.mp3` in the artifact, no audio controls, no 404s | build + Playwright | AUD-40/41, LIS-12 |
| TST-70 | Range logic on the shipped timings: covered pages / rub's / verses, «من … إلى» linking, cut points inside the pause, clips inside one file and across files, fine-tune, time line and loop wrap, verse and phrase at a time, cue → Uthmani word mapping, sura files byte-equal to Tanzil | node:test (`tests/unit/range.test.mjs`) | RNG-03…09, STG-11/12, AUD-34, DATA-12 |
| TST-71 | «مشغّل المدى» and «وضع العرض» end to end on a copy of the site with synthetic tones (no recitation file needed): units, linking, persistence, clip start/end, crossing files, loop and stop, precise end, fine-tune, resume; the view opens, shows the site's text for the verse / bayt being heard, follows time and phrase, pages a long verse, fades controls, closes with Escape / back / leaving full screen and returns to the same place; axe; audio-off state | Playwright (`tests/e2e/range.test.mjs`, TST-36) | RNG-*, STG-*, AUD-35, LIS-13 |
| TST-72 | v2.3: by sura, closed loop (order of the files played), last ranges, «المدى التالي», restore after reload (e2e on the synthetic site); whole suras, runs, selections, the supplication clip and Al-Baqarah over six part files on the shipped timings (unit). | RNG-15…19, AUD-37 |
| TST-73 | v2.4: a long verse scrolls and follows the phrase, pause marks stay with their word (STG-27/29); tap hides at once, swipe, «تسميع» blur and its persistence, the player comes into view (STG-25/26/28, RNG-20) — e2e on the synthetic site | `tests/e2e/range.test.mjs` |
| TST-74 | v2.5: a stale position after a file change does not skip the next clip, quick «التالي / السابق» (AUD-38, RNG-21); tafsir toggle, layout, persistence, not precached; the «resume» link (STG-30/31, RNG-22, TAF-01/02) — e2e on the synthetic site; tafsir files match the importer (`import-tafsir.mjs --check`) | `tests/e2e/range.test.mjs`, validate |
| TST-75 | v2.6: one listening page: the poem by chapter and by bayt on synthetic tones, own choice per material, recent ranges of the material chosen (RNG-43; the material from the hub, RNG-44), the text of the bayt heard in «وضع العرض» (2026-12-23, RNG-46: «نص المدى» removed), `/listen/` and `?m=` land on the material, a material without audio is disabled, pre-material preferences migrate; TST-21 (speed, early `ended`, slider) runs on `/range/` | Playwright (`tests/e2e/range.test.mjs`) | MAT-01…06, AUD-07/09/12 |
| TST-76 | v2.7: «سمّع الإجابة» with Chromium's fake microphone and a stand-in worker: recording, the marks (a word left out is «لم تُقرأ»), the grade set and changeable, all kept after a reload; no microphone without a model; the comparison's unit tests (mushaf spelling, a skipped word, joined words, a real transcript) | Playwright (`tests/e2e/recite.test.mjs`), node (`tests/unit/recite-check.test.mjs`) | REC-01…05 |
| TST-80 | v2.8: «خطة الحفظ» logic (`tests/unit/hifz.test.mjs`): the page table, the migration of the old plan, the first-review spread, new → near → far with the weights, the repair, the gate, the next page after Juz' Amma, the session, the page grade. |
| TST-81 | v2.8: e2e — set-up, a page graded, a mistake, a new page, the hub line (`e2e.test.mjs`); kept after a reload and a browser restart (`persistence.test.mjs`); the opening words are Tanzil text; a whole page recited by voice with the stand-in worker (`recite.test.mjs`). `asr-bench --pages` measures the page grade on whole recited pages (as recited, over a phone, a word cut, a verse left out). |
| TST-82 | v2.9: `matn.test.mjs` — every bayt once and in order on six pages, no chapter title at the foot of a page, the type size rule; e2e — the poem text as in the file, equal hemistich widths, the explanation, page turning, the chapter select, the page kept, `?b=`, two pages on a wide view (`e2e.test.mjs`); a11y, offline and title lists include `/matn/`. |
| TST-83 | v2.9: `mushaf.test.mjs` — 604 pages of at most 15 lines, each starting where `meta.json` says, every verse in order, 114 headings, the places of the juz' and rub', a pinned font for every page; e2e with a stand-in font (`e2e.test.mjs`): page 121 starts at 5:78, 15 lines none cut, sura / juz' / page, a verse marked, the margin note, the page kept, two faces on a wide view; the trial deploy opens page 121 in WebKit and checks its font is loaded (`tests/smoke/live.mjs`). |
| TST-84 | v2.9: no «·» in any shipped file (`content-lint.mjs`); «ملء الشاشة» covers the viewport and hides everything but the pages and their buttons, on both book pages (`e2e.test.mjs`). |
| TST-85 | v2.9: `/admin/` (`e2e.test.mjs`) — not linked from the hub, nothing shown before the password, a wrong password refused, the verses to check first, the shift, verdicts kept after a reload, the copied text, the other verse starts on demand; `review-list.mjs --check` in `npm run validate`. |
| TST-86 | v2.9: MSH-13 (`range.test.mjs`) — the link's address follows the verse heard, the mushaf marks it, nothing sounds before the tap, one tap goes on from that verse, the tint follows, pause works |
| TST-87 | v2.9: REC-08 — `live.test.mjs` (the open comparison; cuts at pauses, least and greatest length of a piece, waiting pieces joined, silence dropped, the second opinion per piece, a failing model); `recite.test.mjs` (marks during the recitation, the samples sent while recording, the card does not jump); `tools/asr/node-check.mjs --live` in the `asr-bench` workflow |
| TST-88 | v2.9: EX-40 — `exam-rubs.test.mjs` (unit: the rub's of every exam cover its range, every question falls in exactly one; e2e: the links on the home page, the counts, grades shared with the whole exam, an unknown rub') |
| TST-89 | v2.9: QZ-01…10 — `span.test.mjs` (units of the four kinds tile the Quran), `next-prompts.test.mjs` (every prompt occurs once and is the least; none crosses a sura start), `quiz.test.mjs` (the picker, the rounds, grades kept on the verse, history, a span across suras), `quiz-written.test.mjs` (QZ-11: the written rounds and outlines of a span, grades shared with the exam both ways, none lost or twice), `quiz-drills.test.mjs` (QZ-12: the four drills, a miss comes back, one history event per card, a span across suras), `quiz-voice.test.mjs` (QZ-13: the voice check and the reciter's answer on generated and written questions) |
| TST-90 | v2.9: EX-41 — `write-outlines.mjs --check` and `import-mutashabihat.mjs --check` in `npm run validate`; `exam-rubs.test.mjs` (every question of exams 5–10 in exactly one rub'); `quiz-written.test.mjs` (the twenty rub's of al-Baqarah add up to all the written questions) |
| TST-91 | v2.9: REC-09, REC-10 — `recite.test.mjs` (the recitation ends by itself at the last word's mark and not before; a tap while the microphone opens gives it up; a request that does not answer is made again, and a late microphone is closed) |
| TST-92 | v2.9: REC-11 — `recite.test.mjs` (a result folds on a tap in another card without moving what was tapped, opens by its line, stays open on taps in its own card and after a reload) |
| TST-93 | v2.9: REC-12 — `recite.test.mjs` (with marks for a long answer the «انتهيت» button stays inside the viewport while reciting) |
| TST-94 | v2.9: MSH-14 — `range.test.mjs` (the word marked follows the word times, none before the first word, exactly one at a time; a verse without word times keeps the tint only; the item of two words in 2:181) |
| TST-95 | v2.9: MSH-15 — `range.test.mjs` (the sheet shows the verse's imported tafsir and its source, the verse stays visible above it, another verse replaces it, «×» and a second tap close it, a failed fetch says so) |
| TST-96 | v2.9: FRE-01…07 — `free.test.mjs` (the index; places found, slips to a look-alike far away marked wrong without turning the page, look-alikes wait, ordinary spelling; marks; repeats and moves; grades), `free.e2e` in `range.test.mjs` (words hidden, the page turned to the place, marks appear, the result sheet, the grades kept in `quiz:g`, the history and the plan) |
| TST-97 | v2.9: REC-14 — `asr-clips.test.mjs` (a verse, a range, some words, a bayt and a hemistich give the words as the site counts them; a mistake's word counted inside its reference; every problem of a `clips.json` named at once: unknown verse, a mistake with no word or a word out of range, a word on a correct clip, a file listed twice, missing, or not named from its reader, a reader by name, a typed text); `bench.py --selftest` in both workflow jobs (a word cut out and put in at the right samples; which clips are cut, never the first or last word, a donor of the same reader only, a recorded mistake kept as it is; `fa.py`'s word statistics on a made-up path) |
| TST-98 | v2.9: REC-15 — `asr-fa-score.test.mjs` (a word squeezed, fitting badly or with one letter that does not is marked; the page's second opinion at `KNOWN_TH` as a base; clean and caught counted as in `score.mjs`, a clip not aligned never left out; thresholds chosen on every other text, or reader, and measured on the rest; recorded and derived clips shown apart) |
| TST-99 | v2.9: QZ-15…17 — `quiz-plan.test.mjs` (today's pages of a plan as spans, the plan unchanged; the spans left lately with their places, restored; the review asks «أكمل بعد الآية» and «ما رقمها؟» of a verse of another sura, its grade reaches `quiz:g`, the home page's count matches) |
| TST-100 | v2.9: NFR-PERF-06 — the audio build test (`e2e.test.mjs`, runs when `dist-audio/` is built) checks that a second Range request is answered from memory, not from a second read of the cache; page-turn timings measured by hand under 4× throttling (matn ~850 → ~20 ms; mushaf ~90 ms with the real page fonts). |
| TST-101 | v2.9: NFR-FEEL §7.0 on «متن التحفة», «المصحف», «المدى» (owner 2026-12-12: «اختبر كل خطوة في الصفحة و كل نقلة») — `feel.test.mjs` uses every control in turn at phone width with 4× throttling: input to paint ≤ 200 ms, layout shift ≤ 0.01 (except full screen on/off and sections opening below the finger; where the page corrects a change above by scrolling, what was pressed must stay within 2 px), no error, the place kept across reload and offline. It found and the change fixed: the footer drawn under an empty page then pushed down on opening (0.1–0.2), «المصحف» page buttons dropping while the page loads (0.18), the tafsir sheet growing upwards when its text came (0.08), «آخر ما استمعت إليه» opening above the player on ▶ (0.10), the fine-tune button pushed 126 px down by the text above it (Safari has no scroll anchoring), and a page number in the link (`?p=` / `?b=`) winning over the place reached on reload. Since 2026-12-23 (RNG-46): «المدى» walks the speed list and «الترديد» (menu, a mode, off) with no shift instead of «نص المدى». |
| TST-102 | v2.9: RNG-40 — `tests/unit/echo.test.mjs` (stops at the reciter's pauses and verse ends, from measured silences or not; the time given; the turn by loudness: the room, speech, a breath, a cough; 2:2 on the real recitation) and `range.test.mjs` «الترديد» (held, on by itself after the stretch's time, «أكمل», kept, «بلا توقف», by voice with a microphone that speaks then falls silent). |
| TST-103 | v2.9: REC-17 — `asr-combine.test.mjs` (a clip without the second opinion counts, judged by the comparison alone; one it lets off counts as clean; whole clips as before; a row lacking a text form is left out of that form only) |
| TST-104 | v2.9: RNG-41 — `tests/e2e/range.test.mjs` «RNG-41»: a fake microphone whose track ends during the reader's turn and a fake iPhone audio session that pauses the recitation 0.6 s after leaving play-and-record: told once, never asked again, turns timed, the recitation goes on; «بلا توقف» with the microphone open goes on playing. |
| TST-105 | v2.9: AUD-51 — `tests/e2e/reciter.test.mjs`: in the media fixture with a second reciter, Settings shows «قارئ المصحف» with both reciters, the choice is shown at once, kept across a reload and used by `quranCollection()` («المصحف», the answers by voice); the range player has one chip per reciter with its name and plays the chosen reciter's files; a reciter chosen in Settings is the one the range page opens on and a recent range plays, «تابِع في المصحف» carries `r=`, and a Quran chip sets the choice; with the teaching edition too (AUD-52), each edition is named in both places and plays its own files. |
| TST-107 | REC-20 — `tests/unit/diag.test.mjs` (the ring keeps the last 80 lines, oldest first; nothing is written at the call, one write after; a failing read or write, an odd value and no browser never throw and logging goes on; `diag:log` left out of the backup; the module stays under 1.15 KB as built — 1 KB until the DATA-54 guard, 2026-12-23); `tests/e2e/diag.test.mjs` at 390 px (a recitation with Chromium's fake microphone whose track the test mutes and ends → `/admin/` «سجل الجهاز» shows the page line, the request and its answer, `track mute` before `track ended`, the samples at stop; not in `makeBackup()`; «انسخ السجل» copies exactly what is shown; «امسح السجل» empties it for good; an empty log says so). Since 2026-12-23 `tests/unit/diag.test.mjs` also checks DATA-54 inside a write: a page left during the read, or while the write waited, writes nothing, and its lines are written when the page comes back; the module's limit is 1200 B (was 1150). |
| TST-108 | AUD-53, RNG-45 — `tests/unit/hold.test.mjs` (the silent WAV: header, length, all silence); `tests/e2e/lock.test.mjs` at 390 px on synthetic tones (during a turn exactly one extra looping `<audio>` from a blob and `playbackState` `playing`, gone after, the recitation on from where it stopped; the Media Session's pause during a turn ends it and stays paused, play goes on; «بلا توقف» never makes a second element; hidden, a turn by voice ends after the stretch's time and a half and the next turn too, a track ended while hidden gives no notice and the microphone is opened again in view; `/admin/` «تجربة الشاشة المقفلة»: `silent1` plays the silence in the same element and returns to the file, `timer` adds nothing, each in «سجل الجهاز»; a turn ended by a seek is logged `release <ms> seek`; the log is written at once when the page is hidden; a failed «انسخ السجل» says so; under a simulated iPhone rule (`play()` refused to an element never started in a tap) `silent2` sounds in the first and a timer-started second turn, a system pause of it is logged, the lock screen's +5 s ends the turn and the recitation goes on; with `timer` the lock screen says `paused` during a turn; since 2026-12-23 a system pause of the silence, with `silent2` and with `silent1`, ends the turn, nothing plays when the turn's time is up, the recitation is back at its place and ▶ goes on); `tests/e2e/lock-tester.test.mjs` (the tester's: no silent element left however a turn ends, the lock screen's pause with each way, nothing resumes by itself after a pause and a microphone ended while hidden, a hidden turn by voice as long as «× ١٫٥», no database opened by the log after `pagehide`). TST-102 and TST-104 (`range.test.mjs`) still pass. |
| TST-111 | 2026-12-23: RNG-46 — `tests/e2e/range.test.mjs` «RNG-46» (no «نص المدى» and no echo panel; the chip in the row with «كرّر» and the speed, its icon, its name and `aria-label` for each of the five modes, its width; the list inside the player above the chip, nothing moved and the player's height kept, no layout shift; one list at a time, closed by a choice or a tap elsewhere — on «كرّر», the title, the footer, the margin —, by Tab out of it and by Escape with the focus nowhere; options ≥ 44 px, at 320 px too; at 150 % text on 390 px the row one line, at 200 % both lists on the screen scrolling inside themselves; Enter opens on the mode chosen, Escape and a choice by key give the focus back; kept across a reload; «حتى أُنهي بصوتي» from the chip gives the turn by voice); the RNG-40/41 and lock tests choose the mode through the chip; MAT tests: the Tuhfa's text in «وضع العرض», an old `text` dropped on the next save; `tests/unit/logic.test.mjs` (a backup with `range:prefs.text` still imports); `tests/unit/icons.test.mjs` (`i-echo` is the designer's file's). |
| TST-112 | 2026-12-23: DATA-64, CNT-03, CNT-04, QZ-19, OFF-32, LIC-32 — `tests/unit/outlines.test.mjs` (a fixture for every failure of the checker: sections off a rub' start, gap, overlap, out of order, a rub' start inside a section, the sura not covered; items not tiling; title, text and aim length; empty, repeated, bracket, `src`, `reviewed`, `basis`; references outside the item or not resolving; the aim's book, page, length, bracket, reference, unknown key, four words of the sura; a mutation test of the four-word rule over every item of al-Baqarah in both spellings, three words passing; the warning for a wide item; the real sources pass and ship as written; every shipped item in its section and sura; al-Baqarah's 20 sections unreviewed; the ten exams hold the source's outlines with their old titles); `tests/e2e/quiz-written.test.mjs` «QZ-19 …», «CNT-02 …», «OFF-32 …», «LIC-32 …», «CNT-01 …» (fixtures for suras 78–80 served by routes: the aim once on a page holding the end of sura 78, its book linking to its page, only the items starting in the span, the heading of a one-section sura, the note; three suras with two aims each above its sections, none for the third; a file that cannot be read and a sura with none give no tab and no error; «المصدر» with its link in al-Baqarah; a span read online shows the tab offline after a reload; exams 1 and 2 show the «ours» note; the about page links the book), QZ-11 f turned round (rub' 2 now has the note); `tests/e2e/update.test.mjs` TST-24 (an outline file outside the precache read under build A is there offline under build B).; added 2026-12-23 after the tester's and reviewer's findings: the mutation cases are taken from the Simple-Clean text itself, with punctuation between the words (… ؟ ! - – " [ ]), not from the checker's normalisation; over the whole Quran every four-word run of the Simple-Clean text is caught (59,322 runs, 0 missed; 5,107 = 8.61 % by the Uthmani spellings alone); a title that quotes its section fails; an unknown top-level key fails; `aims-biqai.json`: 114 aims in order, pages of book 1404, the lead words dropped, the 21 cut ones ending with «…» (11 at the end of their first clause, 10 more carried on as Q6 says; corrected 2026-12-23, reviewer), Quran runs only where `quotes` lists them; a sura source's own aim beside the book's fails; the vocative and «الصلاة والزكاة» cases (k) no longer `todo`; e2e: the aim only with a section shown, «مقصد سورة البقرة عند البقاعي: «…» – مصاعد النظر» on rub' 9, links 24 px high, a span left while its outlines load shows none of them (no longer `todo`), an outline request that never answers leaves the quiz drawn within 3.5 s and one of 4 s brings its tab when it arrives.; changed 2026-12-23 after the reviewer's re-review: unit g3 — the aims of suras 10, 68, 80, 82 and 95 ship their quotations as references (`[[q:16:75:6-9]]`, `[[q:67:29:8-13]]`, `[[q:79:45]]`, `[[q:2:48:5-8]]`, `[[q:94:1:1-2]]`) with the Tanzil text of those verses, the source record keeps the book's words, and each of these fails: `show` dropped (sura 95's two words between parentheses, sura 80's four, sura 10's typed run of a listed verse), one word typed beside a reference, a reference to other words, an author's word changed, a verse not listed, a reference out of its verse, an unlisted two-word quotation between parentheses; e2e — an aim's reference resolves from the aim's own verses; the tab is there at once (the index names the sura) with «جارٍ التحميل…» and its content comes with the file (4 s), the row of tabs not moving and the focus kept on «ابدأ الاختبار»; a round saved as «قبل أن تبدأ» reopens on it while its file loads; a sura in the index whose file fails shows the tab, then loses it, the focus going to the round's tab; a failed text load (delayed, aborted, asked twice) of a span already left leaves the quiz of the current span, with no offline message (fails with the check removed). Pilot (plan step 4, 2026-12-23): `outlines.test.mjs` l — suras 1, 3, 78, 103–114 in the index, `basis` «الميسر», no `aim` of their own (it comes from `aims-biqai.json`), every section unreviewed, al-Imran in 11 sections and the others in one, no `[[q:…]]` in an item; j copies every sura source (a shipped file without its source fails); `quiz-written.test.mjs` g expects «قبل أن تبدأ» exactly where the span's sura has a file, the juz' 30 span counts every written sura's aim, the late-arrival test moves to an-Nisa' (no outlines yet). |
| TST-113 | 2026-12-23: QZ-20 — `tests/e2e/quiz-written.test.mjs` «QZ-20 a–e» at 375 px (every fold closed when the tab opens, one per sura of «الجزء ٣٠», aims and items hidden, a closed fold one row with a 44 px summary, the open-all button above more than three; two levels on «الجزء ٢», the aim shown when the sura opens, its sections closed, a section's state kept across a reload, the rub' of a section holding its list in the sura's fold, a fold closed in one span closed in the others; Enter and Space with the focus kept; nothing above an opened section moves, no sideways scroll; «افتح الكل / اطوِ الكل» both levels, saved, its name following the folds, no round changed; the exam page `baqarah-5` and the Tuhfa: closed, headings, kept per exam after a reload, «ابدأ الاختبار» on the first screen); `tests/e2e/feel.test.mjs` «TST-101 d» (each fold, the open-all button and a reload at 4× CPU: ≤ 100 ms from input to paint, the summary under the finger, no error); `tests/e2e/a11y.test.mjs` (axe, light and dark, the quiz with a sura and a section open and the exam with a block open; their summaries 24 px at least); added 2026-12-23 after the tester's and reviewer's findings: «QZ-20 b» a section shown alone and inside its sura are one fold (both ways), «QZ-20 h» (no longer `todo`) the amended «ابدأ الاختبار» at 390 × 664 on all eleven exams, «QZ-20 i» late outline files (eleven of thirteen held 2.5 s): the open-all row there while pending with two folds, the fold on the screen kept to 1 px at every frame, the focus kept on «افتح الكل»; «QZ-20 j» (reviewer's re-review) one file pending draws no open-all row, and on the exam page the height kept for a fold closed at the bottom goes with a change of round (as after a reload; fails without the fix); `diag.test.mjs`: `admin:review` and `admin:open` are not in a backup; `logic.test.mjs`: `stage:prefs` in and out, `quiz` merged by its stamp, device-only keys skipped; `feel` «TST-101 d»: the quiz page's load (shift ≤ 0.01, was 0.054), a fold closed and reopened at the bottom of the page staying under the finger; `a11y`: the Tuhfa exam with a fold open, every summary holding a heading; `tests/unit/logic.test.mjs` SET-04: `quiz`, `quiz:g`, `exam:<id>:r<n>` exported then imported, twice changing nothing, damaged ones refused; `tests/unit/outlines.test.mjs` «TST-112 g4, m» (the aims of Q6 and Q7; the four-word check against «الميسر», in both spellings, three words passing, another verse's tafsir not counting, `basis: "earlier"` exempt, the old 3:104–105 failing) | Playwright, node | QZ-20, CNT-03, CNT-04, LIC-24 |
| TST-110 | v3.1: VIS-01…07 — `tests/e2e/visual.test.mjs` (the hub at 390 px, light and dark: the plate edge to edge in the band colour, its order — title, hadith, «رفيقك…» —, the title and section names in Amiri 700 loaded, every card an icon of `ui.svg` drawn, gold tiles only in the Tuhfa's section, `theme-color`, no overflow, layout shift ≤ 0.01; a returning reader: «تابِع» lifted over the plate without a shift; 1440 px: sections in two columns; the hub's first visit ≤ 400 KB gzip with Amiri 700, both Amiri files < 80 KB; the player light and dark: a 4.25 rem play button ringed in gold leaf in one row with the verse before and after, icons swapped on play and pause, the star knob, the list of «الترديد» on the player's surface edged in gold leaf, its hint ≥ 4.5:1, the chip pressed like «كرّر» (2026-12-23, RNG-46: the range text on paper is gone); the exam: the prompt on paper, the answer's gold-leaf rule, three equal grades ≥ 47 px with a sign and a word); `tests/unit/contrast.test.mjs` (the new pairs, edges ≥ 3:1, the plate's colours, the design's values, the gold leaf never a text colour); `tests/unit/fonts-subset.test.mjs` (the shipped WOFF2 cmaps hold every letter of the site's text); `tests/unit/icons.test.mjs` (the designer's symbols, every icon a page draws is in the file, the letter tiles and typed triangles gone). Since 2026-12-23 (owner: «اعملهم»): «تابِع»'s second lines (the page's sura, verse and juz', today's pages as runs with the bar «أتممتَ ١ من ٢» at 50 %, the range heard «– يتكرر»), the name kept with the range heard; the player light and dark: the range in one line, the order range–player–options–picker, the play button alone between before and after, «كرّر» drawn, «اختبرني» at go.test's address (the Tuhfa: its exam), «غيّر المدى» brings the picker under the player with its unit in focus, the first line balanced, the player on screen; the back link on ten pages (chevron turned back, the hub's name, ≥ 44 px); the Tuhfa's tiles 44×44 without an edge; the exam's title over its card's line, the score's bar of three grades, the «صحيح» badge under the question. Since 2026-12-23 (the reviewer's findings): on a simulated iPhone the install row's «ثبّت التطبيق» shows the steps of its iOS and hides them again, «لاحقًا» removes it; the grade signs have a plain `content` before the alt-text form. |
| TST-40 | Backup: export → import into a clean profile gives identical state; second import adds nothing; pasted-text path; invalid file rejected | Playwright | SET-04, DATA-60/61 |
| TST-50 | Manual on real devices: iPhone (current and previous iOS major; Safari and home-screen app) and Android (Chrome and Samsung Internet). M-01 first tap plays. M-02 silent switch on still plays. M-03 lock-screen controls and artwork. M-04 selection continues with screen locked; listener confirms the gap ≤ 300 ms. M-05 airplane mode: cached bayt plays and seeks. M-06 download all survives a restart. M-07 install steps correct for the current iOS; HUB-08 shown. M-08 speeds 0.5× and 3× keep pitch. M-09 seek drag does not pan. M-10 link opened from WhatsApp. M-11 fonts and marks render correctly on 2:2 and 2:21. | manual | AUD-*, OFF-*, HUB-07/08, NFR-BRW-01, AUD-16 |
| TST-61 | `release-check.mjs` (was a second TST-60): LIC-11 verified (or the owner accepted «قيد المراجعة»); LIC-20 granted (or audio disabled); Quran notice present; CI green | node | LIC-11/20, DEP-09 |

**Definition of done for v1:** every MUST passes its test; TST-50 is signed off on one iPhone and one Android phone; TST-60 is green; the owner has reviewed the فصحى strings once.

---

## 11. Owner decisions pending
D-1…D-6 in section 0 stand unless the owner overturns them. These questions are real decisions that only the owner can make. Each has a default that applies if there is no answer.

1. **OWNER-1.** If the reciter's permission is still pending at launch, should v1 launch with audio switched off (AUD-40)? Who will ask الشيخ أحمد مهدي, and should the request also cover the store apps? **Default if no answer: launch with audio off; the request covers both the website and the apps.**
2. **OWNER-2.** Which printed edition is used to check abyat 26, 28 and 57, and who checks them? If the check is still pending at launch, may v1 show those abyat with «قيد المراجعة»? **Default: yes, ship them marked «قيد المراجعة».**
3. **OWNER-3.** Should a plain, undiacritized Quran view be added later as an option? Tanzil Simple-Clean would allow it. **Default: no, not planned; revisit after v1.**
4. **OWNER-4.** Move progress from the old pages (section 4.10)? **Default: no; members start fresh and can use backup export/import from now on.**
5. **OWNER-5.** Should `khayrukum` on GitHub be an organization (several maintainers, survives one person leaving) or a personal account? **Default: an organization, with the owner plus one backup maintainer.**
6. **OWNER-6.** Who answers info@khayrukum.app, and which inbox does it forward to? **Default: forwarded to the owner's personal inbox.**
7. **OWNER-7.** Who owns the Cloudflare account, domain renewal and analytics? **Default: the owner's account, with auto-renew and 2FA on Cloudflare and GitHub.**
8. **OWNER-8.** Confirm decisions D-1 to D-6. **Default: they stand.**
9. **OWNER-9** (v2.2). May the recitation of الشيخ محمد صديق المنشاوي be published with the site, and where would its files be hosted (≈ 133 MB for the twelve parts available today; GitHub Pages limits are in DEP-08)? Who holds the rights to this edition (the recording is from إذاعة القرآن الكريم، القاهرة), and is written permission needed as for LIC-20? **Default: not published; «مشغّل المدى» works in local builds only and shows RNG-12 on the public site.** **Decided 2026-11-29: yes, published with the site; hosting on Cloudflare; the rights question is recorded as open (LIC-23).**
10. **OWNER-10** (v2.9). «المصحف» draws its pages in the page fonts of مجمع الملك فهد لطباعة المصحف الشريف (KFGQPC, «QPC v2», as distributed with Quran.com's data). They are on the owner's trial address only. Before the page goes to production: the Complex's terms of use for these fonts are to be read and recorded under §8, and the owner decides (MSH-12). **Decided 2026-12-06:** the owner wants «المصحف» on the official site; the terms read are recorded in LIC-25.

---

## Appendix A — Review disposition (REVIEW.md)

| ID | Disposition |
|---|---|
| B1 | **Fixed.** Tuhfa word ranges (4.1); multi-ref, `note`, `label` and `showRef` items (4.2); explicit chains plus a shorthand that allows reversed chains (4.2); Uthmani token indexing with Simple-Clean alignment (DATA-01, DATA-25); testable LIC-05 with an alignment table and porting log (DATA-25/26, TST-16). The DATA-02 lint has an allow-list for non-corpus quotes. |
| B2 | **Fixed.** OFF-02a (sw.js with inlined hash list, `updateViaCache:'none'`, `cache:'reload'` plus `?__v=` cache-busting, hash check, failed install keeps the old SW) and TST-24b. |
| M1 | **Fixed.** Migration is out of v1 (D-6, OWNER-4). Section 4.10 documents 3 origins and clipboard export, to be used only if the owner asks. The paste field and broader `accept` were added to SET-04. |
| M2 | **Fixed.** NFR-A11Y-02 (24 px tested minimum, 44 px goal, named exceptions); NFR-A11Y-06 reflow; PL-03 short day names below 360 px. |
| M3 | **Fixed.** OFF-10 coordinated reload on `controllerchange` with a once-guard and deferral while audio plays; ARCH-07 static imports; TST-24 tests two tabs. |
| M4 | **Fixed.** OFF-20 download is driven by the page with resume; TST-25 covers navigating away. |
| M5 | **Fixed.** AUD-40/41 audio switch (and audio kept out of the public repo until permission); DATA-17 and LIC-11 «قيد المراجعة» fallback; release check accepts "granted or disabled"; OWNER-1/2. |
| M6 | **Fixed.** NFR-BRW Tier A is iOS 17+, tested on the current (26.x) and previous major; HUB-07 iOS steps chosen by version; M-07. |
| M7 | **Fixed.** DATA-23 makes gradability depend on context; HUB-02 total excludes random-number; history groups it under one type. |
| M8 | **Fixed.** DATA-41 spells out every case. **Part of the suggestion rejected:** the new session on «ابدأ من جديد» is kept, because without it a re-grade after reset overwrites the earlier attempt's event. The reason is now stated, and TST-15 covers it. |
| M9 | **Fixed.** Section 0 records decisions D-1…D-6; section 11 lists OWNER-1…8 with defaults; the Q1 premise is corrected (Tanzil Simple-Clean exists, D-1). |
| m1 | **Fixed.** Baseline details added to 2.2, PL-03…11, EX-11/15, RND-04/06/07/08, HIS-05/08, LIS-02…05. |
| m2 | **Fixed.** y = 2 × \|done\| (distinct pairs), one definition in PL-08, referenced from HUB-05. |
| m3 | **Fixed.** Generalized as `outOfRange` (bridge, lookalike, context) in DATA-22; random-range behaviour noted in RND-05. |
| m4 | **Fixed.** Structured `page` field with a generated `ask` (DATA-21), validated by TST-10. |
| m5 | **Fixed.** Download `options` recorded; `notice` in every Quran file; rub'-el-hizb sign excluded from text, «۞» added only by the UI (DATA-10/12, PL-02). |
| m6 | **Fixed.** OFF-11 removes audio entries not in the manifest. |
| m7 | **Fixed.** Styles set only through the CSSOM (NFR-PRV-04); lint in TST-12; 0 CSP violations in TST-27. |
| m8 | **Fixed.** Lighthouse PWA audit replaced by a Playwright installability check (TST-26). |
| m9 | **Fixed.** Screenshot diffs made manual; Lighthouse advisory on 2 pages; NFR-PERF-04 uses 4× CPU throttling. |
| m10 | **Fixed.** NFR-PERF-02 is measured up to `load`, excluding precache. |
| m11 | **Fixed.** NFR-A11Y-01 failure threshold clarified (serious or critical fail; moderate and minor reported). |
| m12 | **Fixed.** Mistakes stored as items with tombstones (PL-07, DATA-44). |
| m13 | **Fixed.** HUB-02 and EX-02 count only current qids; TST-32. |
| m14 | **Fixed.** «فنسختك هي المرجع» restored; bayt prefill defined (GEN-08). |
| m15 | **Fixed.** One credit string `credit.audio` = «بصوت الشيخ أحمد مهدي» (LIC-21). |
| m16 | **Fixed, in deferred form.** Per-exam mapping and best-effort `tool` noted in 4.10 (migration is out of v1). |
| m17 | **Fixed.** Gap measured from `ended` to `playing` (AUD-04, TST-21, M-04). |
| m18 | **Fixed.** AUD-16 day-one spike; a home-screen limitation is documented and does not block release. |
| m19 | **Fixed.** OFF-24 shows the message only when offline or after a failed fetch. |
| m20 | **Fixed.** Tuhfa is kept byte-exact (no NFC), like the Quran text (section 4 intro). |
| n1 | **Fixed.** SET-05 cites OFF-10; OFF-23 merged into HUB-06; HUB-10 merged into 2.2. |
| n2 | **Fixed.** DEP-05 reworded. |
| n3 | **Fixed.** ARCH-01 lists `capacitor://localhost`; share text moved to `strings.ar.js`. |
| n4 | **Fixed.** HUB-01 allows `mailto:`. |
| n5 | **Fixed.** LIS-08 speeds in Arabic digits with «٫». |
| n6 | **Fixed.** GEN-02 exempts static `<title>`/`<h1>`; TST-12 checks they match the strings. |
| n7 | **Fixed.** GEN-07 exempts single-item deletion and clearing the selection. |
| n8 | **Fixed.** `ui:inapp` added (DATA-51). |
| n9 | **Fixed.** AUD-30 #7 measures `chapterOffsets` by cross-correlation instead of cumulative sums. |
| n10 | **Fixed.** DATA-01: a trailing pause mark is not rendered. |
| n11 | **Fixed.** HUB-04 shows the date when the last event is older than 6 days. |
| n12 | **Fixed.** RND-02 offers only covered verses. |
| n13 | **Fixed.** IA-01 notes that the JS-set canonical is accepted. |
| n14 | **Fixed.** Renamed to `rub-openings.json` with a `ref` key (DATA-13). |

Rejected outright: none. One part of M8 was deliberately not adopted; the reason is given in its row.
