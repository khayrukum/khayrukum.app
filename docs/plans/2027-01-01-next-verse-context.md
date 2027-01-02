# «أكمل بعد الآية»: a whole clause as the question, both verses as the answer — plan (2027-01-01)

Planner's plan for the developer (a smaller model, one step per pass). Branch `v1` at `26d93fb`, clean tree.
No app code here. Numbers below were computed on 2027-01-01 from `data/source/quran-uthmani.txt`,
`site/data/quran/next-prompts.json` and a build (`node tools/build.mjs --out /tmp/kh-plan3`), with the site's own
`core/refs.js`; lines were measured in Chromium at 390×844 in the Hafs face (`.frag.qf`, 22 px, line 53.9 px, the
prompt box 324 px wide).

## 1. Goal — the owner's words (2027-01-01, Cairo)

- 16:24: «في اكمل بعد الاية السياق بيبقى مقتطع في المقطع و مش واضح اوي».
- Shown three pictures of the question of 2:187 — (1) today's three words `2:187:-3`, (2) from the last pause sign
  `2:187:-7`, (3) the whole verse — he chose: «رقم ٢ كمان في اكشف الاجابة ممكن كشف الايتين».
- Asked what «كشف الآيتين» means, with the example «on «اكشف الإجابة» the card shows 2:187 whole and under it 2:188,
  the answer», he confirmed (أ): «ا صح».
- 16:30, about the two-day website batch: «الغي التاسك خلاص ملهاش لزمة».
- Standing: «خليك دايما كونسيستنت» (2026-12-27, NFR-FEEL-11).

So: (a) the question shows a whole clause — from the verse's last pause sign — not the least three words; (b) the
reveal shows the asked verse whole, then the answer verse; (c) every place that asks this question does the same;
(d) the two-day batch is over and the rules say so.

## 2. What exists today (read and measured)

**The data.** `tools/gen-next-prompts.mjs` → `site/data/quran/next-prompts.json` (schema 1.0, 13,704 B in the build):
`k[s][a-1]` = the least number of last words ending at the verse that occur once in the Quran (EX-31, QZ-04; at least
3; may reach into earlier verses of the sura; 0 = not asked). Checked by `npm run validate`
(`gen-next-prompts.mjs --check`) and `tests/unit/next-prompts.test.mjs`, `prompt-unique.test.mjs`.
Measured: 6,236 verses; 30 have k = 0 (29 with no unique end + 114:6, the last verse); **6,206 are asked**; 4,003 show
exactly 3 words; 464 have k larger than the verse (they reach into the verse before); max k = 27 (70:32, 23:8).

**Where the prompt is made** (two places only):
- `site/assets/js/core/next-prompt.js` — `promptRefs(K, verse, [s, a])` → refs of the last k words;
  `verseQuestion(…)` → the question object (`id: q/<s>:<a>/next`, `prompt`, `answer: [{ ref: next verse }]`,
  `newSura`). Used by `pages/random.js` (`verseQ`, line 61: the random exam **and** the review of due questions,
  `DUE`).
- `site/assets/js/pages/quiz.js` — `nextCard()` (line 364) draws the card of «اختبار أي مدى» by hand from
  `promptRefs`; `setVerse()` (line 346) stores the snapshot `'… ' + the k words`.
- The hand-written Baqarah exams (`site/data/exams/baqarah-1…4.json`): 57 «أكمل بعد الآية» (`type: next`), 32
  «نهاية الموضوع» (`topic-end`), 39 «الصفحات» (`pages`: 24 forward, 15 back). Their prompts are refs typed by the
  writer (`2:3:-5` with `dots: before`; a few `2:4:-3` + `2:5`). They are drawn by `types/generic.js`
  `render` → `promptHtml(q.prompt)` in `pages/exam.js` (line 112), `pages/quiz.js` `writtenCard` (line 247),
  `pages/random.js` (line 208) and `pages/history.js` (line 42). All 113 tail prompts parse as «the end of one
  verse, or the end of a verse plus the whole verses after it» (checked by script).

**Where K is only a yes/no «is this verse asked?»** — no prompt is drawn, nothing to change: `core/srs.js`
(`askable`), `core/random-logic.js` (`quranPool`), `pages/hub.js` (line 115, the count of due questions),
`pages/mushaf.js` (line 338: «التسميع الحر» writes the grade with `prompt: ''`).

**The reveal today.** `quiz.js` `nextCard` (line 371): «اكشف الإجابة» is replaced by `.ans` = [«أول سورة …»] + the
next verse with its `﴿n﴾`; the grade buttons come under it (nothing above the finger moves). `exam.js` (line 114),
`quiz.js` `writtenCard`, `random.js` (line 216): `.ans` = `.ans-h` «الإجابة» + `t.answerView(q)` (lines `.al`: the
verse number in a chip, the text) + «▶ استمع إلى الإجابة»; the row «اكشف الإجابة / أخفِ» + grades is **under** the
answer and is pushed down by it (measured on `exam/?id=baqarah-1`: the button goes from 262 px to 409 px) — that is
today's behaviour on those cards and this plan keeps it.

**The voice check and the audio** read `q.answer` only: `core/rec-card.js` `words(q, corpus)`,
`core/answer-audio.js` `button(q)`. Nothing plays or hears the prompt. So as long as `q.answer` stays «the next
verse», the recitation is compared with the next verse only and «▶ استمع إلى الإجابة» plays the next verse only.

**History.** A question made from a verse is drawn from its stored snapshot (`history.js` line 45: `snap.prompt`,
`snap.answer`); a written question that still exists is drawn live (`t.render` + `t.answerView`, line 42).
`makeSnap` cuts a prompt at 160 characters **from its end** (DATA-40).

**Budgets** (the build's table, 2027-01-01): CSS 45,596 of 46,080 — **484 B free**; JS `quiz.js` 140,111 of 153,600 —
**13,489 B free** (`random.js` 16,861, `exam.js` 24,754, `history.js` 51,403 free); precache of the full build
2,026,640 of 2,097,152 — **70,512 B free**, floor 51,200 (19,312 B above the floor).

2027-01-01, after the review fixes: `quiz.js` 11,456 B free (44 under the 11,500 stop line), precache 67,888 B free
(112 under 68,000; floor 51,200). The added bytes are the reveal's scroll keeping and the recitation-marks guard.
Recorded, not trimmed; no test budget changed.

2027-01-01, step 3a (the page goes to the answer): `quiz.js` 11,146 B free (310 B more used; 354 under the stop line),
precache 67,499 B free (389 B more used; 501 under 68,000, 16,299 above the floor), CSS unchanged. No test budget changed.
2027-01-01, step 3b («أخفِ» during a smooth scroll puts the card back again one frame later): `quiz.js` unchanged,
precache 67,371 B free (128 B more used; 629 under 68,000, 16,171 above the floor). No test budget changed.

**Missing:** the clause rule; the reveal of both verses; a record that the two-day batch ended.

## 3. The rule (QZ-23) — decided from the data

In four lines:

1. The question starts right after the verse's **last pause sign** and runs to the verse's end — a whole clause.
2. A verse with no pause sign, or too short, is shown **whole**; a last clause of fewer than **5 words** goes back to
   the pause sign before it (or to the verse's start).
3. Never fewer words than today's k (so the words still occur once in the Quran); when k reaches into the verse
   before, the same rule goes on there: back to a pause sign or to the start of that earlier verse.
4. Never more than **30 words**: the 17 verses that would show more show their last 30 words after «…».

Exactly (one pure function; `k` = the least number of words, `FLOOR = 5`, `CEIL = 30`):

```
clause(verse, s, a, k):                      # → how many words are shown, ending with the last word of s:a
  before = 0 ; pick = 0
  for x = a down to 1 while pick == 0:
    t = verse(s, x) ; if t is missing → return 0          # a sura not on the device: the caller keeps the k words
    n = 0 ; starts = []
    for each token w of tokens(t):                          # core/refs.js
      if not isMarkToken(w): n += 1
      else if n > 0 and w holds one of U+06D6 U+06D7 U+06D8 U+06DA: starts.push(n)   # n words stand before the sign
    for st in starts, last first, while pick == 0:
      c = before + n - st
      if c >= max(k, FLOOR): pick = c                       # (a sign after the verse's last word gives c = before: never taken in the asked verse)
    before += n
    if pick == 0 and before >= k: pick = before             # the start of verse x
  if pick == 0: return 0
  return pick > CEIL ? max(k, CEIL) : pick
```

The refs of `m` words ending with s:a are made as `promptRefs` makes them today for k (whole verses as `s:x`, the
first as `s:x:-r`). «…» stands before the first ref **only when it is a part of a verse** (today it always stands).

**Which signs count** (counted in the Tanzil file): ۖ U+06D6 (1,682), ۗ U+06D7 (603), ۘ U+06D8 (22), ۚ U+06DA (1,972)
— each marks a place where a reciter may stop and begin again. **Not counted:** ۙ U+06D9 «لا» (68: do not stop — e.g.
5:3, sample 5: the condition and its answer stay together); ۜ U+06DC the sakt (7: a breath is not taken, e.g. 75:27,
83:14); ۛ U+06DB the paired dots (12 = 6 pairs, in 6 verses: the stop is at one of the two, so a start between
them would be wrong half the time — 2:2 is shown whole). Sajda (U+06E9) and rub' (U+06DE) marks are not pauses.

**Why 5.** Today's median is 3 words and that is what he complained of; the closing clauses of 3 and 4 words are
the Quran's closing formulas, which tell least where one is (2:282's last clause has 4 words; 2:255's has 3). The
565 verses whose last usable clause has 3 or 4 words go further back. (Floor 4: median 8, 584 unchanged verses; floor 5: median 8, 517
unchanged; floor 6: median 9, 488 unchanged — 5 is where his picture 2 sits, 7 words.)

**Why 30.** (1) It is the first round number above every k (max 27), so the ceiling never fights uniqueness.
(2) It is above the 99th percentile (25) and touches 17 verses of 6,206 (0.27 %): 2:134, 2:136, 2:164, 2:266, 4:23,
4:75, 6:6, 8:41, 9:24, 10:22, 10:71, 23:27, 36:48, 46:26, 59:9, 60:12, 70:32. (3) 30 words of one verse are at
most 6 lines (324 px): about half of what a phone shows, leaving the voice row and «اكشف الإجابة» on the screen.
Without a ceiling the longest prompt would be 4:23 whole, 54 words, 9 lines. A ceiling of 25 would touch 61 verses.
Over the ceiling the last 30 words are shown (not the k words): his complaint is too little context, and 30 words
are the most the ceiling allows; their start is then not a clause start — said here, tested as the one exception.

**When k reaches into the verse before** (464 verses): the same rule, not «the asked verse + today's few words»:
today's reach-back is itself a cut («… one word» + the verse, e.g. 1:3, sample 10). 407 of them start at the start
of an earlier verse, 54 after a pause sign in it, 3 are cut by the ceiling. Each verse is on its own line, as today.

### Distribution over the 6,206 asked verses

| Words shown | min | median | 90th | 99th | max | mean |
|---|---|---|---|---|---|---|
| today (k) | 1 | 3 | 6 | 12 | 27 | 4.0 |
| the rule | 1 | 8 | 16 | 25 | 30 | 9.2 |

| Words | 1–3 | 4–5 | 6–10 | 11–15 | 16–20 | 21–25 | 26–30 |
|---|---|---|---|---|---|---|---|
| today | 4,026 | 1,328 | 741 | 90 | 12 | 7 | 2 |
| the rule | 370 | 1,231 | 2,635 | 1,288 | 482 | 139 | 61 |

| What is shown | Verses |
|---|---|
| the asked verse whole (no counted sign, or short) | 4,018 |
| from a pause sign inside the asked verse | 1,710 |
| reaching into earlier verses: from a verse's start 407, from a pause sign 54 | 461 |
| the last 30 words (ceiling): 14 inside the asked verse, 3 reaching back | 17 |
| unchanged from today (the rule gives exactly k) | 517 (of the above) |
| exactly 3 words (today 4,003) | 347 |

| Lines at 390 px | 1 | 2 | 3 | 4 | 5 | 6 | 8 |
|---|---|---|---|---|---|---|---|
| today | 5,496 | 608 | 83 | 10 | 7 | 2 | – |
| the rule | 2,545 | 2,777 | 706 | 141 | 33 | 3 | 1 |

(Lines: min 1, median 2, 90th 3, 99th 4, max 8 — 23:8, five short verses on five lines; the prompt box is 65 px to
443 px tall, median 119 px.) The rule run twice gives the same answer (`clause(…, clause(…, k)) = clause(…, k)`,
checked over all 6,206), so it can be applied to a prompt that already follows it.

### Twelve samples

| # | Verse | Case | Words | k today | Shown | Lines at 390 px | Prompt refs |
|---|---|---|---|---|---|---|---|
| 1 | 2:187 | long, five pause signs (the owner's picture) | 65 | 3 | 7 | 2 | `2:187:-7` |
| 2 | 108:1 | short verse: whole | 3 | 3 | 3 | 1 | `108:1` |
| 3 | 2:6 | no pause sign: whole | 11 | 8 | 11 | 2 | `2:6` |
| 4 | 2:282 | the longest verse; its last clause has 4 words (< 5): back one sign | 128 | 5 | 6 | 1 | `2:282:-6` |
| 5 | 5:3 | the last sign is «لا» (U+06D9), not counted: the condition stays whole | 61 | 5 | 11 | 2 | `5:3:-11` |
| 6 | 2:2 | the paired dots are not counted: whole | 7 | 3 | 7 | 1 | `2:2` |
| 7 | 3:195 | a long last clause, under the ceiling | 43 | 3 | 27 | 5 | `3:195:-27` |
| 8 | 2:164 | 43 words, no pause sign: the ceiling, last 30 words | 43 | 4 | 30 | 5 | `2:164:-30` |
| 9 | 2:286 | last verse of a sura (answer 3:1, «أول سورة آل عمران») | 49 | 4 | 6 | 1 | `2:286:-6` |
| 10 | 1:3 | k reaches into the verse before: back to that verse's start | 2 | 3 | 6 | 2 | `1:2` + `1:3` |
| 11 | 2:134 | k = 16 > its 15 words, and 2:133 + 2:134 = 42 words: the ceiling | 15 | 16 | 30 | 5 | `2:133:-15` + `2:134` |
| 12 | 70:32 | the largest k (27): five verses | 5 | 27 | 30 | 6 | `70:28:-4` + `70:29` + `70:30` + `70:31` + `70:32` |
| – | 2:1, 114:6 | k = 0: not asked, today and after (30 verses: 29 with no unique end + the last verse of the mushaf) | 1, 3 | 0 | – | – | – |

The words («۝» = a new line, one verse per line; text from the Tanzil file by script, never typed):

1. **2:187** — today: «… لِلنَّاسِ لَعَلَّهُمْ يَتَّقُونَ»
   new: «… كَذَٰلِكَ يُبَيِّنُ ٱللَّهُ ءَايَـٰتِهِۦ لِلنَّاسِ لَعَلَّهُمْ يَتَّقُونَ»
2. **108:1** — today: «… إِنَّآ أَعْطَيْنَـٰكَ ٱلْكَوْثَرَ»
   new: «إِنَّآ أَعْطَيْنَـٰكَ ٱلْكَوْثَرَ»
3. **2:6** — today: «… سَوَآءٌ عَلَيْهِمْ ءَأَنذَرْتَهُمْ أَمْ لَمْ تُنذِرْهُمْ لَا يُؤْمِنُونَ»
   new: «إِنَّ ٱلَّذِينَ كَفَرُوا۟ سَوَآءٌ عَلَيْهِمْ ءَأَنذَرْتَهُمْ أَمْ لَمْ تُنذِرْهُمْ لَا يُؤْمِنُونَ»
4. **2:282** — today: «… ٱللَّهُ ۗ وَٱللَّهُ بِكُلِّ شَىْءٍ عَلِيمٌ»
   new: «… وَيُعَلِّمُكُمُ ٱللَّهُ ۗ وَٱللَّهُ بِكُلِّ شَىْءٍ عَلِيمٌ»
5. **5:3** — today: «… لِّإِثْمٍ ۙ فَإِنَّ ٱللَّهَ غَفُورٌ رَّحِيمٌ»
   new: «… فَمَنِ ٱضْطُرَّ فِى مَخْمَصَةٍ غَيْرَ مُتَجَانِفٍ لِّإِثْمٍ ۙ فَإِنَّ ٱللَّهَ غَفُورٌ رَّحِيمٌ»
6. **2:2** — today: «… فِيهِ ۛ هُدًى لِّلْمُتَّقِينَ»
   new: «ذَٰلِكَ ٱلْكِتَـٰبُ لَا رَيْبَ ۛ فِيهِ ۛ هُدًى لِّلْمُتَّقِينَ»
7. **3:195** — today: «… عِندَهُۥ حُسْنُ ٱلثَّوَابِ»
   new: «… فَٱلَّذِينَ هَاجَرُوا۟ وَأُخْرِجُوا۟ مِن دِيَـٰرِهِمْ وَأُوذُوا۟ فِى سَبِيلِى وَقَـٰتَلُوا۟ وَقُتِلُوا۟ لَأُكَفِّرَنَّ عَنْهُمْ سَيِّـَٔاتِهِمْ وَلَأُدْخِلَنَّهُمْ جَنَّـٰتٍ تَجْرِى مِن تَحْتِهَا ٱلْأَنْهَـٰرُ ثَوَابًا مِّنْ عِندِ ٱللَّهِ ۗ وَٱللَّهُ عِندَهُۥ حُسْنُ ٱلثَّوَابِ»
8. **2:164** — today: «… وَٱلْأَرْضِ لَـَٔايَـٰتٍ لِّقَوْمٍ يَعْقِلُونَ»
   new: «… بِمَا يَنفَعُ ٱلنَّاسَ وَمَآ أَنزَلَ ٱللَّهُ مِنَ ٱلسَّمَآءِ مِن مَّآءٍ فَأَحْيَا بِهِ ٱلْأَرْضَ بَعْدَ مَوْتِهَا وَبَثَّ فِيهَا مِن كُلِّ دَآبَّةٍ وَتَصْرِيفِ ٱلرِّيَـٰحِ وَٱلسَّحَابِ ٱلْمُسَخَّرِ بَيْنَ ٱلسَّمَآءِ وَٱلْأَرْضِ لَـَٔايَـٰتٍ لِّقَوْمٍ يَعْقِلُونَ»
9. **2:286** — today: «… فَٱنصُرْنَا عَلَى ٱلْقَوْمِ ٱلْكَـٰفِرِينَ»
   new: «… أَنتَ مَوْلَىٰنَا فَٱنصُرْنَا عَلَى ٱلْقَوْمِ ٱلْكَـٰفِرِينَ»
10. **1:3** — today: «… ٱلْعَـٰلَمِينَ ۝ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ»
   new: «ٱلْحَمْدُ لِلَّهِ رَبِّ ٱلْعَـٰلَمِينَ ۝ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ»
11. **2:134** — today: «… مُسْلِمُونَ ۝ تِلْكَ أُمَّةٌ قَدْ خَلَتْ ۖ لَهَا مَا كَسَبَتْ وَلَكُم مَّا كَسَبْتُمْ ۖ وَلَا تُسْـَٔلُونَ عَمَّا كَانُوا۟ يَعْمَلُونَ»
   new: «… مِنۢ بَعْدِى قَالُوا۟ نَعْبُدُ إِلَـٰهَكَ وَإِلَـٰهَ ءَابَآئِكَ إِبْرَٰهِـۧمَ وَإِسْمَـٰعِيلَ وَإِسْحَـٰقَ إِلَـٰهًا وَٰحِدًا وَنَحْنُ لَهُۥ مُسْلِمُونَ ۝ تِلْكَ أُمَّةٌ قَدْ خَلَتْ ۖ لَهَا مَا كَسَبَتْ وَلَكُم مَّا كَسَبْتُمْ ۖ وَلَا تُسْـَٔلُونَ عَمَّا كَانُوا۟ يَعْمَلُونَ»
12. **70:32** — today: «… مَأْمُونٍ ۝ وَٱلَّذِينَ هُمْ لِفُرُوجِهِمْ حَـٰفِظُونَ ۝ إِلَّا عَلَىٰٓ أَزْوَٰجِهِمْ أَوْ مَا مَلَكَتْ أَيْمَـٰنُهُمْ فَإِنَّهُمْ غَيْرُ مَلُومِينَ ۝ فَمَنِ ٱبْتَغَىٰ وَرَآءَ ذَٰلِكَ فَأُو۟لَـٰٓئِكَ هُمُ ٱلْعَادُونَ ۝ وَٱلَّذِينَ هُمْ لِأَمَـٰنَـٰتِهِمْ وَعَهْدِهِمْ رَٰعُونَ»
   new: «… عَذَابَ رَبِّهِمْ غَيْرُ مَأْمُونٍ ۝ وَٱلَّذِينَ هُمْ لِفُرُوجِهِمْ حَـٰفِظُونَ ۝ إِلَّا عَلَىٰٓ أَزْوَٰجِهِمْ أَوْ مَا مَلَكَتْ أَيْمَـٰنُهُمْ فَإِنَّهُمْ غَيْرُ مَلُومِينَ ۝ فَمَنِ ٱبْتَغَىٰ وَرَآءَ ذَٰلِكَ فَأُو۟لَـٰٓئِكَ هُمُ ٱلْعَادُونَ ۝ وَٱلَّذِينَ هُمْ لِأَمَـٰنَـٰتِهِمْ وَعَهْدِهِمْ رَٰعُونَ»

## 4. Decisions of this plan (not the owner's: they follow from his words and the code)

**D1 — the rule is applied when the card is drawn; no data changes.** `next-prompts.json` stays schema 1.0 and
byte-identical; `q.prompt` everywhere keeps meaning «the least end that occurs once» (EX-31). Why not a second number
per verse: it would add about 13.7 KB to the precache (70,512 → about 56,800 free, 5.6 KB above the floor) for
something the page can count from the text it has already read; and the 113 written prompts would need rewriting.
Uniqueness needs no second table: a phrase that ends at the same word and holds a unique phrase is unique.
`npm run validate` is unchanged; the rule is held by the unit test over all verses (TST-157, part of `npm test`).

**D2 — the hand-written «أكمل بعد الآية» questions stay as written and are drawn by the same rule** (their own
number of words is their k: the writer's words are never shortened). Not recomputed, not re-ported, nothing goes
back to the Claude pages (CLAUDE.md rule 8). Ids, grades, snapshots, `exam:<id>` state: untouched, because no file
of `site/data/exams/` changes. On screen 43 of the 57 get longer. (`tests/unit/next-prompts.test.mjs` «consistent
with the hand-made questions» stays green: it reads the files.)

**D3 — the ids and everything stored survive unchanged.** The question of a verse is the same question with a
longer prompt: `q/<s>:<a>/next`, `quiz:g`, SRS state, history events, `exam:<id>`, the decks of «اختبار أي مدى» are
not touched by any step. A test says so (TST-158 f).

**D4 — «سجلي» keeps the short words.** A new event's snapshot stays «… + the k words» as today (it fits DATA-40's 160
characters; a 16-word clause would be cut at its end, which is the part that matters). So old and new lines look
alike. Recorded exception under NFR-FEEL-11: «سجلي» is a list of reminders, not a test card; a written question
drawn live there gets the clause through its type. «سجلي» does not show the asked verse whole.

**D5 — the reveal**: inside `.ans`, in this order: `.ans-h` «الآية كاملة» → one `.al` line (chip = the asked verse's
number, the verse whole) → `.ans-h` «الإجابة» → the answer as today → «▶ استمع إلى الإجابة» as today. Existing
classes only: **0 B of CSS**. The two verses are told apart by the two headings and the two number chips (picture:
`/tmp/kh-an/mock-187-reveal.png`, made from the built site with these classes). The prompt box stays above, so the
part that was asked is still in view; marking it inside the whole verse is **not** built (it would cost about 60 B
of the 484 B of CSS left and about 150 B of JS, for what the box already says).
The page scrolls, never the card (no scroll area inside a card: a trap for a thumb, and no other card has one).
`q.answer` is not changed, so the voice check compares the next verse only, «▶ استمع إلى الإجابة» plays the next
verse only, the grade buttons and `keepVerse` / `setVerse` work as today.

## 5. Steps

Order: 1 → 2 → 3 → (4 after the owner's answer to Q1) → 5. The tester tests after each; one push at the end.
New ids (next free, grepped 2027-01-01: highest in use QZ-22, EX-43, TST-156): **QZ-23**, **EX-44**, **EX-45**,
**TST-157**, **TST-158**, **TST-159**. No new RND / REC / DATA id: RND-15, QZ-04, QZ-17 and EX-31 get one amending
sentence each that points to QZ-23.

### Step 1 — the rule, pure (QZ-23; TST-157)

Files: `site/assets/js/core/next-prompt.js`, new `tests/unit/next-clause.test.mjs`.

In `core/next-prompt.js` (keep `nextOf`, `promptRefs`, `verseQuestion` and what they return **exactly** as they are):
- `export const FLOOR = 5, CEIL = 30;`
- `export function clause(verse, s, a, k)` — §3, with `tokens` and `isMarkToken` of `core/refs.js`; the sign test is
  written as the escapes `/[\u06D6-\u06D8\u06DA]/` (SKILL.md trap: no literal Arabic range in a regex).
- `export function refsFor(verse, s, a, m)` — the loop now inside `promptRefs`, for m words; `promptRefs` calls it.
- `export function shownItems(items, verse)` — for a prompt (`[{ ref, dots? }]`): when **every** item is a ref of
  the form `s:a` or `s:a:-n`, only the first may be `:-n`, and the verses are consecutive in one sura → `k` = the
  words they hold, `m = clause(verse, s, lastAya, k)`, and when `m > 0` return
  `refsFor(…, m).map((ref, j) => (!j && ref.split(':').length === 3 ? { ref, dots: 'before' } : { ref }))`; in every
  other case (a `text` item, `1-6` with `dots: after`, a missing verse, `m = 0`) return `items` itself.
  It never returns fewer words than it was given.

TST-157 (`node:test`, the Tanzil file through `tests/lib/tanzil.mjs`, the word stream and `count()` as in
`next-prompts.test.mjs`), over **all** verses with k > 0 except 114:6:
1. `m = clause(…) ≥ k`; `m ≤ 30`; the m words occur **once** in the Quran (counted, not assumed).
2. The prompt starts at a verse's first word or right after a token holding U+06D6/06D7/06D8/06DA — or `m = 30` and
   the start the rule would take holds more than 30 words; exactly the 17 verses listed in §3 are in that case.
3. When it starts after a sign, `m ≥ 5`; no later counted sign of the asked verse leaves ≥ max(k, 5) words.
4. A start after U+06D9, U+06DB or U+06DC alone never happens (5:3 → `5:3:-11`; 2:2 → `2:2`).
5. The distribution: min 1, median 8, 90th 16, 99th 25, max 30 (index `floor(p·n)` of the sorted list); 4,018 whole
   asked verses; 1,710 from a sign inside the verse; 464 reach back; 347 of exactly 3 words.
6. The twelve samples of §3 give exactly the refs of the table; `clause` for 2:1 is not called (`promptRefs` → null).
7. `clause(…, clause(…, k)) === clause(…, k)` for all; `shownItems` returns its argument for
   `[{ ref: '2:135:1-6', dots: 'after' }]`, for a prompt with a `text` item, and when `verse` gives `undefined`.
8. `promptRefs` and `verseQuestion` return what they returned before this step (compare with a copy of today's
   function in the test, over all verses).

Budgets: no page changes yet; the function is about 500 B in the graphs that already read this file (`quiz.js`,
`random.js`). Offline: pure, reads what the page has. NFR-FEEL / map: nothing visible yet.

### Step 2 — the question shows the clause, everywhere «أكمل بعد الآية» is asked (QZ-23; TST-158 a–c)

Files: `site/assets/js/types/next.js`, `site/assets/js/pages/quiz.js`, `tests/e2e/quiz.test.mjs`,
`tests/e2e/random-span.test.mjs` (or a new `tests/e2e/next-clause.test.mjs`), tests that read the old prompt.

- `types/next.js`: `makeType('next', { exam: true, random: true }, { render(q, ctx) { return promptHtml(shownItems(q.prompt || [], ctx.corpus.verse), ctx.corpus); } })`.
  This one line covers `exam.js`, `quiz.js` `writtenCard`, `random.js` (the random exam and the review of due
  questions — `verseQuestion` still gives the k words and the type draws the clause) and `history.js` line 42.
- `quiz.js` `nextCard` (line 367): draw `promptHtml(shownItems(<today's items>, corpus.verse), corpus)`.
  `setVerse` (line 346) is **not** changed (D4).
- Nothing else: `srs.js`, `random-logic.js`, `hub.js`, `mushaf.js`, `rec-card.js`, `answer-audio.js`, the data.

TST-158 (Playwright, 390×844, the built site):
- a. «اختبار أي مدى» `quiz/?by=page&from=29&to=29` (2:187) and the pages of the samples that are cheap to reach
  (2:2, 2:6 on page 2–3; 2:282, 2:286; 1:3): `.prompt` text equals the sample's refs drawn from the Tanzil text
  (`tests/lib/drawn.mjs` `sourceOf`, as `quiz.test.mjs` line 124 does); «…» only where the first ref is a part.
- b. The random exam with a set made of one sura and the review of due questions (seed one due event
  `q/2:187/next`): the same words as (a) for the same verse — one question, one prompt (NFR-FEEL-11).
- c. `exam/?id=baqarah-1`, round «أكمل بعد الآية»: `baqarah-1/next/02` (written `2:8:-5`) shows 2:8 whole;
  `baqarah-1/next/03` (`2:10:-6`) is unchanged; the same two in «اختبار أي مدى»'s written round and in the random exam.
- The existing suites stay green after the tester updates the expectations that read «… + k words» from a card
  (`quiz.test.mjs`, `quiz-written.test.mjs`, `quiz-voice.test.mjs`, `random-span*.test.mjs`, `review.test.mjs`,
  `visual.test.mjs` if it pictures such a card); `qfont.test.mjs` (the font census) and `qfont-ink.test.mjs` green
  with no change — the new text is in the same `.frag.qf` elements; TST-60 (`feel.test.mjs`) green.

Budgets: `types/next.js` brings `core/next-prompt.js` (about 1,000 B with step 1) into every graph that has the
registry and did not have it (`exam.js` 24,754 free, `history.js` 51,403, …); `quiz.js` about +650 B (13,489 →
about 12,800 free), `random.js` about +650 B (→ about 16,200). Precache: about +800 B (→ about 69,700 free; floor
51,200). CSS 0. **Read the build's table after the step and write the real numbers in the pull request; stop and
report if `quiz.js` has fewer than 11,500 B free or the precache fewer than 68,000.**
Offline: the text of the asked verse's sura is already what the card needs; a missing earlier verse → the k words.
NFR-FEEL: the prompt box is taller (median 2 lines instead of 1) before anything is tapped — no shift on a tap; the
next card still comes into view (`feel.test.mjs`). Map: no new page, no new name.

### Step 3 — «اكشف الإجابة» shows the asked verse whole, then the answer (EX-44; TST-158 d–g)

Files: `site/assets/js/types/next.js`, `site/assets/js/core/strings.ar.js`, `site/assets/js/pages/exam.js`,
`site/assets/js/pages/quiz.js`, `site/assets/js/pages/random.js`, the e2e files of step 2.

- `strings.ar.js`, beside `answerH: 'الإجابة'`: `askedH: 'الآية كاملة'`.
- `types/next.js`: a second extra, `asked(q, ctx)` → the asked verse = `s:a` of the **last** ref of `q.prompt`
  (for a question of `verseQuestion`: `q.sura`, `q.aya`) →
  `<div class="ans-h">${esc(S.exam.askedH)}</div>` + `answerLines([{ ref: 's:a' }], ctx.corpus)`; `''` when the
  verse's text is not there. `answerView` is **not** overridden (so «سجلي» shows the answer only, D4).
- The three places that write `<div class="ans">` + `ans-h` for a typed question put `${t.asked?.(q, ctx) || ''}`
  first inside `.ans`: `exam.js` line 114, `quiz.js` line 248, `random.js` line 216.
- `quiz.js` `nextCard` line 371: `.ans` = `getType('next').asked(…)` (or the same two calls) + `.ans-h` «الإجابة»
  + the «أول سورة …» note as today + `answerLines([{ ref: vk(nx) }], corpus)` + the audio button as today — the
  same markup as the written card (one kind of card, one look). The `﴿n﴾` after the verse gives way to the chip.
- `q.answer` is not touched anywhere.

TST-158:
- d. On each of the four cards (quiz made, quiz written, exam, random) for 2:187 / `baqarah-1/next/02`: after
  «اكشف الإجابة», `.ans` holds in order «الآية كاملة», an `.al` whose chip is the asked number and whose text is
  the whole verse (equal to the Tanzil verse through `sourceOf`), «الإجابة», an `.al` with the next verse.
  2:286 → the answer is 3:1 and «أول سورة آل عمران» is there.
- e. Nothing jumps: the `top` of the card, of its `.qtop` and of its `.prompt` is the same before and after the tap
  (all four cards); in «اختبار أي مدى»'s made card the `.ans` begins where the button was; no horizontal scroll at
  390 px; no element inside the card has `overflow: auto/scroll` (the page scrolls); 2:282 (128 words, 21 lines)
  revealed: the card is taller than the screen and the grade buttons are reached by scrolling the page.
- f. Stored state (D3): grade «صحيح» on 2:187 in «اختبار أي مدى» → `quiz:g['2:187'] === 'ok'`, one event with
  `qid: 'q/2:187/next'`, `snap.prompt` = «… » + the **3** words (as before this work), `snap.answerRefs: ['2:188']`.
  A profile written before (seed `quiz:g`, one old event, `exam:baqarah-1` with a grade and `open`) reads back with
  the same grades, the same «سجلي» lines and the same due count on the hub. The deck order of a saved span is kept.
- g. The voice check (`quiz-voice.test.mjs`'s fake model): the words offered for recitation are the next verse's
  only (`rc.words` → 2:188's words, none of 2:187's), the marks are drawn on the answer, and the grade lands on
  `q/2:187/next`; «▶ استمع إلى الإجابة» asks the audio for 2:188 only (`audio.test.mjs`'s way of reading the request).
- axe (`a11y.test.mjs`) on a revealed card; `dead-css.test.mjs` green (no selector added).

Budgets: `quiz.js` about +450 B (→ about 12,300 free), `random.js` about +350 B, `exam.js` about +350 B,
`strings.ar.js` about +30 B in every graph; precache about +700 B (→ about 69,000 free); CSS 0 (484 free).
Same stop lines as step 2. Offline: the asked verse is in the sura already read. NFR-FEEL-03: (e).
NFR-FEEL-11: the four cards reveal alike; «سجلي» is the recorded exception (D4).

### Step 3a — after a long verse the page goes to the answer (EX-44; TST-158) — owner, 2027-01-01

Asked with a picture of 2:282 revealed: (أ) «الصفحة تنزل لوحدها بهدوء لحد ما «الإجابة» تبان» or (ب) it stays. He
answered «ا تمام»: (أ). Built: `core/rec-card.js` `showAnswer`, called by the reveal tap of `pages/quiz.js`,
`exam.js` and `random.js` (the review is `random.js`); the rule is written in EX-44. Nothing moves when the answer is
already on screen, on load, on a recitation or on «أخفِ».

### Step 4 — the same clause in «نهاية الموضوع» and «الصفحات» (forward) — only if the owner says so (Q1) (EX-45; TST-159)

Files: `site/assets/js/types/topic-end.js`, `site/assets/js/types/pages.js` (the `render` of step 2, each),
`tests/e2e/quiz-written.test.mjs` or the new file.
`shownItems` already leaves the 15 «الصفحات» questions asked backwards (`2:135:1-6`, `dots: after`) as they are.
On screen 16 of 32 «نهاية الموضوع» and 17 of 24 forward «الصفحات» get longer; `baqarah-4/topic-end/08` and
`baqarah-4/pages/05` (2:134) reach the ceiling. The reveal of these two rounds is **not** changed (the owner's
words were about «أكمل بعد الآية»; «نهاية الموضوع» answers with a tip about the new topic).
TST-159: `baqarah-1/pages/02` and `baqarah-1/topic-end/03` (both `2:16:-6`) show 2:16 whole in the exam, in
«اختبار أي مدى» and in the random exam; `baqarah-1/pages/06` (backwards) is unchanged; their grades and ids as in
TST-158 f. Budgets: about +150 B in the graphs with the registry. If the owner says no: skip the step, and write in
EX-45's place one line under EX-31 that the two rounds keep the writer's words (a recorded exception, NFR-FEEL-11).

### Step 5 — the requirements, the map, the rules (docs only)

Files: `docs/REQUIREMENTS.md`, `README.md`, `TRACEABILITY.md`, `CLAUDE.md`, `docs/SYNC-QUEUE.md`,
`.claude/skills/khayrukum-dev-workflow/SKILL.md`.
- REQUIREMENTS: **QZ-23** (the rule of §3 with the owner's words, the signs, 5 and 30 with their reasons, the
  17 verses, «…» only before a part; D1–D4), **EX-44** (the reveal, D5; the voice check and the audio still on the
  next verse), **EX-45** (step 4 or its exception); one amending sentence in QZ-04, QZ-17, RND-15 and EX-31
  («the least unique end is the least that may be shown; what is shown is QZ-23»); NFR-FEEL-11's table gets the
  exam cards' row (the four cards, «سجلي» the exception); TST-157…159 in §9.2.
- README: in the Arabic map one sentence under «القرآن الكريم» / «اليوم» («سؤال «أكمل بعد الآية» يعرض الجملة
  الأخيرة من الآية من آخر علامة وقف، وعند كشف الإجابة تظهر الآية كاملة ثم الآية التالية، في «اختبار أي مدى»
  والاختبار العشوائي ومراجعة الأخطاء واختبارات البقرة»); in the English map a line `prompts` with QZ-23 / EX-44
  and the new free bytes of the `budget` line. No hub change (NFR-FEEL-09: no new page or name).
- CLAUDE.md rule 8, **one line added after the first sentence** (the first sentence stays as history):
  «The two-day batch ended on 2027-01-01 (owner: «الغي التاسك خلاص ملهاش لزمة»): nothing is ported on a schedule.»
  The same fact in `docs/SYNC-QUEUE.md` (its header) and in SKILL.md («Shipping», the line «Two-day batch»).
  **This edit rests on the owner's own words quoted above; the lead confirms with him that he wants it written
  into CLAUDE.md before the developer touches that file** (an agent's brief alone does not authorise a change to it).

## 6. Risks, and what cannot be tested here

- **A long asked verse pushes the answer below the screen.** Revealed, 2:187 is 11 lines before «الإجابة» (the
  answer begins about 810 px under the card's top: picture `/tmp/kh-an/mock-187-reveal.png`); 2:282 is 21 lines.
  109 asked verses (1.8 %) take more than 6 lines, 36 more than 8, 18 more than 10. The owner confirmed this order
  with 2:187 as the example; he should try 2:187 → 2:188 and 2:282 → 2:283 on his phone.
- In the exam and random cards the row «أخفِ» + grades sits under the answer (today too) and is now pushed further.
- 17 prompts start in the middle of a clause (the ceiling); 2:134 / 2:141 are the same verse twice, which is why
  k = 16 there.
- The prompt of a verse is longer than the question a teacher would read aloud (median 8 words, up to 30): the
  owner's choice of picture 2; the numbers 5 and 30 are two constants in one file if he finds them wrong in use.
- A made question and a written one of the same verse can show different lengths when the writer chose more words
  than k (e.g. `baqarah-1/next/07`, 2:26: written 11 words, made 5). Both follow the rule from their own least words.
- `random.js` does not show «أول سورة …» for a made question (it is only in `quiz.js` today): seen, not in this work.
- Not testable here: the feel of the longer card under a real thumb on an iPhone (Safari's bars leave about 664 px
  of the 844), the real microphone on the longer card (the fake model stands in), the reciter's audio (not in Git:
  the trial address only).
- The bytes in §5 are estimates from the size of the code described; the build's table after each step is the truth.

## 7. Owner decisions needed

**Q1 (the lead shows a picture: `baqarah-1/topic-end/03` and `baqarah-1/pages/02` today and with the rule).**
جولتا «نهاية الموضوع» و«الصفحات» في اختبارات البقرة تعرضان آخر الآية بالطريقة القديمة نفسها. مثال: سؤال عن الآية ١٦
من البقرة يعرض اليوم آخر ٦ كلمات منها، وبالقاعدة الجديدة يعرض الآية كلها (١١ كلمة). هل نطبّق عليهما القاعدة نفسها؟
- (أ) نعم، السؤال يصير أوضح في الجولتين مثل «أكمل بعد الآية»، والإجابة عند الكشف تبقى كما هي. **(المقترح)**
- (ب) لا، تبقيان كما كتبناهما.

Nothing else needs him: nothing costs money, publishes audio or changes an account. Step 5's CLAUDE.md line needs
his word only in the sense written there.
