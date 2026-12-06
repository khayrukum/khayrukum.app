# Sync queue: Claude pages → website

The group uses the Claude pages every day («خيركم من تعلّمه», artifact `GUyktQgr4bAu91SCZ2dvhb`), and the owner
tries new ideas there first. Owner decision (2026-11-24): changes made on the Claude pages are **collected here
and ported to the site in one batch every two days** (one push, one trial deploy: see CLAUDE.md rule 7).

How a batch is done: port every item under *Pending*, give it requirement IDs in `REQUIREMENTS.md`, add or update
tests, run `npm test`, look at the pages at phone width, push once, redeploy the trial site once, then move the
items to *Done* with the commit hash.

## Pending

0. **«المصحف»: Madinah mushaf, two facing pages** (owner 2026-12-06: «عايزه يبقى مصحف المدينة و على صفحتين عشان الذاكرة
   البصرية تميز الوجه اليمين من اليسار»; Claude pages v76, `mushaf.html`): 15 lines per page from the Madinah layout
   (`tools/mushaf/build_layout.py`, old 1405 print by default, the newer print selectable — they differ on 25 page
   starts and most line breaks), the words from Tanzil, the odd page on the right; on a phone one page at a time with
   its binding edge and «الوجه الأيمن/الأيسر»; swipe right goes forward; sura / juz' / page; a tap marks a verse; the
   plan's strength badge. Owner 2026-12-06: his mushaf is the newer print (page 121 starts at المائدة ٧٨), so it is the
   default (v77), and the plan's page table follows it (25 page starts differ from `meta.json`, which is the old print):
   on the site, `meta.json` pages (plan, exam page ranges «ص ٢–٧») must move to the newer print with the port.
   Owner the same day («الشكل مختلف عن شكل المصحف الحقيقي و الخط مختلف», then chose «خط المجمع في المصحف بس»): v81 draws
   the pages in the KFGQPC page fonts (QPC v2, one font per page, `tools/mushaf/build_qpc.py`; every word is checked
   to stand for a Tanzil word), the sura name in its frame with «آياتها» and «ترتيبها», the rub' / hizb note in the
   margin beside the print's ۞. This is an owner-approved exception to rule 4 for this view only — record it in
   CLAUDE.md with the port. For the site: ~96 MB of page fonts must be fetched per page and kept once read (not
   precached), and the fonts' licence (King Fahd Complex) must be recorded under LIC before a public release.
0a. **«متن تحفة الأطفال» in the same book** (owner 2026-12-06: «حط التحفة كمان»; Claude pages v86, `matn.html`): the
   61 abyat from `abyat.json` on six fixed pages of thirteen rows (chapter bands, each bayt in two hemistichs with its
   number), two facing pages / one page with its edge like «المصحف», full screen, swipe, chapter select; a tap on a
   bayt shows its «الشرح» (ours, not reviewed) under the spread; `#b=N` opens on a bayt. Port with item 0.
   Owner the same day («مش لازم تبقى على شكل المصحف و خلي كل الأبيات قد بعض و رقم البيت … عاليمين و في النص شكل ما»;
   v87): a plain book (no mushaf frame), the number at the right edge, both hemistichs stretched to the same width at
   one type size for the whole poem (the few longest set slightly smaller), a small ornament between them.
0b. **Bug found 2026-12-06: suras 95 and 97 keep the basmala in verse 1** on the site: Tanzil writes it «بِّسْمِ» (with
   the shadda of idgham) there, and `import-tanzil.mjs` only strips the exact basmala of 1:1. The word timings of
   95:1 and 97:1 (m61) were aligned with it, so the fix must shift them (drop words 1–4, renumber).

1. **Seeing the whole matn and the mushaf** (owner note 2026-11-30, «لسه مش عارف ازاي»): «نص المدى» (MAT-05) is the
   first simple form. A fuller reader (the mushaf by page, the whole poem) is to be designed with the owner; the
   adapter contract leaves room for it (`docs/MATERIALS.md`).
2. **Reviewed text of «دعاء ختم القرآن»** for the reading view (RNG-17 shows the title only).

3. **Slow connections, the rest** (from the Claude pages): fetching the next part ~45 s ahead and retrying a failed
   load five times. The site already warms the next file and falls back to a blob (AUD-06/11). The audio is now on
   the trial address: waits for the owner to try it on a slow connection.
4. **History kept on the Claude account** (2026-11-29, Claude pages only): Chrome and Safari on iPhone forget what a
   page inside claude.ai stores. Nothing to port: the site stores on the device (IndexedDB) as a first-party page.

## Done

| Date | Item | Commit |
|---|---|---|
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
