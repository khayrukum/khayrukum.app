# CONTENT-TODO — what the owner must provide

Status on 2026-11-07, branch `v1`. Items are ordered by what blocks the first release.

## Done (no action needed)

- **Quran text (LIC-01, DATA-10…14).** `data/source/quran-uthmani.txt`, `quran-simple-clean.txt` and `quran-data.js`
  were downloaded from tanzil.net on 2026-11-07 and imported with `node tools/import-tanzil.mjs`.
  The Baqarah exams 1 and 2 are ported (`node tools/port/align.mjs`): 0 mismatches, 6 human overrides with reasons
  (`tools/port/align-overrides.json`, `tools/port/porting-log.md`).
  - Note: that download has **sajdah signs, rub'-el-hizb signs and superscript-alef tatweel ON**; the requirements'
    default (DATA-10/12) is OFF for the first two. The text is kept byte-exact and the actual options are recorded in
    `site/data/quran/source.json`. The signs are mark-only tokens, so they are never counted as words and never appear
    in labels (the plan's «۞» comes from the UI). Optional: download again with *rub-el-hizb* and *sajdah* OFF
    (Tanzil → Download → Uthmani, "Text with aya numbers"), replace the file, run
    `npm run import:tanzil && node tools/port/align.mjs --check`: the references stay valid.
- **Tuhfa text (LIC-10).** From `tuhfa-tashkeel.json`, with the owner's corrections to abyat 26 and 57 (see §2).

## 1. Fonts (NFR-TYP-01, NFR-PERF-05, LIC-30) — done

The fonts are in `site/assets/fonts/` with their licence texts in `LICENSES/` (the King Fahd Complex's Hafs font, not
OFL, has its own notes there: LIC-36; before «انشر», ask the owner again about the web-packed file). The OFL fonts were taken unmodified from
github.com/google/fonts (`ofl/ibmplexsansarabic`, `ofl/amiri`, `ofl/amiriquran`) and only re-wrapped
as WOFF2 (same glyphs, same names). Headings use IBM Plex Sans Arabic (Reem Kufi was dropped: hard to read at small sizes).
Since 2026-12-23 (VIS-02) the two «Amiri» files are subsets: `tools/fonts/subset-amiri.py` cuts the files as distributed
(kept outside Git in `local-fonts/`, sha256 in the tool) to the characters the site's text uses, all OpenType features and
names kept (the OFL allows modified versions; Amiri has no Reserved Font Name). Titles use Amiri 700. After adding text in
a new letter, run the tool again (`tests/unit/fonts-subset.test.mjs` says when).

## 2. Tuhfa verification (LIC-11, OWNER-2) — done

The owner reviewed abyat 26, 28 and 57 on 2026-11-10: 26 reads «وَرَمْزَهَا», 57 reads «قَطَعْكَ», 28 was correct.
All three are recorded as `verified` in `site/data/tuhfa/abyat.json`.

## 3. Audio (LIC-20, AUD-33, AUD-40/41, OWNER-1)

Audio is **off** in v1 and no audio file is in Git. To switch it on:
1. Obtain written permission from الشيخ أحمد مهدي covering the website (and, separately, the store apps). Keep the
   document outside the repository.
2. Record it in `site/data/audio/permission.json` (`status:"granted"`, `granted:true`, `date`, `scope`,
   `ref`) and set `permission.granted:true` for the collection in `site/data/audio/index.json`.
3. Provide the files to CI from private storage (not Git) at `site/audio/tuhfa/bayt/01–61.mp3`,
   `site/audio/tuhfa/chapter/01–10.mp3`, `site/audio/tuhfa/full.mp3`.
4. `node tools/check-audio.mjs --dir site/audio --write` (already run once on the provided files; the manifest
   `site/data/audio/tuhfa.json` has their bytes, durations, sha256 and measured chapter offsets).
5. Set `"audio": {"enabled": true}` in `site/config.json`. Only then may `.gitignore` drop the `*.mp3` rule.

Local testing with audio: copy the files to `local-audio/tuhfa/…` (git-ignored) and run
`node tools/build.mjs --out dist-audio --audio on --audio-dir local-audio`.

### 3b. Quran recitation for «مشغّل المدى» (LIC-23, OWNER-9)

The Minshawi part files (`m01.mp4 … m35.mp4`, AAC) are **not in Git and not published**. Their timings are data:
`data/source/recitation/minshawi-timings.json` → `site/data/audio/minshawi.json`.
- Local use: copy the part files to `local-audio/minshawi/` (git-ignored) and build as above; a collection whose
  files are absent is simply left out of the build, and `/range/` then says «التلاوة غير متاحة في هذه النسخة بعد.».
- New or corrected timings: replace the timings file, then
  `node tools/audio/import-recitation.mjs --id minshawi --audio-dir local-audio` (writes bytes, sha256 and the
  converted cues) and `npm run validate`. A new sura also needs its text: add its number to `SURAS` in
  `tools/import-tanzil.mjs` and run `npm run import:tanzil`.
- Publishing waits for the owner's decision (OWNER-9): record a grant in `permission.json` and `index.json` only then.

## 4. Analytics token (DEP-07, NFR-PRV-03)

Create a Cloudflare Web Analytics *manual* site for khayrukum.app and put its token in
`site/config.json` → `analytics.cloudflareToken`. Empty = analytics off.

## 5. Hosting and accounts (DEP-01…08, OWNER-5…7) — owner actions, not code

- Enable GitHub Pages with source "GitHub Actions"; set the custom domain `khayrukum.app`; verify the domain
  (TXT `_github-pages-challenge-khayrukum`); turn on "Enforce HTTPS" once the certificate is issued.
- Cloudflare DNS (DNS only): apex A 185.199.108–111.153, AAAA 2606:50c0:8000–8003::153, `www` CNAME
  `khayrukum.github.io`, CAA `0 issue "letsencrypt.org"` if any CAA exists.
- Email routing for info@khayrukum.app (MX, SPF) and DMARC `p=none`.
- Deploy by pushing a tag `v1.0.0` (workflow `deploy.yml`).

## 6. Real-device tests (TST-50, AUD-16, NFR-BRW-01)

Run M-01…M-11 on one iPhone (Safari and home-screen app) and one Android phone before the first release that
ships audio. If background audio fails in the iOS home-screen app, the limitation note is already on «عن التطبيق».

## 7. Later

Exam 3 (rub' 5–6, 2:75–105) is listed as «soon» in `site/data/exams/index.json`. Adding it is data only: write
`site/data/exams/baqarah-3.json` (refs, see README) and set `status: "published"`.

## 8. Outlines of «قبل أن تبدأ» (CNT-01, CNT-03, CNT-04) — waiting for review

- Al-Baqarah's outlines, all 20 rub's, are ours and not reviewed. **Rub's 1–4 (2:1–74) await review** like the rest
  (owner 2026-12-23, answer 6: they were written by hand in the exams `baqarah-1`, `-2` and carried no mark; they now
  show «من إعداد الموقع، ولم تُراجَع بعد»). A reviewed section gets `true` as its fifth element in
  `data/source/outlines/002.json`; then `node tools/write-outlines.mjs`.
- The aims of all 114 suras (al-Biqa'i, «مصاعد النظر», `data/source/outlines/aims-biqai.json`) are collected and checked
  against Shamela; none needs the fallback book. Since 2026-12-24 they show for every sura, outlines or not: they ship
  in `data/sura-info.json` (§9), not in the outline files.
- Wave 1, batch 2 — suras 4 and 5 — is written and its content check applied (2026-12-24: 5 wrong and 34 doubtful
  items, 2 titles, 7 optional rewordings; 4:157–159 and 160–161 re-cut). Ours, not reviewed; the wave's review sample
  and the aim comparison are still to come (plan `docs/plans/2026-12-23-outlines.md`, step 5).
- Wave 1, batches 3 and 4 — suras 6, 7 and 8 — are written and their content check applied (2026-12-24: 1 wrong and 15
  doubtful items, no title, 5 optional rewordings; nothing re-cut). Ours, not reviewed.
- **All 114 suras have their outline since 2026-12-24** (313 sections, 2,766 items; `docs/plans/2026-12-23-outlines.md`,
  step 5 closed). Every one is ours and **awaits the owner's review**: al-Baqarah's 20 rub's and the other 113 suras,
  written from «التفسير الميسر» and each read by a content checker that did not write it. Nothing is marked reviewed.
  Three items are asked a second look in another tafsir:
  - **23:31–41** — the items name عاد and هود, after «الميسر»; the verses name neither.
  - **18:65** — the item names الخضر once; the verse says «عبدًا من عبادنا».
  - **60:13** — the item keeps one of the two readings «الميسر» gives.
- Al-Baqarah 2:204–207 (rub' 13, in `002.json` and the exam `baqarah-7`) copies four words of «الميسر» («نفسه طلبًا لرضا
  الله», LIC-24). The tool does not hold `basis: "earlier"` to that check; reword at its review.
- **Al-Baqarah and the three-word rule (lead's decision, 2026-12-24; to revisit with the owner's review of al-Baqarah).**
  The tool fails on three words in a row of an item's own verses (CNT-03); a source of `basis: "earlier"` — al-Baqarah,
  whose rub's 1–8 the hand-written exams `baqarah-1` … `baqarah-4` mirror word for word — is exempt and keeps the
  four-word rule. It has 15 such runs: 2:83, 114–115, 168–171, 174–176, 189, 190–194, 195, 203, 204–207, 208–210,
  211–212, 238–239, 261–262, 265–266, 272–274 (most are set phrases: «في سبيل الله», «من الناس من»). At the review:
  reword them or give them as `[[q:…]]` references, in `002.json` and the exams together, then set `basis` so the rule
  holds for al-Baqarah too.
- Since the owner's answer of 2026-12-23 (Q6 with pictures) an aim is carried on to where its meaning completes. The lead
  read 15, 50, 53, 57, 59, 69, 73, 74, 77, 84, 86, 101 and 114 from Shamela (78 is from the verify report); the others were
  judged by a skim only and are read again when each wave's aims are compared.

## 9. «من مقاصد السورة» of «المختصر في التفسير» (CNT-05, LIC-33) — follow new versions

- **Before each release: check QuranEnc for a new version** of «المختصر في تفسير القرآن الكريم»
  (`https://quranenc.com/ar/browse/arabic_mokhtasar`; ours is V1.0.0, updated 15/02/2017, collected 2026-12-24). Its terms
  ask that new versions be followed. A new version: download the 114 pages again into `data/source/mokhtasar/aims.json`
  (cut by script, never typed), read what changed, set `PIN` in `tools/lib/sura-info.mjs` (version, sha256) and the
  sha256 in `tests/unit/sura-info.test.mjs`, then `node tools/import-sura-info.mjs`. The tool fails until the pin moves.
- A remark on a line goes to QuranEnc (their terms), never into our copy.
- Deferred by the owner, 2026-12-24: reasons of revelation («بلاش أسباب النزول دلوقتي» — the research is in the appendix
  of `docs/plans/2026-12-24-sura-intro.md`), and any permission request, to مركز تفسير or others («لأ، مش دلوقتي»).
- Answered by the owner with pictures, 2026-12-24: «الاتنين» (both lines stay, «المختصر» then al-Biqa'i) and «كمان صفحة
  «عن السورة»» (a page of its own too, from «المصحف» and the player — to be planned, not built). Production, the same day:
  «اه اللي عالتجربة هنزله عالموقع الرسمي لما نجهز» — the lines go to production with the rest, on QuranEnc's published terms, when he
  says «انشر»; no separate permission request. Still his to answer: the facts line.
- Done 2026-12-24: the outline files no longer carry `aim`; al-Biqa'i's sentence ships in `data/sura-info.json` only,
  and its checker (`checkAims`) is in `tools/lib/sura-info.mjs`. A correction to a sentence goes into
  `data/source/outlines/aims-biqai.json`, then `node tools/import-sura-info.mjs`.
- «التفسير الميسر» (LIC-24): the stray «110» at the end of 4:86 was removed from the stored source at the owner's word
  (2026-12-24, «شيل الرقم مش فارقة») — the one hand correction of an import artefact. A new download of the source
  would bring it back: the importer then fails on it (a commentary ending in digits) until it is removed again.

## 10. The sharh of «المقدمة الجزرية» (CNT-06) — content to add or settle later

Listed 2026-12-25 after the reviewer and the tester of step 4. The sharh is ours and «لم يُراجَع بعد»; nothing below is
changed without a cited page and a second reader (CNT-02), and the five open points are the owner's (or his shaykh's).

- **Hafs's exceptions are not mentioned** in the sharh of abyat 66–67 (النون الساكنة والتنوين), nor in the Tuhfa's
  matching abyat: الإظهار in «يس والقرآن» and «ن والقلم», and the سكت in «من راق». To be added from a cited page, with
  a second check, in both poems together (the verses as references, never typed).
- **Four words of the poem have no gloss** in their bayt's explanation: «مسجلا» (72), «لزم» (66), «عنونوا» (67),
  «أخذا» (68).
- **Five open points for the owner** — the wording now shown, to confirm or correct:
  - Bayt 46 («نخلقكم»: whether the complete idgham is the only reading for Hafs): «في «أَحَطتُ» و«بَسَطتَ» تُدغم الطاء في التاء إدغامًا ناقصًا، فيبقى إطباق الطاء ظاهرًا. أما «نَخْلُقكُّم» فذكر الناظم فيها خلافًا: أن تُدغم القاف في الكاف إدغامًا كاملًا، أو إبقاء صفة استعلاء القاف. والإدغام الكامل هو المقدَّم، ونصّ بعض الشرّاح على أنه وحده المقروء به لحفص من طريق الشاطبية.»
  - Bayt 43 (the two ways of the ra of «فرق», and which comes first; the waqf on it): «في راء «فِرْقٍ» وجهان صحيحان: التفخيم لأن بعدها القاف وهي حرف استعلاء، والترقيق لأن القاف مكسورة فضعف استعلاؤها؛ والترقيق هو المقدَّم في الأداء. ثم يأمر بإخفاء تكرير الراء، وخاصة المشددة، ومعناه ألّا يرتعد طرف اللسان بها فتصير أكثر من راء.»
  - Bayt 19 (what leaves the khayshum: the letters or the ghunna alone): «من بين الشفتين تخرج الواو غير المدية بانفتاحهما، والباء والميم بانطباقهما، وهذه الثلاثة مع الفاء تسمى الشفوية. والمخرج السابع عشر: الخيشوم، وهو الخرق الممتد من الأنف إلى داخل الفم، ومنه تخرج الغنة، وهي صوت في النون والميم. وذكر الناظم في كتابه «النشر» أن مخرج النون والميم الساكنتين يتحول إلى الخيشوم عند الإخفاء والإدغام بغنة، ورجّح صاحب «هداية القاري» أن الذي يخرج منه هو صوت الغنة وحده.»
  - Bayt 27 (the ruling on the hidden mistake (اللحن الخفي)): «يقرر الناظم أن العمل بالتجويد عند القراءة واجب لازم، وأن من قدر على تصحيح تلاوته للقرآن ولم يصححها فهو آثم. وقد بيّن في كتابه «النشر» أن المعذور هو من عجز لسانه عن النطق الصحيح أو لم يجد معلّمًا. ويذكر أهل العلم أن تعليم أحكام التجويد فرض كفاية، وأن العمل به عند القراءة فرض عين. ولهم في الخطأ الخفي الذي يخالف قواعد التجويد وحدها، كترك الغنة، قولان: التحريم والكراهة.»
  - Bayt 62 (the length of the ghunna): «يأمر بإظهار الغنة في النون المشددة والميم المشددة، في وسط الكلمة أو آخرها. والغنة صوت يخرج من الخيشوم، ومقدارها حركتان. ثم بدأ بأحكام الميم الساكنة بقوله «وَأَخْفِيَنْ»، وتمام الكلام في البيت التالي.»
