# Usability review — 2026-12-22 (v1 at 7d891a6)

By a separate review agent (NFR-FEEL-10), at the owner's request («شغل ايجنت الريفيو عايز اقيم سهولة استخدام السايت»,
then «كمان في سهولة الاستخدام ان المستخدم يفهم الخريطة بسهوله»). Local build with the mushaf fonts, and the media
fixture for audio; iPhone 13 emulation (390×664, RTL, light and dark) and 1440 px. What it changed is recorded in
`docs/REQUIREMENTS.md` (HUB-11…14, HIS-12/13, OFF-30/31, QZ-18, NFR-FEEL-09/10 and the fixes of v3.0).

## Findings, by priority
1. **Major — the plan was a dead end:** a page of «خطة الحفظ» had only متقن / متردد / ضعيف, with no way to hear it,
   read it or be tested on it (≈6 taps through the hub). → HUB-13.
2. **Major — offline promised more than it gave:** «كل شيء يعمل من الجهاز», yet a mushaf page or a sura never opened
   failed; in «اختبار أي مدى» the old summary and round counts stayed above an error at the bottom. → OFF-30, OFF-31, QZ-18.
3. **Major — سجلي:** every answer of «اختبار أي مدى» was tagged «سؤال قديم», with no way to practise it. → HIS-12.
4. **Major — phone:** the page-turn buttons of «المصحف» and «متن التحفة» started below the fold (744 px in a 664 px view).
5. **Major on desktop — layout shift:** matn 0.30, quiz 0.20, exam 0.25 (budget 0.05).
6. Minor: Latin digits in number boxes (GEN-03); «٨ إجابة / ٨ سؤال» (number agreement); three names for «الحصري المعلّم»;
   «ابراهيم» without hamza; Android back in «ملء الشاشة» left the mushaf; empty سجلي without a button (→ HIS-13); two
   start buttons in the Tuhfa exam; the matn's sharh opened out of sight; the player title cut off; a 39 px home link.
7. **The map:** section names did not match their cards («اختبار شامل» held سجلي, «الخطة» held المصحف), the listening card
   was last (1478 px down), «وِرد» meant two things (the review of mistakes on the hub, today's pages in the plan), and
   the pages of one stretch did not link to each other. → HUB-11, HUB-12, HUB-13, NFR-FEEL-09.

## Three questions of a new reader (before)
| Question | Taps | Wrong turns |
|---|---|---|
| Where do I review today's pages? | 2 + setup, ≈6 more to be tested on them | 1 («وِرد اليوم» on the hub was the wrong one) |
| Where do I hear the sheikh repeat? | 4 (2 when returning) | 0–1 (card at the very bottom) |
| Where do I test myself on the Tuhfa? | 2 | 0, but no link from the matn |

## What already worked
First paint 25–130 ms; taps answered in 16–40 ms; page turns instant; no layout shift on phone except the hub (0.022);
place kept across reloads (mushaf page, matn chapter, range, quiz grades); «ملء الشاشة» as MSH-17; the tafsir sheet;
the player comes into view; فصحى throughout; axe-core found no violations on 11 pages; no sideways scroll at 390 or 1440 px.

## Not tested (for the owner)
Real audio (gapless repeats, lock-screen controls, download times), the real microphone and speech model, iPhone Safari
(home-screen install, toolbar height, safe areas, fonts), Android back gestures, 4× CPU throttling, the live trial
site's caching headers, `/admin/`.
