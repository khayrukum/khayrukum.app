---
name: "quran-content-from-sources"
description: "Use when writing or checking Quran or Tuhfa content (questions, explanations, examples, tajweed notes) for the khayrukum app: draw every Quran word from Tanzil, verify at scale, mark our own text."
---

# Quran and Tuhfa content from sources

## Sources
- Quran: Tanzil Uthmani text, `data/source/quran-uthmani.txt` (`sura|aya|text`, basmala prefixed to verse 1 except 1 and 9 is not part of the verse). Loader: `tests/lib/tanzil.mjs` (`loadTanzil`, `resolve(ref)`).
- Tuhfa: `site/data/tuhfa/abyat.json` (owner-checked text); never re-spell it.
- Tafsir: التفسير الميسر, imported verbatim (`tools/import-tafsir.mjs`).
- Tajweed explanations: ours unless taken from a named book. The owner's reference: «شرح تحفة الأطفال للمبتدئين» (جمال القرش) — cite page when used. Conventions: Hafs ʿan ʿĀṣim via ash-Shāṭibiyya (munfaṣil 4 or 5; muttaṣil 4 or 5, 6 when stopping on a final hamza; badal 2; lāzim 6; ʿayn of كهيعص/حم عسق 4 or 6).
- Mutashabihat (CLAUDE.md rule 6): which verses resemble each other is computed from Tanzil; how to tell them apart comes from «درة التنزيل» (الإسكافي، shamela book 1340) and «البرهان» (الكرماني، shamela book 3580, Baqarah = pages 4–25), cited by book and page. Their text is fetched by the `books-fetch` workflow (push to branch `books`; artifact `books`: `kirmani.json`, `iskafi.json`) and never committed.

## Never type Quran or poem text
- Questions reference words as `[[q:sura:aya:from-to]]` / `s:a:-k` (last k words, pause marks not counted).
- Free text that quotes the Quran or the poem uses tokens resolved by a tool: `«[[q:2:62|من]]»`, `«[[t:56|حي طاهر]]»` (plain spelling; the importer substitutes the exact Tanzil/poem words). `tools/import-tuhfa-sharh.mjs` does this and fails on a diacritized «…» quotation that matches the poem or the example verse but was typed by hand.
- Examples are written as `[verse, words in plain spelling, what to notice]`; the importer finds the words in that verse (any sura, from the full Tanzil file), fails if not found exactly once, and writes `ref` plus the exact words `w` (pause signs between words kept). A unit test compares `w` with Tanzil.
- Pronunciation guides of opening letters («ألِفْ لَامْ مِيمْ») are ours and may be diacritized.

## Checks to run at scale (scripts, not eyes)
- Every ref resolves (`tests/unit/quran-integrity.test.mjs`).
- EX-31: the prompt of «أكمل بعد الآية» / «نهاية الموضوع» / «الصفحات» occurs once in the whole Quran (compared without diacritics, hamza seats and ta marbuta folded). Lengthen backwards inside the verse, then into the previous verse (`[{ref: prev:-j, dots:'before'}, {ref: verse}]`) when a whole verse repeats (2:134 = 2:141). The same text must be ported to the Claude exam pages (their prompts are literal strings `p:'… text'` and random.html's `DATA` JSON — match by source exam, old text and answer verse, since identical old texts exist).
- EX-32: «رتّب الآيات» cards show ≥6 opening words, more until no two read the same (2:68–70 share six).
- Claims like «وردت N مرات», chains, page/rub' boundaries: recompute from Tanzil and `meta.json`.

## Marking and review
- Content we write carries `by: ours, review: unreviewed` and shows «من إعداد الموقع · لم يُراجَع بعد» (exam summary, every tip, the sharh header) — CNT-01.
- Doubtful tajweed points go to the owner as short multiple-choice questions before any change; he answers from his shaykh or book. Record his decision and date in the source note.
## Outlines of «قبل أن تبدأ» (CNT-03, plan `docs/plans/2026-12-23-outlines.md`)
- Source: `data/source/outlines/NNN.json`, `basis: "muyassar"`; sections are the sura's pieces between rub' starts (`meta.json` `rubs`); items tile each section.
- Read the passage in `site/data/tafsir/muyassar/NNN.json` and the verses in `site/data/quran/NNN.json`. Say **what the verses are about**, in a few words of our own, in فصحى: a landmark for a memoriser, not a tafsir — no rulings, no reasons of revelation, no names or events «الميسر» does not state for those verses. Never copy its wording (LIC-24). The tool fails on four words in a row of «الميسر»'s text of the item's verses (since 2026-12-23: the pilot's checker found four); say it in other words, not by dropping or swapping one word.
- No Quran words typed: the tool fails on four in a row; avoid three in a row too (scan each item against `haystack()` of `tools/lib/outlines.mjs` for its verses, as the pilot did). Common traps: «خير أمة أخرجت للناس», «كل نفس ذائقة الموت», «وما محمد إلا رسول», two verses joined («في البلاد» + «متاع قليل»). No `[[q:…]]` in the first pass.
- A boundary falls where the subject changes; a rub' start is always one. Titles (40 characters at most) name the section's two or three subjects; a sura of one section has none (its name heads it).
- Nothing about look-alikes (CLAUDE.md rule 6). Do not write or touch `aim`: it comes from `aims-biqai.json` (CNT-04).
- Grain (owner 2026-12-23, Q4 «A مفصّل»): an item every two to three verses, as the pilot (suras 1, 3, 78, 103–114).
- Run `node tools/write-outlines.mjs --check` (and without `--check` to write `site/data/outlines/`); hand over the files, not a commit.
