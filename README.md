# خيركم من تعلّمه · khayrukum.app

## بالعربية

موقع لمجموعة صغيرة تحفظ سورة البقرة ربعين في الأسبوع، وتراجع منظومة «تحفة الأطفال». فيه اختبارات تقيّم فيها نفسك،
وخطة أسبوعية للتثبيت، وسجل واحد لكل الإجابات، واستماع مع التكرار، ويعمل دون اتصال بعد الزيارة الأولى.
كل التقدّم يُحفَظ على جهاز المستخدم فقط.

- نص القرآن الكريم من مشروع تنزيل (tanzil.net) برسم المصحف العثماني، منقول كما هو.
- نص التحفة من `tuhfa-tashkeel.json` كما هو (الأبيات ٢٦ و٢٨ و٥٧ راجعها المالك).
- نص «المقدمة الجزرية» من طبعة القاسم (الشاملة ٥٨١) ومعه بيتان ليسا في نصها (هما في طبعة دار المغني وبعض الشروح، ومكتوبان
  مشكولَين كما في «فتح رب البرية»)، منقول بالأداة لا بالكتابة، وكله «قيد المراجعة» حتى يراجعه المالك على المطبوع؛ ولا يدخل
  إصدارًا قبل ذلك. وقد قوبلت الأبيات الواحد والعشرون المختلف فيها بنسخ المتن وشروحه في المكتبة الشاملة (٢٠٢٦-١٢-٢٥)، وليست
  تلك المقابلة مراجعةً على المطبوع (LIC-34).
- شرح «المقدمة الجزرية» من إعداد الموقع ولم يُراجَع بعد، ومع كل بيت صفحات مصادره في الشاملة (CNT-06).
- اختبار «المقدمة الجزرية» على مثال اختبار التحفة (EX-43): ١٧٦ سؤالًا اليوم — جولاته المصنوعة من النص كاملة، وجولاته المكتوبة الأربع
  مكتوبة ومراجَعة: «الأبواب» (٢٢) و«عمّ يتحدث هذا البيت؟» (٣٦) و«الرموز والحروف» (٢٤) و«من القرآن إلى الجزرية» (٢١)
  (`docs/POEM-EXAM-WRITERS.md`). كلها من إعداد الموقع ولم تُراجَع بعد، وتلميحاتها في صفحة المالك `/admin/` ليراجعها.
- التلاوة بصوت الشيخ أحمد مهدي، وهي معطّلة حتى يُسجَّل إذن النشر.

ما ينبغي لصاحب الموقع توفيره مذكور في `CONTENT-TODO.md`.

### خريطة الموقع (من v3.0)
الصفحة الرئيسية مرتّبة بحسب ما يفعله القارئ، وكل قسم اسمه يقول ما فيه:
- **تابِع**: آخر صفحة في المصحف، وآخر مدى استمعت إليه، ووِرد اليوم من الخطة.
- **اليوم**: خطة الحفظ، ومراجعة الأخطاء، والاختبار العشوائي. والاختبار العشوائي يسأل من أي مدى في المصحف (بالربع أو
  بالصفحة أو بالسورة أو بالجزء، بأداة الاختيار نفسها التي في «اختبار أي مدى») ومن المتون، بنصيب متساوٍ لكل مادة، ومنه
  رابط إلى «اختبار أي مدى» على المدى نفسه.
- **القرآن الكريم**: المصحف، والاستماع والتكرار، واختبار أي مدى. وكل واحد منها يوصل إلى الآخرَين على الموضع نفسه.
  وسؤال «أكمل بعد الآية» يعرض الجملة الأخيرة من الآية من آخر علامة وقف، وعند كشف الإجابة تظهر الآية كاملة ثم الآية
  التالية، في «اختبار أي مدى» والاختبار العشوائي ومراجعة الأخطاء واختبارات البقرة.
  وفي كل بطاقة «أخفِ»، والبطاقة التي قيّمتها تُطوى، حين تنتقل إلى غيرها، إلى سطر فيه رقم السؤال وتقييمه، وتُفتح بنقرة.
  ومن كل واحد منها تُفتح صفحة «عن السورة»: نوعها وعدد آياتها وترتيبها في النزول، ومقاصدها، وملخص موضوعاتها.
  وفي «المصحف»: إذا أُمسك الهاتف بالعرض ظهر الوجهان كاملين على الشاشة كلها دائمًا (هيئة «ملء الشاشة»)، وتختفي
  الأزرار بعد لحظات وتعود بنقرة على الصفحة، والسحب يقلّب الصفحة ولا يُظهرها؛ وإذا أُعيد الهاتف قائمًا عادت الصفحة كما
  كانت، برأسها وروابطها.
  وصفحة المتن («متن التحفة» و«متن المقدمة الجزرية») مثل «المصحف» في ذلك كله: بالعرض صفحتان كاملتان، والنقر على آية أو بيت
  آخر ينقل التفسير أو الشرح إليه، والنقر في أي مكان آخر خارجه يغلقه ولا يفعل غير ذلك. وشرح البيت يُفتح كما يُفتح تفسير الآية: في لوحة ثابتة أسفل الشاشة،
  وإذا أُغلقت عادت الصفحة كما كانت.
  وأزرار «المصحف» وصفحة المتن علامات بلا كلمات، لكل علامة اسم واحد يقرؤه قارئ الشاشة: سهمان للصفحة السابقة
  والتالية، وميكروفون لـ«تسميع حر»، ومثلث لـ«تلاوة»، وأربعة أركان لـ«ملء الشاشة / صغّر العرض»؛ ورقم الصفحة مكتوب
  بالكلمات. وهي شريط واحد نحيف أسفل الصفحة؛ وإذا أُمسك الهاتف بالعرض صارت أزرارًا مستديرة على جانبي الصفحتين لا
  تغطي شيئًا منهما، ومعها بيت يعود إلى «خيركم من تعلّمه».
- **متون التجويد**: «تحفة الأطفال» (المتن والشرح، والاختبار، والاستماع) ثم «المقدمة الجزرية» (المتن والشرح، والاختبار؛ بلا
  تلاوة)، كل متن تحت اسمه. ومتون علم آخر تأخذ قسمًا باسمها («متون النحو»).
- **سجلّك**: سجلي. والإعدادات وعن التطبيق في أسفل كل صفحة.

كل ميزة جديدة توضع في القسم الذي هي له، باسم واحد في كل مكان، وتُربط بما يتصل بها. وقبل كل إصدار يمرّ وكيل مراجعة
مستقل على سهولة الاستخدام (NFR-FEEL-09 و10 في `docs/REQUIREMENTS.md`).

## English

Static PWA (no framework, no server) for Quran memorization (Al-Baqarah) and Tuhfat al-Atfal review.
Requirements: `docs/REQUIREMENTS.md`; coverage: `TRACEABILITY.md`; standing rules: `CLAUDE.md`.

### Site map and usability (v3.0, NFR-FEEL-09/10)
```
/            hub: «تابِع» (last mushaf page · last range · today's plan) → «اليوم» (plan · مراجعة الأخطاء · random)
             → «القرآن الكريم» (mushaf · range player · quiz on any span)
             → «متون التجويد» (HUB-16, from data/poems.json: «تحفة الأطفال» matn+sharh · exam · listening when recorded,
               then «المقدمة الجزرية» matn+sharh · exam (EX-43); a group of poems = one section, a poem = its title and its cards)
             → «سجلّك» (history); footer: settings · about · privacy
range        the hub's card chooses the material: range/?m=quran «الاستماع والتكرار» (reciters under «القارئ»),
             range/?m=<poem> «الاستماع إلى <its short name>», e.g. «الاستماع إلى التحفة» (no material chips); «آخر ما استمعت إليه» lists that material only (RNG-43/44);
             the player's chips: «كرّر» · speed · «الترديد» (RNG-46); the range is read in «وضع العرض» and, for the
             Quran, «تابِع في المصحف» (no «نص المدى» since 2026-12-23)
links        core/go.js: a stretch of mushaf pages → range/?m=quran&u=P&a=&b= · mushaf/?p= · quiz/?by=page&from=&to=
             (plan cards, quiz span, mushaf page, history items, the player's «تابِع في المصحف» / «اختبرني»);
             the Tuhfa's matn ↔ exam ↔ range/?m=tuhfa; any other poem of data/poems.json the same way:
             matn/?m=<id> ↔ exam/?id=<id> ↔ range/?m=<id> (go.poem(id), MAT-08, MTN-10) — only the ones it has:
             matn/?m=jazariyya «متن المقدمة الجزرية» has its sharh (CNT-06; not precached: read when the page opens and
             kept from then on, OFF-05b; abyat 9–19
             carry the moving drawing of the makharij, MTN-14, `core/makhraj.js`) and its exam exam/?id=jazariyya (EX-43; a family of the random exam with its
             18 chapters, RND-12; «سجلي» under «المقدمة الجزرية»), no recitation (LIC-34)
random       «الاختبار العشوائي» (2026-12-25, RND-14…18): the Quran is one material, «القرآن الكريم», asked over any span of
             the mushaf — chosen with the picker of «اختبار أي مدى» (one module, core/span-pick.js: same kinds, same
             words) — beside each poem with its own range; an equal share per material, and no verse twice in a set (a
             span with fewer verses than the set's size gives a shorter set). Its questions made from a verse
             carry the ids of «اختبار أي مدى» and of «مراجعة الأخطاء»: one question, one line in «سجلي». It links to
             quiz/?by=&from=&to= on the same span (the link back from «اختبار أي مدى» is a later item)
quiz order   «اختبار أي مدى»: every round comes shuffled; the chips «عشوائي / بالترتيب» on the written rounds, «أوائل
             الحروف» and «الإخفاء التدريجي» put them back in the exams' / the mushaf's order (QZ-22)
prompts      «أكمل بعد الآية» shows a whole clause: from the verse's last pause sign, at least 5 words (else the sign
             before, or the verse's start), never fewer than the least end that occurs once, at most 30 (QZ-23); the
             reveal shows the asked verse whole, then the next (EX-44) — quiz, exams, random exam and review alike
budget       every build prints and checks the precache the full build would have (every recitation + the speech model),
             computed from the repo (OFF-05c, tools/lib/precache.mjs): 2,048 KB is the limit, 64.6 KB are free on the trial
             build and 108.6 KB on the release build (2027-01-01; the floor is 50 KB, NFR-PERF-08). Every build ends with
             a table of the three budgets: the stylesheet (318 B free of 46,080 on the trial), each page's JS (the
             fullest, quiz, 9.5 thousand bytes free of 153,600) and the precache; a plan or a pull request quotes what
             it costs there. Given back 2026-12-29: JS packed on tokens, dead code, data only the tools read (OFF-05g).
             Earlier (2026-12-26) it had reached 2,047.5 KB with the signs of «المصحف», MSH-22; given back — the maskable
             512 px icon is shipped but not precached, the system fetches a manifest's icons itself at install
             (OFF-02); the icon file is shipped without its repeated attributes, said once by ui.icon() (VIS-03); the
             manifest without spaces; the retired data/plan/baqarah.json outside the list (DATA-30). A data file that says "precache": false is kept
             once read instead (OFF-05d: the owner's review list), the first page ever keeps what it read once the
             worker has it — a read still on its way too (OFF-05e) — and such a file, like a kept sharh, is asked of
             the network first, the kept copy answering offline (OFF-05f)
mushaf       mushaf/ and matn/ (MTN-13) on a phone held sideways (a short wide view with a coarse first pointer) is always in the layout of
             «ملء الشاشة»: the two whole faces, the controls beside them, shown on a tap only (MSH-21, MSH-17). The layout
             follows the phone; the saved choice, the page, the marked verse and the history do not. The pickers and
             the links to listen / test / «عن السورة» are reached upright; the hub is one of the sideways controls.
             A tap on another verse / bayt changes the open tafsir (mushaf/) or sharh (matn/) to it; a tap anywhere else outside the sheet closes it and does nothing else (MSH-24, MTN-12). The sharh is the tafsir's sheet at the foot.
             The two pages are one kind and behave alike (NFR-FEEL-11): the sharh is the same fixed sheet at the foot as
             the tafsir, and closing either gives the page back as it was.
             A short wide window with a mouse keeps the ordinary page.
controls     mushaf/ and matn/ (MSH-22): one strip of 45 px at the foot, in and out of «ملء الشاشة» — signs with one
             name each (→ ← the page before / after, a microphone «تسميع حر», a triangle «تلاوة», four corners «ملء
             الشاشة / صغّر العرض»), the page in words; «انتهيت» stays a word while «التسميع الحر» listens. On a phone
             held sideways, in mushaf/ and matn/, the same signs are round buttons beside the two pages (nothing over a page),
             with a house that leads to the hub. The stylesheet's limit is 45 KB since then (NFR-PERF-03).
voice        a piece of a recitation that could not be heard: its words «لم تُسمَع», no grade for its verse / answer / page (REC-28, FRE-09).
offline      Settings «احفظ المصحف كله» (core/offline-pack.js, OFF-30) keeps every sura and mushaf page (and the outlines, OFF-32)
outlines     «قبل أن تبدأ» of «اختبار أي مدى» is there for every span: a fold per sura (QZ-21), holding «من مقاصد السورة»
             from «المختصر في التفسير» with its credit (QuranEnc.com, the version; data/sura-info.json, precached, OFF-33),
             then «مقصد سورة … عند البقاعي» with the book's link to its Shamela page (CNT-04), then the sura's outline
             (data/outlines/, QZ-19: all 114 suras since 2026-12-24, ours and not reviewed, CNT-03); folded (QZ-20):
             a sura, its aim and its sections inside, all closed when the tab opens; the exam page's tab folds the same.
             Both aim lines stay (owner 2026-12-24: «الاتنين»). Each sura's fold ends with «عن السورة ←» (its page).
sura         sura/?s=<1…114> «عن السورة» (SUR-01…06; owner 2026-12-24: «كمان صفحة «عن السورة»»): one sura — its facts
             line «مكية – ٤٠ آية – ترتيبها في النزول ٨٠» (Tanzil's metadata, DATA-66), the same two aim lines as the fold
             (core/fold.js `aims`), links to the same sura («▶ اسمع» · «في المصحف» · «اختبرني»), its outline folded per
             section; a list at the top changes the sura in place. Offline for all 114 from the first visit (OFF-34).
             No hub card: it is reached from the sura — the row under the mushaf page and the tapped verse's sheet
             (MSH-20), the player's third button (RNG-47), the end of the sura's fold in «قبل أن تبدأ». One name
             everywhere: «عن السورة» (HUB-15).
```
Rules for any new feature: put it in the hub section of what it is for, one name everywhere, link it to the pages
of the same stretch, at most two taps for common tasks, no dead ends. Before a release, a separate review agent
walks the site at 390 px and 1440 px and measures (NFR-FEEL-10); its first report (2026-12-22) shaped v3.0.

### Layout
```
site/        the site, runs as-is (node tools/serve.mjs site 8080) — no service worker precache in dev
  assets/js/core/   refs, store (IndexedDB), grading, stats, registry, render, audio, platform, ui …
  assets/js/types/  one module per question type (ARCH-02)
  assets/js/pages/  one entry module per page
  data/             quran/ (generated), poems.json (the poems, MAT-08), tuhfa/ (generated), exams/, outlines/ (generated, DATA-64), sura-info.json (generated, DATA-65, DATA-66), plan/, audio/, round-types.json
schemas/     JSON Schemas for every data file
tools/       build, validate-data, content-lint, check-audio, import-tanzil, import-poem and import-poem-sharh
             (any poem by its id: `node tools/import-poem.mjs tuhfa`), import-poem-exam (a poem's exam from its text
             and data/source/poems/<id>/exam/, EX-43; writers: docs/POEM-EXAM-WRITERS.md), build-jazariyya (the Jazariyya's three source
             files from the edition's text, added.json, source-review.json and the comparison kept outside Git, LIC-34),
             set-poem-sharh (swaps a poem's written sharh in and imports it, CNT-06), release-check, port/
tests/       unit/ (node:test), e2e/ (Playwright)
data/source/ verbatim inputs: Tanzil Uthmani + Simple-Clean + metadata, tuhfa-tashkeel.json, poems/<id>/ (a poem's
             names, chapters, review state and — for a poem after the Tuhfa — its text, variants and sharh, DATA-67); our sources:
             outlines/NNN.json (one per sura → tools/write-outlines.mjs) and outlines/aims-biqai.json
             (the 114 aims, CNT-04), mutashabihat/, tuhfa-sharh.json
```

### Commands
```
npm install                      # playwright + axe-core (dev only)
npm run validate                 # TST-10/11: schemas, refs, word bounds, page fields, Quran byte check
npm run lint                     # TST-12
npm run test:unit                # TST-15/16
npm run build                    # dist/ with sw.js (hash-verified precache), audio OFF by default
npm run test:e2e                 # Playwright (needs dist/; audio tests need dist-audio/; range/stage tests use synthetic tones)
node tools/release-check.mjs     # TST-60 release gate
```

### Adding an exam (data only, DATA-20)
1. Write `site/data/exams/<id>.json` (schema `schemas/exam.schema.json`). Quran text is never typed: prompts and
   answers are references such as `{"ref":"2:75:1-4"}`, `{"refs":["2:54:6-8","2:54:14-15"],"join":"dots"}`,
   `{"ref":"t:16:2:3-4"}`; quotes inside asks/tips are inline tokens `«[[q:2:171:-6]]»`.
   Question ids are `<id>/<type>/<nn>` and are never reused (removed ids go to `retired`).
2. Add the entry to `site/data/exams/index.json` with `status: "published"`.
3. `npm run validate && npm run lint`. The hub, random exam and history pick it up with no code change.

### Releasing
1. Fill the items in `CONTENT-TODO.md` (fonts, Tuhfa review decision, analytics token; audio only with permission).
2. `node tools/release-check.mjs` must pass; sign off TST-50 on real devices in the release PR.
3. Tag `vX.Y.Z` and push the tag: `.github/workflows/deploy.yml` builds (`--strict`), tests and deploys to Pages.

### Known limitation
Background audio with the screen locked in an iOS home-screen web app was not verified (AUD-16 needs a real iPhone);
«عن التطبيق» says to use Safari if playback stops.

### Licenses
Code: MIT (`LICENSE`). Quran text (`data/source/quran-*`, `site/data/quran/`): Tanzil terms — verbatim copies only,
attribution with a link to tanzil.net, notice kept (it is in every Quran data file and on «عن التطبيق»).
Tanzil's metadata (`data/source/quran-data.js`, CC BY 3.0) also gives the facts line of «عن السورة» — Meccan or Medinan and the
order of revelation (`type`, `order` in `site/data/sura-info.json`, DATA-66): one of the traditional lists, shown as Tanzil
gives it and said so on «عن التطبيق».
Recitation of the Tuhfa: all rights reserved to the reciter, used with permission (not in this repository).
Recitation of الشيخ محمد صديق المنشاوي: published on the owner's decision (LIC-23), files outside this repository,
fetched at build time (`npm run build:site`, AUD-42).
«التفسير الميسر» (`data/source/tafsir/`, `site/data/tafsir/`): مجمع الملك فهد لطباعة المصحف الشريف, verbatim, with credit (LIC-24).
The aim of a sura in «قبل أن تبدأ»: البقاعي، «مصاعد النظر للإشراف على مقاصد السور» (shamela.ws/book/1404), all 114
collected in `data/source/outlines/aims-biqai.json` and checked page by page against Shamela; shown in his words without
the lead word «ومقصودها», 11 cut at their first clause and ending with «…», with the page's link (CNT-04, LIC-32); the
outlines themselves are ours, not reviewed (CNT-03).
«من مقاصد السورة» in «قبل أن تبدأ»: «المختصر في تفسير القرآن الكريم», مركز تفسير للدراسات القرآنية, as published on
QuranEnc.com (https://quranenc.com/ar/browse/arabic_mokhtasar), version V1.0.0 (updated 15/02/2017), under QuranEnc's
terms (kept in `data/source/mokhtasar/aims.json`): no change, addition or deletion; credit to the publisher and to
QuranEnc.com; the version number shown; new versions followed. Only the one line «من مقاصد السورة» of each sura is
shown, byte for byte (`tools/import-sura-info.mjs`, CNT-05, LIC-33); check QuranEnc for a new version before a release.
Fonts: SIL OFL, except the King Fahd Complex's. «KFGQPC HAFS Uthmanic Script», version 2.2
(`site/assets/fonts/kfgqpc-hafs-22.woff2`, the face of the Quran text outside «المصحف» in a build whose `quranFont` in
`site/config.json` is `hafs`, with a few signs of the Tanzil text mapped at display time, DATA-69, NFR-TYP-09:
trial `hafs`, release `amiri`) is free to use, copy and distribute, never to be sold or modified; its licence is in
`site/assets/fonts/LICENSES/KFGQPC-Hafs.txt` and its source in the README beside it (LIC-36, DEP-12). Other content: © the project, all rights reserved.
