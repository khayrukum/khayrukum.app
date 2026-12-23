# Materials — how «الاستماع والتكرار» is extended (MAT-01…05)

The listening page (`site/assets/js/pages/range.js`) knows nothing about verses or abyat. Everything it plays is a
**material**: a Quran recitation, a recited poem (متن), and whatever comes later. A material is described by data and
served to the page by one **adapter** per collection *type*.

## Adding something

| What | What to do |
|---|---|
| Another recitation of the Quran (another reciter, more parts) | Data only: a collection of `type: "quran"` in `site/data/audio/index.json` with its manifest (items = part files, `segments` = verse starts and cues). No code. |
| Another poem recited by chapters | Data: a collection of `type: "poem"` (items `chapter:N`, `segments[bayt] = [chapter index, start, end]`) and the poem's text; one line in `LOADERS` of `core/materials/poem.js` names the loader of that text. |
| A new kind of material (lessons, a book read by chapter, …) | One file `core/materials/<type>.js` exporting `create(info, col, reciter)` and one line in `TYPES` of `core/materials.js`. The page, the player, «وضع العرض», «نص المدى», recent ranges and offline saving work for it as they are. |

A material without audio in the build is still listed, disabled, with «لم يُضَف صوتها إلى الموقع بعد», and its text
can be read under the page (MAT-06). A release build removes such a collection from `data/audio/` altogether, so the
page cannot learn of it from the audio index: an adapter type that can show text without audio exports
`readable(mats)`, which adds `{ id, title, type, m: null, read() → rows }` for each material it knows that `mats`
does not already play (see `core/materials/poem.js`).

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
   prepare(flat, refresh)                         load what view() and text() need; call refresh when it arrives
   view(e) → the «وضع العرض» view (stage.js)
   text(e) → { n, head, html } | null             one row of «نص المدى» (MAT-05); `head` names its group (sura, chapter), the page prints it where it changes
   coverage() → string                            what is available
```

Clips have the shape `core/range-logic.js` builds: `{ part: { it }, start, end, entries: [{ key, s, … }], first, startKey, endKey }`
— `it` is the manifest item of the file, `start`/`end` are seconds in that file, `entries` are what «previous / next»
move by and what `label`, `view` and `text` receive. Everything else in an entry belongs to the adapter.

## What the page keeps (MAT-04)

`range:prefs` = `{ m, sel: { [material id]: <the adapter's own choice> }, recent: [{ m, … }], tune, pos, loop, rate, text }`.
Each material gets its own choice back when the reader returns to it; recent ranges are one list across materials.

## Ideas this leaves room for

- A reading view of the whole material (the mushaf by page, the whole poem): `text(e)` already gives every entry as a
  row; a fuller reader would be another optional method of the adapter, shown by the same page.
- Word-level highlight and voice recitation checks: per material, behind `view(e)`.
