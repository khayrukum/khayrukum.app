# Materials — how «الاستماع والتكرار» is extended (MAT-01…05)

The listening page (`site/assets/js/pages/range.js`) knows nothing about verses or abyat. Everything it plays is a
**material**: a Quran recitation, a recited poem (متن), and whatever comes later. A material is described by data and
served to the page by one **adapter** per collection *type*.

## Adding something

| What | What to do |
|---|---|
| Another recitation of the Quran (another reciter, more parts) | Data only: a collection of `type: "quran"` in `site/data/audio/index.json` with its manifest (items = part files, `segments` = verse starts and cues). No code. |
| Another poem (MAT-08: a poem is data) | Data only, no code. Its text: `data/source/poems/<id>/poem.json` (names, edition, chapters) and `matn.json` (the abyat of one named edition), `sharh.json` if it has one (a large one: `sharhPrecache: false` on the poem's line keeps it out of the precache, read when its matn opens and kept, OFF-05b) → `node tools/import-poem.mjs <id>`, `node tools/import-poem-sharh.mjs <id>` → one line in `site/data/poems.json`. That gives its matn page `matn/?m=<id>` and its text on the listening page. An exam (EX-43): `data/source/poems/<id>/exam/exam.json` (the rounds, the rules of the three generated ones) and one file per written round (`docs/POEM-EXAM-WRITERS.md`) → `node tools/import-poem-exam.mjs <id>` writes `site/data/exams/<id>.json`; an index entry `kind: "poem", poem: "<id>", range: [1, N]` and `exam: true` on the poem's line (its bayt refs are `m:<id>:N`). That gives the hub's exam card, the link from the matn, «سجلي» under its name and its family in the random exam (RND-12). A recitation by chapters: a collection `{ id: "<id>", type: "poem" }` (items `chapter:N`, `segments[bayt] = [chapter index, start, end]`) — never before the reciter's written permission. Details: DATA-67 in `docs/REQUIREMENTS.md`. |

**The poems today.** «تحفة الأطفال» (`tuhfa`: text, sharh, exam, recitation) and «المقدمة الجزرية» (`jazariyya`, LIC-34: text, sharh and exam — 109 abyat, Qasim's edition with the two abyat that دار المغني's print and some sharhs add, vocalised from «فتح رب البرية»; our sharh of every bayt, CNT-06, swapped in by `node tools/set-poem-sharh.mjs jazariyya <merged.json> --checked <date>`; its exam EX-43 — 176 questions: the generated rounds whole and the four written rounds, written and checked; no recitation, so `range/?m=jazariyya` shows its text, MAT-06). Both stand in the hub section «متون التجويد» (`group: "tajweed"` in `data/poems.json`, HUB-16); a poem of another science names another group. The review state of a poem's text lives in its `poem.json` (DATA-17), and a poem after the Tuhfa is released only with `verifiedAgainst` recorded there (LIC-34). A text built from two editions carries `added` and, beside it, `variants.json`; the Jazariyya's three source files are written by `tools/build-jazariyya.mjs`, not by hand — from `text-qasim.json`, `added.json` (the two added abyat and their pages) and `source-review.json` (the review of 21 abyat against the Shamela copies, 2026-12-25: which other words are shown, which were dropped and why, and the chapter headings four other books agree on — the poem's 18 chapters are those; it verifies nothing).
| A new kind of material (lessons, a book read by chapter, …) | One file `core/materials/<type>.js` exporting `create(info, col, reciter)` and one line in `TYPES` of `core/materials.js`. The page, the player, «وضع العرض», recent ranges and offline saving work for it as they are. |

A material without audio in the build is still listed, disabled, with «لم يُضَف صوتها إلى الموقع بعد», and its text
can be read under the page (MAT-06). A release build removes such a collection from `data/audio/` altogether, so the
page cannot learn of it from the audio index: an adapter type that can show text without audio exports
`readable(mats)`, which adds `{ id, title, type, m: null, read() → rows }` for each material it knows that `mats`
does not already play (see `core/materials/poem.js`, which knows the poems from `data/poems.json`).

## The adapter contract

`create(info, col, reciter)` returns `null` when the material has nothing to offer, else an object with:

```
   id, title, artist, album, credit, notes        names for the page, the lock screen and the footer notes
   words { prev, next, prevT, nextT }             what «previous / next» move by («الآية», «البيت»)
   init(saved) → sel                              the reader's choice for this material (plain data, kept by the page)
   units() → [{ id, label, disabled }]            «الوحدة»
   setUnit(id)
   group() → null | { label, value, options:[{ v, t }] }, setGroup(v)   an extra picker (the sura, for verses)
   list() → [{ n, run, … }]                       the «من / إلى» options; items with the same `run` follow each other
   picked() → { l, a, b }, setPicked(a, b)        indices of both ends (b < a is a closed loop)
   key() → string                                 identifies the chosen range
   opt(x) → string, endName(x, 'from'|'to'), sum(count, duration)       labels
   record() → r, recLabel(r) → string | null, useRecord(r)              «آخر ما استمعت إليه»
   test() → href | null                           «اختبرني» under the player (VIS-07): an exam of this range
   build(tune) → clips                            as range-logic.js builds them: { part:{ it }, start, end, entries, startKey, endKey, first }
   label(e), sub(e, loop)                         the entry being heard
   prepare(flat, refresh)                         load what view() needs; call refresh when it arrives
   view(e) → the «وضع العرض» view (stage.js)
   coverage() → string                            what is available
```

Clips have the shape `core/range-logic.js` builds: `{ part: { it }, start, end, entries: [{ key, s, … }], first, startKey, endKey }`
— `it` is the manifest item of the file, `start`/`end` are seconds in that file, `entries` are what «previous / next»
move by and what `label` and `view` receive. Everything else in an entry belongs to the adapter.

## What the page keeps (MAT-04)

`range:prefs` = `{ m, sel: { [material id]: <the adapter's own choice> }, recent: [{ m, … }], tune, pos, loop, rate, echo, t }`
(`text`, the open state of «نص المدى», was dropped on 2026-12-23, RNG-46: the page deletes it on load; a backup that has it still imports).
Each material gets its own choice back when the reader returns to it; recent ranges are one list across materials.

## Ideas this leaves room for

- A reading view of the whole material: the Quran's is «المصحف» (MSH-13 carries the range there), the poem's «وضع العرض»
  and «متن التحفة»; «نص المدى» (`text(e)`, MAT-05) was removed on 2026-12-23 (RNG-46).
- Word-level highlight and voice recitation checks: per material, behind `view(e)`.
