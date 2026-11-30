# Sync queue: Claude pages → website

The group uses the Claude pages every day («خيركم من تعلّمه», artifact `GUyktQgr4bAu91SCZ2dvhb`), and the owner
tries new ideas there first. Owner decision (2026-11-24): changes made on the Claude pages are **collected here
and ported to the site in one batch every two days** (one push, one trial deploy: see CLAUDE.md rule 7).

How a batch is done: port every item under *Pending*, give it requirement IDs in `REQUIREMENTS.md`, add or update
tests, run `npm test`, look at the pages at phone width, push once, redeploy the trial site once, then move the
items to *Done* with the commit hash.

## Pending

1. **Seeing the whole matn and the mushaf** (owner note 2026-11-30, «لسه مش عارف ازاي»): «نص المدى» (MAT-05) is the
   first simple form. A fuller reader (the mushaf by page, the whole poem) is to be designed with the owner; the
   adapter contract leaves room for it (`docs/MATERIALS.md`).
2. **Reviewed text of «دعاء ختم القرآن»** for the reading view (RNG-17 shows the title only).

3. **Hosting the recitation** (owner decision 2026-11-29: Cloudflare, not GitHub): everything is ready on the
   repository side (`npm run build:site`, `hosting.json`); the owner sets up Cloudflare Pages and the storage for
   the twelve MP3 parts, then `hosting.json` gets the folder URL. Until then the trial site has no audio.
4. **Slow connections, the rest** (from the Claude pages): fetching the next part ~45 s ahead and retrying a failed
   load five times. The site already warms the next file and falls back to a blob (AUD-06/11); look again once the
   audio is hosted and can be tried on a phone.
5. **Voice recitation check** (owner request 2026-11-29): a trial on the site with a Quran speech model in the
   browser (Al-Fatiha first).

6. **Highlight the word, not the phrase** (2026-11-29, on the Claude pages; owner request): in the reading view only
   the word being said is marked, for the Quran and for the Tuhfa (whose bayt is now rendered word by word). There
   are no word timings: the time of a phrase (cue → pause before the next cue; for a bayt its start → end) is shared
   among its words by length (letters, more for a madd sign and a shadda). «تسميع» still reveals by phrase. Port to
   `core/stage.js` / `range-logic.js` (`phraseAt` → word) once the owner has judged the accuracy by ear.
7. **History kept on the Claude account** (2026-11-29, Claude pages only): Chrome and Safari on iPhone forget what a
   page inside claude.ai stores. Nothing to port: the site stores on the device (IndexedDB) as a first-party page.

## Done

| Date | Item | Commit |
|---|---|---|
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
