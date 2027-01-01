# خيركم من تعلّمه — standing rules for anyone working on this repo

Read `docs/REQUIREMENTS.md` (the requirements) and `docs/LEARNING-PLAN.md` (the roadmap) first. How we work is written
as skills in `.claude/skills/`: `khayrukum-dev-workflow` (rules, Claude pages first, testing, one push), 
`quran-content-from-sources` (Quran and Tuhfa content), `quran-speech-pipeline` (recitation audio and the voice check).

Standing requirements from the owner — they apply to every change:

1. **Interactive, fast, smooth, seamless** (NFR-FEEL, §7.0). Update the UI first and save after; no layout
   jumps; the next question comes into view; no dead ends; nothing the reader did is ever lost. Check every
   feature against §7.0 at phone width before it ships. The reader must understand the site's map (NFR-FEEL-09: hub
   ordered by task, one name per thing, related pages linked); a separate review agent checks usability before a
   release (NFR-FEEL-10). The map is in README.md.
   Pages of the same kind («المصحف» and every matn's page; the exams; the players) behave the same — same gesture,
   same layout rule; change one, change the others in the same piece of work or record the exception (NFR-FEEL-11,
   owner 2026-12-27: «خليك دايما كونسيستنت»).
2. **Everything works offline.**
3. **All user-facing text is Modern Standard Arabic (فصحى)**, never dialect.
4. **Quran text only from Tanzil** (`data/source/`), referenced by `[[q:sura:aya:words]]`, never typed by hand.
   Content written by us (titles, tips, summaries) is marked as ours until reviewed.
   Two exceptions, both the King Fahd Complex's fonts:
   (a) (owner decision, 2026-12-06: «خط المجمع في المصحف بس») the page «المصحف» draws each page in the Complex's page
   fonts, and every word of it is checked by `tools/mushaf/import_site.py` to stand for a Tanzil word.
   (b) (owner decision, 2026-12-27, after «مش عايز اضبط حاجة مانيوال .. عايز خط جاهز متراجع»: «أ») every other page
   draws the Tanzil text in the Complex's «KFGQPC HAFS Uthmanic Script» font, on the trial until he says «انشر». At
   display time only, one function (`toHafs`, `core/refs.js`, DATA-69) shows some of Tanzil's signs by the code that
   font draws correctly and leaves out the tatweel under a dagger alef, as the Complex's own text does; its exact
   inverse is tested over all 6,236 verses. Stored text, references, word indexes, timings, what a recitation is
   compared with, search and copy stay Tanzil's characters. The mapped characters are never shown in another font,
   nor Tanzil's own in this one (`core/qfont.js`): where the font file fails or is late, the page view keeps «Amiri
   Quran» with Tanzil's characters. A phone's own «مشاركة» / «بحث» on a selection gets the drawn characters (NFR-A11Y-11).
5. **No audio is committed or published** before the reciter's written permission (الشيخ أحمد مهدي).
   The owner's own trial address (`trial.khayrukum.pages.dev`, DEP-11) may carry it; production and Git may not
   (owner decision, 2026-11-30).
6. Mutashabihat: the references are «درة التنزيل وغرة التأويل» (الخطيب الإسكافي) and «البرهان في توجيه متشابه
   القرآن» (الكرماني) (owner decision, 2026-12-05: «خد أشهر ٢»). Which verses resemble each other is computed from the
   Tanzil text; what tells them apart is taken from these two books and cited. Topic drills still wait for a verified
   source (owner decision, 2026-11-11).
7. The GitHub account has been suspended by spam detection three times: batch changes and push / deploy once
   per piece of work, not after every edit.
8. The owner tries changes on the Claude pages first. They are collected in `docs/SYNC-QUEUE.md` and ported to
   the site in one batch every two days (owner decision, 2026-11-24).
   The two-day batch ended on 2027-01-01 (owner: «الغي التاسك خلاص ملهاش لزمة»): nothing is ported on a schedule.
   What is built on the site is **not** ported back to the Claude pages (owner decision, 2026-12-26: «مش لازم تنقل
   حاجة لصفحات كلود»): the site is where a feature lives, and no work waits for the Claude pages to have it.
9. A pull request opened by Claude is reviewed by a separate review agent before Claude merges it; the owner is
   not asked to merge. Releases, making audio public and anything that costs money stay the owner's decisions
   (owner decision, 2026-11-30).
10. Features are built by the agent team in `.claude/agents/` (owner, 2026-12-22): a planner (Fable) plans in
   `docs/plans/`, a developer builds step by step, a tester tests each step, a reviewer reviews before a push. How:
   `.claude/skills/khayrukum-dev-workflow/SKILL.md`.
