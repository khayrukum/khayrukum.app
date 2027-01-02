# Sync queue: Claude pages → website

The group uses the Claude pages every day («خيركم من تعلّمه», artifact `GUyktQgr4bAu91SCZ2dvhb`), and the owner
tries new ideas there first. **The two-day batch ended on 2027-01-01** (owner: «الغي التاسك خلاص ملهاش لزمة»): nothing
is ported on a schedule; what follows is how it was done until then. Owner decision (2026-11-24): changes made on the Claude pages are **collected here
and ported to the site in one batch every two days** (one push, one trial deploy: see CLAUDE.md rule 7).

How a batch is done: port every item under *Pending*, give it requirement IDs in `REQUIREMENTS.md`, add or update
tests, run `npm test`, look at the pages at phone width, push once, redeploy the trial site once, then move the
items to *Done* with the commit hash.

## Pending

1. **Seeing the whole matn and the mushaf** (owner note 2026-11-30, «لسه مش عارف ازاي»): «نص المدى» (MAT-05) was the
   first simple form; removed 2026-12-23 (RNG-46) — the range is read in «وضع العرض» and «المصحف» (MSH-13). A fuller reader (the mushaf by page, the whole poem) is to be designed with the owner; the
   adapter contract leaves room for it (`docs/MATERIALS.md`).
1b. **«اختبار أي مدى», what is left** (QZ-01…14 are on the site: the whole Quran by rub', page, sura or juz', the Baqarah exams' questions, grades, drills, voice check and reciter's answer inside it, their cards off the home page): today's pages of the plan, the review asking by verse and «كمّل من حيث وقفت» are on the site too (QZ-15…17, a1aa9bb, 2026-12-12). Written content, rub' by rub' (CLAUDE.md rules 4 and 6): al-Baqarah 142–286 has its outlines (ours, not reviewed) and the look-alikes of the two books since 2026-12-09 (EX-41), waiting for the owner's review in `/admin/`; next, Al 'Imran onwards the same way (the books' text is kept outside Git, in the session's scratch folder or fetched again), and topic ends / repeated words / mid-verse / chains for al-Baqarah after 141. **«قبل أن تبدأ» now (2026-12-24, on `v1`, not pushed yet):** outlines for all 114 suras (313 sections, 2,766 items) — al-Baqarah (all 20 rub's) and the other 113 written from «التفسير الميسر», each batch read by a content checker that did not write it and corrected — ours, not reviewed, all waiting for the owner's review (CNT-03, `CONTENT-TODO.md` §8); the two aim lines for all 114 suras, outlines or not — «من مقاصد السورة» of «المختصر في التفسير» with its credit, then al-Biqa'i's sentence (QZ-21, `data/sura-info.json`; owner: «الاتنين»). The page «عن السورة» (SUR-01…06) shows a sura's outline too. Next: the owner's review of the outlines. Production (owner 2026-12-24: «اه اللي عالتجربة هنزله عالموقع الرسمي لما نجهز»): the lines of «المختصر» go with the rest, on QuranEnc's published terms, when he says «انشر». The Claude pages do not have this page.
1c. **The random exam over the whole mushaf, on the Claude pages** (owner 2026-12-25 on the trial site: «فين باقي المصحف؟ ليه
   بقرة بس؟»; decision D6: the site first). The site has it (RND-14…18): one chip «القرآن الكريم», the span chosen by
   rub', page, sura or juz', three kinds of question made from any verse. The Claude pages' `random.html` still holds
   Al-Baqarah and the Tuhfa, and they have no «اختبار أي مدى»: giving it the same picker needs the whole Tanzil text and
   `next-prompts.json` in the artifact (about 1.5 MB raw — size and load to be measured there first; `random.html` and
   `qtext.js` were not read for this work). Also on the site only: the rounds of «اختبار أي مدى» come shuffled, with
   «عشوائي / بالترتيب» (QZ-22). **Closed, not to be done** (owner 2026-12-26: «مش لازم تنقل حاجة لصفحات كلود») — the same for the Jazariyya (text, sharh, exam) and for anything else built on the site: nothing is ported to the Claude pages.

2. **Reviewed text of «دعاء ختم القرآن»** for the reading view (RNG-17 shows the title only).

3. **Slow connections, the rest** (from the Claude pages): fetching the next part ~45 s ahead and retrying a failed
   load five times. The site already warms the next file and falls back to a blob (AUD-06/11). The audio is now on
   the trial address: waits for the owner to try it on a slow connection.
4. **History kept on the Claude account** (2026-11-29, Claude pages only): Chrome and Safari on iPhone forget what a
   page inside claude.ai stores. Nothing to port: the site stores on the device (IndexedDB) as a first-party page.

## Done

- **Batch of 2026-12-14**: nothing changed on the Claude pages since 2026-12-06 and nothing pending can be ported without the owner. The `ci` workflow on v1 failed on every push since 2026-12-12 evening, mostly in QZ-13 c (`quiz-voice.test.mjs`): it took the first card of a shuffled deck, whose next verse was sometimes shorter than three words. The test now picks a card that fits.

| Date | Item | Commit |
|---|---|---|
| 2026-12-09 | Owner: «اه كمل» — al-Baqarah 142–286: outlines of rub's 9–20 (ours, not reviewed) and 23 look-alike questions from al-Kirmani and al-Iskafi, as exams 5–10 without cards, shown in «اختبار أي مدى» (EX-41). Site only | (this commit) |
| 2026-12-09 | Owner: «يلا» — the voice check and the reciter's answer on «اختبار أي مدى» (QZ-13); the Baqarah exams' cards leave the home page, their addresses still open (QZ-14) | a3c5150 |
| 2026-12-09 | «اختبار أي مدى» takes in the exams: their written questions and outlines with their grades (QZ-11, 4a2445a) and their drills over any span (QZ-12). The empty page after leaving a playing range on iPhone: the cause was a write begun on `pagehide` (DATA-54, 3c872df), confirmed by the owner | 6fb2d1c |
| 2026-12-08 | Owner: «نغطي كل اجزاء القرءان … بالجزء و بالسورة و بالصفحة و بالربع» — «اختبار أي مدى» `/quiz/`: any span of the whole Quran by rub', page, sura or juz'; «أكمل بعد الآية» with a prompt that occurs once in the Quran, first letters, hiding; grades kept on the verse (QZ-01…10). Site only | b4a4fec |
| 2026-12-08 | Owner: «نكمل الامتحانات ونقسمها بالربع» — each exam one rub' at a time, grades shared with the whole exam (EX-40). On the site first; the Claude exam pages still show two rub's together | 201bea2 |
| 2026-12-08 | Owner: «ليه الموديل في التسميع مش بيظهر كلمة كلمة و التصحيح بياخد وقت طويل» — a recitation is heard piece by piece while it goes on, the words recited so far are marked at once, a whole page gets the second opinion (REC-08). Site only: the Claude pages have no voice check | d389918 |
| 2026-12-08 | Two-day batch: suras 95 and 97 no longer keep the basmala in verse 1 (DATA-62); the word times of part 61 measured again. The Claude pages are unchanged since version 89, all of it ported on 2026-12-06 | 4a87f1f |
| 2026-12-07 | Owner on the trial site: the range goes on in «المصحف» («تابِع في المصحف», MSH-13); leaving a playing page no longer leaves the home page empty (AUD-48, to be confirmed on his iPhone); the admin page, the owner's verdicts on verse starts and the end-of-verse trim (ADM-01…08, AUD-46/47) | 3d34d44 |
| 2026-12-06 | Recitation parts 21–34 (owner upload), part 20 through Al-Anfal 44, tafsir of suras 9–19, the precache keeps only the core suras (PLN-20a, AUD-45); car display: the range's clock and a steady picture (AUD-43/44) | (this commit) |
| 2026-12-06 | Owner on the trial site: the dash replaces the middle dot everywhere (GEN-03a; Claude pages v88 too); «ملء الشاشة» of «المصحف» and «متن تحفة الأطفال» is the whole screen; the mushaf's note moves to «عن التطبيق»; two more book look-alike questions and three corrected tips (also on the Claude pages; the random exam there now holds the 20 book questions); production fetches the mushaf fonts (LIC-25) | (this commit) |
| 2026-12-06 | «المصحف» `/mushaf/` ahead of the batch (owner: «مودتش كل حاجة هناك ليه؟ فين المصحف»; Claude pages v76–85): the newer Madinah print in the KFGQPC page fonts, two facing pages, sura name in its frame, rub' notes, sura / juz' / page, a verse marked, the plan's strength (MSH-01…12); `meta.json` pages moved to the newer print; fonts outside Git, fetched by the trial deploy; rule 4 exception recorded in CLAUDE.md. Production waits for the fonts' terms (OWNER-10) | (this commit) |
| 2026-12-06 | «متن تحفة الأطفال» `/matn/` ahead of the batch (owner: «ودي عالسايت شكلها كده تمام»; Claude pages v86–87, `matn.html`): the poem as a plain book in fixed pages, every bayt the same width, the number at the right, an ornament between the hemistichs, the explanation under a tapped bayt (MTN-01…08) | (this commit) |
| 2026-12-05 | «خطة الحفظ» on the site ahead of the batch (owner: «ضيف كمان التسميع في الموقع»): new / near / far review per page, the voice check of a whole page (PLN-01…24); «خطة تثبيت البقرة» retired; every sura's text; the reading view marks no word before it is heard (Claude pages v73–74) | 091106b |
| 2026-12-05 | Independent review fixes (owner answers of the same day): unique prompts, distinct order cards, the call question, sharh 12/43/57 and quotes from the sources, ours/unreviewed marking, durable cache for read-once files, requirements — Claude pages version 67 the same day | b3c3c15 |
| 2026-12-04 | «الشرح» of the Tuhfa in «وضع العرض» (STG-35), on the owner's word «ودي كله عالسايت كمان» before the batch; still ours and not reviewed | (this commit) |
| 2026-12-04 | Voice recitation check (REC-01…07) on the trial address with the real model: exam and random exam, tap to change a mark, the «second opinion» for unclear reading, the answer in the reciter's voice; the Tuhfa waits (REC-06, measured 2026-12-03) | a700769 |
| 2026-11-24 | Parts 60 and 61 of the recitation (An-Nazi'at … An-Nas): timings, cues, sura files 79–114 | 7ce34c4 |
| 2026-11-24 | Alignment tools kept in the repo (`tools/audio/align/`) | 7ce34c4 |
| 2026-11-24 | `meta.json` no longer carries the sentinel 115th sura row | 7ce34c4 |
| 2026-11-25 | Phrase cues start at the real first word of each chunk (175 of 1981 moved; reported on Al-Anbiya 18) | 3a94a7e |
| 2026-11-26 | Unit «بالسورة» (RNG-15) | a55386d |
| 2026-11-26 | Closed loop «من» after «إلى» (RNG-16) | a55386d |
| 2026-11-26 | «دعاء ختم القرآن» as an item of its own (RNG-17, AUD-37) | a55386d |
| 2026-11-26 | «آخر ما استمعت إليه», «المدى السابق / التالي» (RNG-18/19); the last selection was already restored (RNG-10) | a55386d |
| 2026-11-26 | Reading view: largest type that fits, floating controls (STG-23/24) | a55386d |
| 2026-11-26 | Checked, no change needed on the site: title during a basmala (already the sura it opens); «التالي» while paused (the site seeks 0.1 s before the verse and shows it); the player follows the element's own play / pause events (`core/audio.js`) | — |
| 2026-11-26 | Claude pages only (nothing to port): Uthmani text in the exams, Tuhfa exam inside the hub | — |
| 2026-11-28 | Reading view: a tap hides the controls at once, also when paused (STG-25); the smaller floating controls were already STG-24 | aa387a2 |
| 2026-11-28 | Reading view: sideways swipe to the next / previous verse or bayt (STG-26) | aa387a2 |
| 2026-11-28 | Reading view: long verses scroll and follow the recited phrase instead of paging (STG-27, replaces STG-05) | aa387a2 |
| 2026-11-28 | Reading view: «تسميع» blur (STG-28) | aa387a2 |
| 2026-11-28 | Reading view: a pause mark stays with its word (STG-29; reported on Al-Anbiya 24) | aa387a2 |
| 2026-11-28 | The player comes into view after «إلى» or a recent range (RNG-20) | aa387a2 |
| 2026-11-29 | «التفسير الميسر» under the verse (STG-30, TAF-01/02, LIC-24; owner: keep the 7 quoted passages as in the source) | 56506b4 |
| 2026-11-29 | «…/range/?resume=1» opens on the last range with one large ▶ (RNG-22, STG-31) | 56506b4 |
| 2026-11-29 | Next / previous during a pending jump (RNG-21) | 56506b4 |
| 2026-11-29 | Stale position after a file change (AUD-38) and the slow-connection notice (AUD-39); car ⏭ ⏮ were already there (`audio.setNav`) | 56506b4 |
| 2026-11-29 | Recitation as MP3 with equal loudness, closing formula cut, end of part 07 fixed; timings and manifest regenerated | 56506b4 |
| 2026-11-29 | OWNER-9 decided: the recitation is published with the site, files outside Git (LIC-23, AUD-42, DEP-10) | 56506b4 |
| 2026-11-30 | One listening page for every material: Quran and Tuhfa share «الاستماع والتكرار», `/listen/` redirects, «نص المدى» (MAT-01…05; owner: «تتدمج وتختفي») | f12c3bd |
| 2026-11-30 | Review of the one listening page on the released build: the Tuhfa is listed and its text readable without audio (MAT-06), headings in «نص المدى», tafsir of Al-Ma'ida | bfe7cb8 |
| 2026-11-30 | Word highlight in the reading view (STG-32), pause marks beside their word (STG-33), trial deployment with every recitation (DEP-11) | 5736957 |
| 2026-12-02 | Hosting the recitation: Cloudflare (production by the other session; trial address with every recitation, DEP-11). Two-day batch: nothing else to port, the Claude pages unchanged since 2026-11-29 | 5736957 |
| 2026-12-10 | Two-day batch: the Claude pages unchanged since 2026-12-06 (nothing to port). Made on the site since 2026-12-08 and already on the trial address: EX-41 reviewed twice (tips b21, b42 corrected, views attributed, outlines reworded, stable question numbers), REC-09 (the recitation ends by itself), REC-10 (a way out of a microphone that does not open), REC-11 (the result folds), REC-12 (the page follows the recitation), the random exam draws before it saves. Left in item 1b for the owner's word on their shape: today's rub's from the plan, due questions by verse, «كمّل من حيث وقفت» | 7f6ba72 |
| 2026-12-12 | Two-day batch: the Claude pages unchanged since 2026-12-06 (nothing to port). Made on the site since 2026-12-10 and already on the trial address: MSH-14/14a (the word heard marked in «المصحف»), MSH-15 (the tafsir of a verse, all 114 suras), FRE-01…06 («التسميع الحر», reviewed twice), REC-13 (the microphone on the iPhone), NFR-PERF-03 raised to 150 KB by the owner. On `v1` only: two e2e tests corrected (CI green again). Still waiting for the owner's word: the three features of item 1b; whether the first verse of a free recitation is kept; PR #15 (the collaborator's bench tools) | 4e13c29 |
