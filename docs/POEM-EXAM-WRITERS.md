# Writing the exam of a poem — what a writer fills in, what the importer checks (EX-43)

For the writers and checkers of the four written rounds of «المقدمة الجزرية»'s exam (plan
`docs/plans/2026-12-25-jazariyya.md`, step 5), and of any later poem. Everything here is content written by us:
every file says `"by": "ours", "review": "unreviewed"` (CNT-01) and the site shows «من إعداد الموقع – لم يُراجَع بعد»
on each tip until the owner or a teacher has read it.

**Where.** `data/source/poems/<id>/exam/` — `exam.json` (the rounds and the rules of the generated ones: not a
writer's file) and one file per written round, named by the round's id:

| File | Round on the site | One question is | The importer builds |
|---|---|---|---|
| `chapters.json` | «الأبواب» | `{ "id", "chapter", "ask", "tip"?, "reverse"? }` | the end of chapter `chapter` (second hemistich of its last bayt) → the first bayt of the next chapter. With `"reverse": true`: the first hemistich of the chapter's first bayt → the bayt before it |
| `bayt-topic.json` | «عمّ يتحدث هذا البيت؟» | `{ "id", "bayt", "h"?, "tip" }` | hemistich `h` (1 unless said) of `bayt` → the whole bayt; `tip` is the topic |
| `codes.json` | «الرموز والحروف» | `{ "id", "name", "bayt", "tip"? }` | `name` (the rule, or the set of letters asked for) → the bayt(s) |
| `quran-to-tuhfa.json` | «من القرآن إلى <the poem>» | `{ "id", "verse", "words", "bayt", "tip"?, "notInSharh"? }` | the Quran words, with the sura's name and the verse number → the bayt(s) |

`id`: two digits or more (`"01"`), unique in its file, never reused (a question taken out goes into `retired` of
`exam.json` as `<poem>/<round>/<id>`: the reader's history holds ids). `bayt`: a number, or a list when the answer
is several abyat, in the poem's order (`[52, 53]`; they need not follow each other: `[24, 39]`). Question `01` of each file is the worked example.

**What you write** is Arabic in فصحى, in our own words, short: `ask`, `tip`, `name`. Numbers in Arabic-Indic digits
(«١٧»). Take the facts from the site's sharh of the bayt (`site/data/<id>/sharh.json`, already checked against its
sources) — a statement that is not there goes to the lead as a question, not into the file.

**What you never type** (CLAUDE.md rule 4) — the importer fails on it:

- **The poem's words.** Quote them as a token: `«[[m:jazariyya:24|قطب جد]]»` — the bayt's number and the words in
  plain spelling (no vowel signs; the edition's commas, colons and semicolons are not part of a word). The words must
  stand in one hemistich of that bayt, once. The importer writes the reference (`[[m:jazariyya:24:2:2-3]]`) and the
  site draws the words from the poem's text. (The Tuhfa: `[[t:N|…]]`.)
- **Quran words.** In a tip: `«[[q:2:5|من ربهم]]»`, found once in that verse of the Tanzil text. In
  `quran-to-tuhfa.json` the example itself is `"verse": "111:3", "words": "لهب"` — plain spelling, found exactly once
  in the verse; the importer cuts the Tanzil words and writes «المسد ٣» beside them.

**Exactly what is refused** in every text you write — `ask`, `tip`, `name`, in every round, and a round's own title
and intro (the same code checks them all; `tests/unit/poem-exam.test.mjs` has a case for each line):

1. A quotation «…» of two words or more that is not a token.
2. One word in «…» that carries a vowel sign and is a word of the poem — of any bayt, not only the question's — or
   of the question's verse (`quran-to-tuhfa.json`).
3. Three words in a row, outside a token, that stand in a row anywhere in the poem: inside a hemistich, across the
   two hemistichs, across two abyat. Vowel signs and the edition's marks do not count, and every character that is not
   an Arabic letter is dropped before comparing (a dash, a bracket or a digit between the words hides nothing; the same
   in rule 4). The names of the chapters
   (`name`, `short` of the poem's file) are the editor's headings and may be written.
4. Three words in a row, outside a token, that stand in a row anywhere in the Tanzil text, inside a verse or across
   the end of one, in any sura. Compared without vowel signs, both as the Tanzil text writes the word and as it is
   typed every day (the small alif as an alif: «الكتاب»; «القرآن» for «القرءان»).
5. «﴿», «﴾», the alif of wasl «ٱ» and the Quran's annotation marks (U+06D6–U+06ED) anywhere outside a token.
6. A Latin letter or a Western digit.
7. A token whose words are found nowhere in its bayt or verse, or twice; a token of another poem; a token of a bayt
   or a verse that does not exist.
8. An invisible character (a Unicode format character), an Arabic presentation form, a Quranic mark of U+08D3–U+08FF
   or a Latin quotation mark, anywhere outside a token: type plain Arabic letters and quote with «…» only.

**What the importer cannot catch** — so the checker reads for it: one or two words of the poem or of the Quran
written without «…» or without vowel signs (they are ordinary Arabic words); a verse of one or two words; a word
typed in another spelling than the two of rule 4. Rules 3 and 4 also stop an ordinary phrase of ours that happens to
stand in the Quran or the poem («على ما لم», «أن الله أنزل»): reword it — the importer has no list of exceptions.

**What else the importer verifies** (`node tools/import-poem-exam.mjs <id> --check`, part of `npm run validate`):

- every `bayt` is a bayt of the poem; every answer is abyat of this poem (never a verse, never another poem's bayt);
- `chapters.json`: the chapter has a next one (or, reversed, a previous one), and `ask` names it by its short name as
  the poem's file has it («المقدمة», «مخارج الحروف»…);
- `bayt-topic.json`: one bayt, and a `tip`;
- `quran-to-tuhfa.json`: the pair (verse, words) is an example the site's sharh gives under that bayt — so the bayt
  is the one whose explanation uses it. An example of your own needs `"notInSharh": "<why, and who checked it>"`;
- ids unique, none retired; each file is marked ours; a round file exists for every written round of `exam.json`
  (a file with no question drops its round from the exam: no empty tab).

`npm run validate` then resolves every reference of the built file again (`tools/validate-data.mjs`), and
`tools/import-mutashabihat.mjs` puts the verses of other suras that the examples quote into
`site/data/quran/extra.json` (the exam pages read Al-Baqarah and that file). **Each verse outside Al-Baqarah costs its
own bytes in the precache** (8.7 KB free on 2026-12-25, with the Jazariyya's 176 questions): of the sharh's 187 examples, 177 are distinct, 169 stand
under one bayt only, 28 are of Al-Baqarah. About twenty examples spread over the chapters are enough (the Tuhfa's
round has 16).

**Run.** `node tools/import-poem-exam.mjs jazariyya` writes `site/data/exams/jazariyya.json`; then
`node tools/import-mutashabihat.mjs` (extra.json) and `npm run validate`. Hand over the source files, not a commit.
A checker reads each question against the bayt and the sharh's sources, not against the writer's memory.
