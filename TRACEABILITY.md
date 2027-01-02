# Traceability — REQUIREMENTS v2.1 → implementation

Status: **done** = implemented (and tested where a test is named) · **partial** = implemented with a gap stated ·
**deferred** = not in this branch, reason given · **owner** = needs an owner action outside the code.
Paths are relative to the repo root; `core/` = `site/assets/js/core/`, `pages/` = `site/assets/js/pages/`.
Tests: `unit/*` = `tests/unit/*.test.mjs`, `e2e` = `tests/e2e/e2e.test.mjs`, `a11y` = `tests/e2e/a11y.test.mjs`.

## Summary

| Status | Count |
|---|---|
| done | 188 |
| partial | 25 |
| deferred / owner | 14 |

Counted per requirement ID (ranges expanded); TST rows are listed separately at the end.

## 1.5 Architecture

| ID | Where | Test | Status |
|---|---|---|---|
| ARCH-01 | `core/base.js` (root from `import.meta.url`), relative links in HTML | lint (origin grep), e2e | partial — `404.html` uses root-absolute asset paths (GitHub Pages serves it at any depth); manifest uses `./` URLs so it works from a sub-path |
| ARCH-02 | `core/registry.js`, `site/assets/js/types/*` | validate-data (round types ↔ modules) | done |
| ARCH-03 | `core/audio.js` (play, pause, resume, seek, setRate, setLoop, playSequence, on) | e2e audio | done |
| ARCH-04 | `core/platform.js` | e2e (clipboard) | done |
| ARCH-05 | `core/sw-client.js` (no SW → app works), `store.js` memory fallback | e2e (dev pages) | done |
| ARCH-06 | no server calls; `core/analytics.js` fails silently | e2e (no errors) | done |
| ARCH-07 | static imports only | lint (`import(`) | done |

## 2 Information architecture

| ID | Where | Test | Status |
|---|---|---|---|
| IA-01 | `site/*/index.html`, `ui.canonicalize()` | e2e canonical | done |
| IA-02 | kv keys `exam:<id>`, `random:*`, `plan:baqarah` | — | done |
| IA-03 | `pages/exam.js notFound()` | e2e | done |
| IA-04 | `ui.initPage()` home link + footer | e2e | done |
| IA-05 | directory URLs, `tools/serve.mjs` redirect | — | done |
| IA-06 | `pages/exam.js` `#q=` | e2e | done |
| IA-07 | DNS / Pages | — | owner (DEP-04) |
| §2.2 hub sections | `pages/hub.js` | e2e | done |

## 3.0 Global

| ID | Where | Test | Status |
|---|---|---|---|
| GEN-01 | `core/strings.ar.js`, data | lint colloquial list | done |
| GEN-02 | `core/strings.ar.js` (+ data files) | lint (Arabic only in strings.ar.js; title/h1) | done |
| GEN-03 | `core/fmt.js` | unit/refs | done |
| GEN-04 | all HTML; RTL arrows in strings | e2e lang/dir | done |
| GEN-05 | `store.js` memory fallback, `ui.initPage` warning | — | done (not automated) |
| GEN-06 | `pages/hub.js hints()` + `ui:inapp` | — | done |
| GEN-07 | `ui.confirmInline()`; exemptions kept | lint (no `confirm(`), e2e | done |
| GEN-08 | `ui.renderNotes()`, mailto prefill with page, version, bayt | — | done |
| GEN-09 | CSS `.wrap{overflow-x:clip}` | e2e widths 320/375/768 | done |

## 3.1 Hub

| ID | Where | Test | Status |
|---|---|---|---|
| HUB-01 | `pages/hub.js` | e2e | done |
| HUB-02 | `progress()`, `stats.attemptTally` | e2e AC «٣ من ٥٩ · ٦٧٪» | done |
| HUB-03 | `progress()` random card | — | done |
| HUB-04 | `fmt.when()` | — | done |
| HUB-05 | `plan-logic.planTotals` | unit/logic | done |
| HUB-06 | `audioStatus()` | — | done (audio on only) |
| HUB-07 | `hints()` install card, `strings.hub.iosSteps` by major version | — | partial — iOS step texts are per my best knowledge of iOS 26, to confirm on a device (M-07) |
| HUB-08 | `hints()` | — | done |
| HUB-09 | `sw-client.onReady` | e2e offline | done |

## 3.2 Plan

| ID | Where | Test | Status |
|---|---|---|---|
| PL-01 | `content.suraRubs`, `data/quran/meta.json` (Tanzil) | validate | done |
| PL-02 | `pages/plan.js render()` + `rub-openings.json` | — | done |
| PL-03 | `plan-logic` (`tapRep`, `planTotals`, `dayDone`), short day names < 360 px | unit/logic, e2e | done |
| PL-04 | `renderDay()` + `data/plan/baqarah.json` | — | done |
| PL-05 | `plan-logic.reviewFor` | unit/logic | done |
| PL-06 | Friday section | — | done |
| PL-07 | mistakes `{id,text,deleted,updatedAt}`, escaped | e2e | done |
| PL-08 | map + `planTotals.y` | unit, e2e | done |
| PL-09 | `plan-logic.advance` + inline confirm | unit, e2e | done |
| PL-10 | weak banner | — | done |
| PL-11 | all-done banner | — | done |
| PL-12 | settings pair selector | — | done |
| PL-13 | rules from data | — | done |
| PL-14 | `data/plan/baqarah.json` | validate | done |
| PL-15 | `plan-logic.showSaturdayBanner`, `satBannerDismissed` | unit/logic | done |

## 3.3 Exams

| ID | Where | Test | Status |
|---|---|---|---|
| EX-01 | `pages/exam.js header()` | e2e | done |
| EX-02 | `scoreLine()` (current data only) | e2e | done |
| EX-03 | `.rounds` sticky tablist, `centerTab()` | e2e sticky + scrollWidth | done |
| EX-04 / EX-05 | `data/round-types.json`, exam `rounds` | validate | done |
| EX-06 | `content.normalizeExam` (roundText overrides) | — | done |
| EX-07 | `summaryHtml()` (outline, pageStarts, lookalikes, codes, chapters + ▶ استمع) | — | done |
| EX-08 | `questionHtml()`, `render.js` | unit/refs | done |
| EX-09 | reveal toggle, `open` persisted | e2e | done |
| EX-10 | grade buttons `aria-pressed`, tint, DATA-41 | e2e, unit | done |
| EX-11 | first bayt ref ▶, random bayt ▶ | — | done (audio on) |
| EX-12 | `randomRound()` | — | done |
| EX-13 | round nav, scroll to intro | — | done |
| EX-14 | restore + «تابعتَ…» | e2e | done |
| EX-15 | slips panel, copy, reset (new session) | e2e (slips) | done |
| EX-16 | all text from refs | validate, unit | done |
| EX-17 | `exam:<id>` in IndexedDB | e2e reload/offline | done |

## 3.4 Random

| ID | Where | Test | Status |
|---|---|---|---|
| RND-01…04 | `pages/random.js controls()` | e2e (loads, sources) | done |
| RND-05 | `core/random-logic.buildPool`, `inRange` | unit/logic | done |
| RND-06 | `orderSet`, auto first set, new session | unit/logic | done |
| RND-07 | `questionView()` | e2e | done |
| RND-08 | resume note | — | done |
| RND-09 | `results()` | — | done |
| RND-10 | `random:prefs` | — | done |
| RND-11 | reads exam files | — | done |

## 3.5 History

| ID | Where | Test | Status |
|---|---|---|---|
| HIS-01 | one `events` store | e2e (4 events) | done |
| HIS-02 | filter chips | e2e | done |
| HIS-03…07 | `core/stats.js`, `pages/history.js` | unit/logic | done |
| HIS-08 | copy summary, clear with confirm (events only) | e2e copy | done |
| HIS-09 | link `exam/?id=…#q=` | — | done |
| HIS-10 | «سؤال قديم» from snapshot | — | done |
| HIS-11 | empty state | e2e (first load) | done |

## 3.6 Listening (retired in v2.6) and 3.11 Materials

LIS-01…13 were merged into the one listening page; the table in REQUIREMENTS 3.6 says where each went.

| ID | Where | Test | Status |
|---|---|---|---|
| MAT-01 | `pages/range.js` (`useMaterial`, `WANT`), `core/materials.js`, `pages/listen.js` (redirect), `pages/hub.js` (one card) | e2e TST-75, TST-36 | done |
| MAT-02 | `core/materials.js` (`TYPES`), `core/materials/quran.js`, `docs/MATERIALS.md` | e2e TST-71…74 (unchanged behaviour) | done |
| MAT-03 | `core/materials/poem.js` (`clipsOf`, `LOADERS`) | e2e TST-75 | done |
| MAT-04 | `pages/range.js` (`migrate`, `savePrefs`), `core/backup.js` | e2e TST-75 | done |
| ~~MAT-05~~ | retired 2026-12-23 by RNG-46 (`textUi`, `markText`, adapters' `text()` and `#text` CSS removed; `.txs`/`.tx` stay for MAT-06) | — | retired |
| MAT-06 | `core/materials/poem.js` (`readable`), `core/materials.js`, `pages/range.js` (`readHtml`) | e2e TST-75 (the release state: no manifest, not in the index), TST-36 | done |

## 3.7–3.8 Settings, About, Privacy

| ID | Where | Test | Status |
|---|---|---|---|
| SET-01 | theme chips + inline script | — | done |
| SET-02 | download/stop/resume/delete | — | done (TST-25 not automated) |
| SET-03 | `platform.estimate/persisted` | — | done |
| SET-04 | export (download/share sheet), copy, file or paste import | e2e TST-40 | done |
| SET-05 | version line + «حدّث الآن» | — | done |
| SET-06 | double confirmation wipe | — | done |
| ABT-01 | `pages/about.js` (+ Tanzil notice from `source.json`) | — | done |
| ABT-02 | `pages/privacy.js` | — | done |

## 4 Data

| ID | Where | Test | Status |
|---|---|---|---|
| DATA-01 | `core/refs.js` (mark-only tokens, trailing mark) | unit/refs (2:2, 2:21, t:25) | done |
| DATA-02 | inline tokens; `plainQuotes` | lint | done |
| DATA-10 | `data/quran/source.json` | validate | partial — the delivered download has sajdah, rub'-el-hizb and superscript-alef-tatweel ON; recorded as-is (see CONTENT-TODO) |
| DATA-11 | `meta.json` from Tanzil `quran-data.js` | validate (604/240) | done |
| DATA-12 | `002.json` with notice; basmala separate | validate | partial — the ۞ sign is in the verse text (download option); it is a mark token, never a word, never in labels |
| DATA-13 | `rub-openings.json` (aligned baseline phrases) | — | done |
| DATA-14 | `tools/import-tanzil.mjs` sole writer | validate byte check | done |
| DATA-15…17 | `tools/import-poem.mjs` (`tuhfa`; was `import-tuhfa.mjs`), `data/source/poems/tuhfa/poem.json` (chapters), `abyat.json`, «قيد المراجعة» | validate (`import-poem --all --check`) | done |
| DATA-20…23 | `data/exams/index.json`, exam files, `round-types.json`, `tools/validate-data.mjs` | validate | done |
| DATA-24 | counts 59 (8/13/7/9/9/8/5), 61, 86 | validate | done |
| DATA-25 | `tools/port/{extract-baseline,align,resolve}.mjs`, `alignment-table.tsv` | unit/align | done (508 match, 6 override, 0 mismatch; overrides and labels re-checked by the independent tests in unit/content-findings) |
| DATA-26 | `tools/port/porting-log.md` (+ `porting-notes.md`) | unit/align | done |
| DATA-27 | `data/audio/tuhfa.json` | — | partial — follows the §5.x collection shape (`items[]` + `segments`) instead of top-level `bayt/chapter/full` |
| DATA-30 | `data/plan/baqarah.json` | validate | done |
| DATA-40…42 | `core/grading.js` | unit/logic | done |
| DATA-43 | `store.prune()` | — | partial — implemented, not load-tested |
| DATA-44 | `core/backup.js mergeKv/mergeEvents` | unit/logic | done |
| DATA-50…52 | `core/store.js` | e2e namespace, lint | done |
| DATA-53 | `ui.initPage` → `platform.persist()` | — | done |
| DATA-71 (was DATA-54) | BroadcastChannel + `visibilitychange` | — | done |
| DATA-54 with REC-20 (2026-12-23) | `core/diag.js` (no flush after `pagehide` until `pageshow`) | `e2e/lock-tester` (DATA-54 case), `unit/diag` | done |
| DATA-60/61 | `core/backup.js`, `schemas/backup.schema.json` | unit, e2e | done |

## 5 Audio

| ID | Where | Test | Status |
|---|---|---|---|
| AUD-01…03 | `core/audio.js` | e2e (one element) | done |
| AUD-04 | sequence via `ended`; gaps recorded in `audio.gaps` | — | partial — ≤ 300 ms not measured (TST-21) |
| AUD-05 | src+play() synchronous in tap handlers | — | done |
| AUD-06/07/10 | retry on `canplay`, blob fallback, early-end recovery | — | partial — implemented, not tested with fake media |
| AUD-08, 09, 11, 13, 14 | `core/audio.js` | — | done |
| AUD-12 | custom slider in `pages/listen.js` | lint (no range input) | partial — drag-does-not-scroll not automated |
| AUD-15 | `currentBayt()` from segments + offsets | — | done |
| AUD-16 | — | — | deferred — needs a real iPhone; limitation stated on «عن الموقع» and README |
| AUD-30 (§5.3) | `tools/check-audio.mjs` (rules 1–8, cross-correlation) | run on provided files: pass | partial — TST-35 synthetic bad files not written |
| AUD-31 (§5.3) | `check-audio.mjs --waveforms` | — | done |
| AUD-32 (§5.x; was a second AUD-30) | `data/audio/index.json` collections + reciters, `audio-cache.collection/collectionsOfType` | — | partial — fixture `quran`/`lesson` collections test not written |
| AUD-55 (§5.x; was AUD-33) | `audio-cache.quranItem(sura, aya)` | — | partial — hook exists; no Quran button yet (none shown without a collection, as required) |
| AUD-54 (was AUD-32) | — | — | deferred (later phase) |
| AUD-33 | per-collection permission, `release-check.mjs` | — | done |
| AUD-34 | `data/audio/minshawi.json`, `tools/audio/import-recitation.mjs`, `schemas/recitation-segments.schema.json`, `validate-data.mjs` | unit/range, TST-10 | done |
| AUD-35 | clips in `core/audio.js` | e2e range (TST-71) | done; real AAC playback and background timers need real devices |
| AUD-36 | per-collection audio in `tools/build.mjs`, `sw.template.js` | build, e2e TST-36 | done |
| AUD-37 | `extras` on part items: `tools/audio/recitation.mjs`, schema, validator, `range-logic.js` | unit TST-72 | done |
| RNG-15…19 | `core/range-logic.js` (`coveredWholeSuras`, `selection`, `buildRange`, `extraUnits`), `pages/range.js` | unit + e2e TST-72 | done |
| STG-23/24 | `core/stage.js` (MAX), `app.css` (floating controls) | e2e TST-71 (STG-05 on a smaller screen) | done |
| STG-25…29 | `core/stage.js` (`onClick`, `onUp`, `relayout`, `follow`, `mark`, «تسميع» through `store.js`), `app.css` (`.st-body.scroll`, `.w.hid`, `.st-memo`) | e2e TST-73 | done (v2.4; STG-05 paging removed) |
| RNG-20 | `pages/range.js` (`toPlayer`) | e2e TST-73 | done |
| RNG-21/22 | `pages/range.js` (`step`, `jump`, `RESUME`) | e2e TST-74 | done |
| STG-32/33, NFR-TYP-07 | `core/stage.js` (`wordAt`, `wLen`, `mark`), `materials/quran.js`, `materials/poem.js` (`t0`, `t1`), `app.css` (`--lh-q`); `tests/render/` + `render-check.yml` (Core Text screenshots) | e2e TST-71 (one word, it moves), TST-75 (bayt); mark placement by eye on an iPhone | done |
| STG-34 | `core/stage.js` (`wordAt`, `setWords`), `materials/quran.js` (`wds`), `content.js` (`loadWords`), `tools/audio/import-words.mjs`, `sw.template.js` | e2e «STG-34», validate (`import-words --check`) | done for the 16 parts (78–91 % of later phrase starts within 0.3 s of the checked cue, median 0.02–0.07 s); the Tuhfa: 61 abyat, first word within 0.3 s of every measured bayt start (median 0.15 s) |
| DEP-11 | `.github/workflows/trial-cloudflare.yml` | first run | done |
| STG-30/31 | `core/stage.js` (`paintTaf`, `setTafsir`, `open(…, { ready })`), `app.css` (`.st-taf`, `.st-big`) | e2e TST-74 | done |
| AUD-38/39 | `core/audio.js` (`st.loading`, `abs`, `clipWatch`, slow notice) | e2e TST-74 (AUD-38); AUD-39 by reading | done |
| AUD-42, DEP-10 | `tools/audio/fetch-audio.mjs`, `hosting.json`, `build.mjs --audio auto`, script `build:site` | local build with the files | waiting for the owner's Cloudflare set-up |
| TAF-01/02, LIC-24 | `tools/import-tafsir.mjs`, `data/tafsir/`, `sw.template.js`, `content.js` (`loadTafsir`) | validate (`--check`), e2e TST-74 | done |
| RNG-01…14 | `pages/range.js`, `core/range-logic.js`, `core/seekbar.js`, `site/range/` | unit/range (TST-70), e2e range (TST-71) | done; audio not published (LIC-23, OWNER-9) |
| STG-01…22 | `core/stage.js`, `pages/range.js` | e2e range (TST-71) | done; iPhone fallback and wake lock need real devices |
| LIC-23 | `.gitignore`, `permission.json` (`owner-decision`), `build.mjs`, `release-check.mjs` | release-check | decided 2026-11-29 (OWNER-9); rights question open |
| AUD-40 | `config.json audio.enabled=false`, build drops audio | e2e TST-36 | done |
| AUD-41 | `.gitignore *.mp3`, release-check | release-check | done |

## 6 Offline / PWA

| ID | Where | Test | Status |
|---|---|---|---|
| OFF-01 | `site/manifest.webmanifest`, `tools/icons.mjs` (51 KB icons) | — | partial — `start_url`/`scope` are `./?source=pwa` / `./` (equal to `/` at the apex; keeps ARCH-01 sub-path support) |
| OFF-02 / 02a | `site/sw.template.js`, `tools/build.mjs` | e2e offline | done (TST-24b proxy test deferred) |
| OFF-03 / 04 | install precache, navigation fallback | e2e offline | done |
| OFF-05 | build budget (482 KB now) | build | done |
| OFF-06, 09 | `audio-cache.cacheItem/warm` | — | done |
| OFF-07 / 08 | SW `rangeResponse` | e2e Range (206/416, no 206 stored) | done |
| OFF-10 | `core/sw-client.js` | — | partial — two-tab update test (TST-24) not automated |
| OFF-11 / 12 | SW activate, registration after load | — | done |
| OFF-20…22 | `audio-cache.downloadAll/deleteAll/cachedCount`, settings | — | partial — TST-25 not automated |
| OFF-24 | `ui.initPage` banner, `audio` notCached toast | e2e offline | done |

## 7 Non-functional

| ID | Where | Test | Status |
|---|---|---|---|
| NFR-PERF-01 | — | — | deferred (advisory Lighthouse) |
| NFR-PERF-02 | small pages, no framework | — | partial — transfer to `load` not measured |
| NFR-PERF-03 | build budget check | build | done |
| NFR-PERF-04 | cached events, CSSOM bars | — | partial — 20 000-event timing not measured |
| NFR-PERF-05 | `tools/fonts.mjs` self-hosting, swap | — | owner — WOFF2 files missing (CONTENT-TODO) |
| NFR-A11Y-01 | `a11y` axe test | skipped locally (axe-core not installable here), runs in CI | partial |
| NFR-A11Y-02 | CSS min sizes | a11y target-size | done |
| NFR-A11Y-03 | theme tokens; grade tags in text | unit/contrast | done |
| NFR-A11Y-04…05, 07…09 | CSS + ARIA tabs, `role=status` toasts | lint | done |
| NFR-A11Y-06 | `.wrap` clip | e2e (8 checks incl. 200 % text) | done |
| NFR-TYP-01 | `app.css` font roles, `fonts.mjs` | — | owner — font files |
| NFR-TYP-02…04, 06 | `.qtext/.frag.qf`, `﴿n﴾`, bayt layout, logical props | lint | done |
| NFR-TYP-05 | Arabic punctuation | lint | done (Latin only for domain, email, browser and font names in text given by the requirements) |
| NFR-THM-01…03 | tokens, `data-theme`, inline script + CSP hash | lint (hash) | done |
| NFR-BRW-01 | — | — | owner (TST-50 on devices) |
| NFR-PRV-01…06 | CSP meta, analytics DNT/GPC, escaping, referrer | e2e (0 CSP violations), unit (import validation) | done |

## 8 Content and licensing

| ID | Where | Status |
|---|---|---|
| LIC-01 / 02 | Tanzil import, notice on «عن الموقع» and in data | done |
| LIC-03 | — | not used (MAY) |
| LIC-04 | `validate-data.mjs` page checks | done |
| LIC-05 | alignment + porting log | done |
| LIC-10 | `import-poem.mjs`, byte check | done |
| LIC-11 | «قيد المراجعة» fallback, `release-check --accept-review` | done (fallback; verification is owner) |
| LIC-20 | audio off, `permission.json`, release-check | done (fallback; permission is owner) |
| LIC-21 | `S.credit.audio` | done |
| LIC-22 | `tools/audio/cut.mjs` + `segments-baseline.json` | partial — not verified to reproduce the provided files byte-for-byte |
| LIC-30 | `assets/fonts/LICENSES/`, hadith «رواه البخاري» | done — fonts and their OFL texts are in `assets/fonts/` |
| LIC-31 | README «Licenses», `LICENSE` | done |

## 9 Deployment

| ID | Where | Status |
|---|---|---|
| DEP-01 | `.github/workflows/deploy.yml` (gated) | partial — Pages must be enabled by the owner |
| DEP-02…07 | — | owner (CONTENT-TODO §4–5) |
| DEP-08 | max-age handled by OFF-02a | done |
| DEP-09 | tag → deploy, `release-check.mjs` | done |

## 10 Tests

| ID | File | Status |
|---|---|---|
| TST-10/11 | `tools/validate-data.mjs` | done |
| TST-12 | `tools/content-lint.mjs` | done |
| TST-13 | `tests/e2e/a11y.test.mjs` | partial (axe in CI only) |
| TST-14 | e2e + a11y | done (Chromium only) |
| TST-15/16 | `tests/unit/*` | done |
| TST-20 | e2e (hub, exam, random, history, plan, settings) | partial — subset |
| TST-21 | — | deferred (fake-media harness) |
| TST-22 | e2e Range | done |
| TST-23 | e2e offline | done (cached-bayt playback offline not automated) |
| TST-24 / 24b / 25 | — | deferred |
| TST-26 | build budgets | partial (installability check not automated) |
| TST-27 | e2e CSP | partial (GPC/DNT check not automated) |
| TST-28 | e2e namespace | partial (blocked storage, 20 k events not automated) |
| TST-30 | — | deferred (baqarah-3 fixture) |
| TST-31/32/36/40 | e2e | done |
| TST-35 | `check-audio.mjs` | partial (synthetic bad files) |
| TST-50 | — | owner (devices) |
| TST-60 | `tools/release-check.mjs` | done |
| WebKit / Firefox projects | — | deferred — only Chromium is available here |

## 3.12 Reciting by voice (REC)

| ID | Where | Test | Status |
|---|---|---|---|
| REC-01 | `assets/js/rec/worker.js`, `core/recite.js`, `tools/asr/vendor.mjs`, `tools/asr/export.py`, `tools/build.mjs` (speech model), `sw.template.js` | TST-76; trial deployment | done (trial) |
| REC-02 | `tools/asr/bench.py`, `tools/asr/score.mjs`, `tools/asr/node-check.mjs`, workflows `asr-bench`, `model-export` | the benchmark itself | round 1 done |
| REC-03 | `core/recite-check.js` | unit TST-76 | done |
| REC-04/05 | `pages/exam.js` (`recitable`, `recHtml`, `recTap`, `setGrade`), `strings.ar.js` (`exam.rec`), `app.css` (`.rec`) | e2e TST-76 | done (trial) |
| REC-06 | — | — | waiting for a poetry model |

## v3.0 Usability (review of 2026-12-22, `docs/reviews/2026-12-22-usability.md`)
| ID | Where | Test | Status |
|---|---|---|---|
| NFR-FEEL-09 | `pages/hub.js`, `core/go.js`, README «Site map» | `e2e/map` HUB-11…14 | done |
| NFR-FEEL-10 | process: a separate review agent before a release | the review report | done (first review) |
| HUB-11 | `pages/hub.js`, `core/strings.hub.ar.js` | `e2e/map` HUB-11 | done |
| HUB-12 | `pages/hub.js` (`cont`) | `e2e/map` HUB-12 | done |
| HUB-13 | `core/go.js`, `pages/plan.js`, `pages/quiz.js`, `pages/mushaf.js`, `pages/matn.js` | `e2e/map` HUB-13 | done |
| HUB-14 | `pages/range.js` | `e2e/map` HUB-14 | done |
| HIS-12, HIS-13 | `pages/history.js` | `e2e/map` HIS-12 | done |
| RNG-43, RNG-44 | `pages/range.js` (`recentUi`, `fill`), `core/materials.js` (`who`) | `e2e/map` RNG-43, `e2e/range` MAT-01…05, `e2e/reciter` | done |
| OFF-30, OFF-31 | `core/offline-pack.js`, `pages/settings.js`, `tools/build.mjs` (`pack.bytes`), `core/strings.ar.js` | `e2e/map` OFF-30 | done |
| QZ-18 | `pages/quiz.js` | `e2e/map` QZ-18 | done |
| GEN-10, GEN-11 | `core/fmt.js` (`num`, `digits`, `count`, `noun`), `core/ui.js`, strings | `unit/fmt`, `e2e/review` | done |
| MAT-07, DATA-63 | `core/strings.range.ar.js`, `core/materials/quran.js`; `tools/import-tanzil.mjs` | `unit/fmt`, `e2e/reciter`, `e2e/review` | done |
| MSH-18, MSH-19, MTN-09 | `core/imm.js`, `pages/mushaf.js`, `pages/matn.js`, `app.css` | `e2e/review` | done |
| EX-42, RNG-42, NFR-PERF-07, NFR-A11Y-10 | `pages/exam.js`, `app.css`, matn/mushaf HTML | `e2e/review` (TST-106) | done |
| REC-18 | `tools/asr/{tajweed-check.mjs,tajweed-judge.py,tajweed_text.py,tajweed-model.py,tajweed-qdat.py,khatma-unpack.py,khatma-check.mjs,agree.mjs,real-sets.py,real-score.mjs}`, `asr-bench` job `tajweed` | `unit/asr-tajweed` (TST-117); in the job, `tajweed-judge.py --selftest` and `tajweed_text.py` | measured 2026-12-23 (docs/RECITATION.md); the trial in the page is next (owner 2026-12-24) |
| REC-20 | `core/diag.js`, `core/recite.js`, `core/audio.js`, `core/backup.js` (left out), `pages/admin.js`, `core/strings.admin.ar.js` | `unit/diag`, `e2e/diag` (TST-107) | done (trial: the owner's iPhone log pending) |
| REC-24 | `tools/asr/tuhfa-readers.{py,json}`, `tools/asr/tajweed-bench.sh` (clips per case), `asr-bench` job `tajweed` (`tuhfa-r1`, `tuhfa-r2`) | `unit/asr-readers` (TST-130) | measured 2026-12-25 (docs/RECITATION.md) |
| REC-25 | `tools/asr/tasmee-check.py`, `tools/asr/tilawa-check.mjs` (v6), `tools/asr/donor.py` (`bench.py`), `tools/asr/tajweed-models.sh`, `tools/asr/tajweed-bench.sh`, `asr-bench` job `tajweed` | `unit/asr-tasmee` (TST-149) | measured 2026-12-26 (docs/RECITATION.md) |
| REC-26 | `tools/asr/stream.mjs`, `tools/asr/stream-check.mjs`, `tools/asr/node-check.mjs` (`--live`: `shown`), `tools/asr/bench.py` (`at`), `tools/asr/tajweed-bench.sh` | `unit/asr-stream` (TST-150) | measured 2026-12-27 (docs/RECITATION.md) |
| REC-27 | `rec/known.js` (`hear`, `LIMIT`), `rec/worker.js`, `tools/asr/node-check.mjs` | `unit/asr-limit` (TST-151) | done 2026-12-30; tried with the real model on a laptop, not on a phone |
| REC-28 (2026-12-28) | `rec/live.js`, `core/recite-check.js` (`hole`, `j`, `matched`, `before`, `again`), `core/free-logic.js` (`lost()`, `hit`, `LOSTW`, `missed`), `core/recite.js`, `core/rec-card.js` (`mine`, `pick`), `pages/{exam,random,quiz,plan}.js` (grade buttons), `core/strings.rec.ar.js` | `unit/live`, `unit/free`, `unit/lost-random` (TST-152); `e2e/recite`, `e2e/quiz-voice` (TST-153) | done |
| FRE-09 (2026-12-28) | `pages/mushaf.js` (`piece`, `finish`, `keep`, `result`, `fmark`/`fcls`), `core/strings.mushaf.ar.js`, `core/strings.rec.ar.js` (`SREC.part`, `legend[4]`) | `e2e/free` (TST-154) | done; not tried on a phone (the fault was never reproduced) |
| TST-155 (2026-12-29, clean-up step 0) | `tests/unit/dead-css.test.mjs`, `tests/lib/style-snap.mjs` | `unit/dead-css` (TST-155) | green since step 2 of `docs/plans/2026-12-29-cleanup.md` |
| NFR-PERF-03 amended: JS packed on tokens (clean-up step 1, 2026-12-29) | `tools/lib/pack-js.mjs`, `tools/build.mjs` (`importsOf` reads the packed `import`) | `unit/pack-js` | done; no behaviour change meant |
| Clean-up step 2 (2026-12-29): dead and repeated CSS, `share`, two unused imports | `app.css`, `core/platform.js`, `pages/exam.js`, `pages/privacy.js` | `unit/dead-css` (TST-155), `tests/lib/style-snap.mjs` | done |
| OFF-05g (2026-12-29, clean-up step 4) | `tools/build.mjs` (`TOOLS_ONLY`, `SKIP`, `packBody`) | `unit/precache` (OFF-05g) | done |
| NFR-PERF-08, TST-156 (2026-12-29, clean-up step 5); ids AUD-54, AUD-55, DATA-71 (step 7) | `tools/build.mjs` (the budget table), `tests/unit/hafs-font.test.mjs` (the 50 KB floor) | `unit/hafs-font` (TST-156) | done; step 3 of the plan put off |
| AUD-53, RNG-45; AUD-03 amended | `core/audio.js` (`keep`, `unlock`, `still`, `setKeep`, `holdAt`, `release`, `pause`, `skip`), `core/audio-session.js` (`wav`, `playing` during a turn), `pages/range.js` (`ui:hold`, turn by voice when hidden, `lost`), `pages/admin.js` «تجربة الشاشة المقفلة», `core/strings.admin.ar.js` | `unit/hold`, `e2e/lock`, `e2e/lock-tester` (TST-108); `e2e/range` TST-102/104 | done here; trial on the owner's locked iPhone pending (plan list A) |
| VIS-01…07; NFR-PERF-03 (CSS 44 KB), NFR-TYP-01, NFR-THM-02 amended; HUB-07, HUB-12 restyled | `app.css` (tokens, plate, `.ic`, `.lift`, `.sec > h2`, player, reading frame, grades, `.mu` text colours), `assets/icons/ui.svg`, `assets/icons/girih.svg`, `core/ui.js` (`icon()`, footer), `pages/hub.js`, `pages/range.js` (player markup, `#pp` icon), `strings.hub.ar.js`, `strings.range.ar.js`, `index.html` (plate, preloads, `theme-color`), every page's `theme-color`, `manifest.webmanifest`, `assets/fonts/amiri-{400,700}.woff2` (subset), `tools/fonts/subset-amiri.py`, `tools/build.mjs` | `e2e/visual` (TST-110), `unit/contrast`, `unit/fonts-subset`, `unit/icons`; `e2e/range`, `e2e/a11y` | done (WebKit render check pending: `render-check` workflow) |
| Review 2026-12-23 on mobile step 1/2 and VIS-*: AUD-53, REC-20/DATA-54, SET-04, VIS-06, HUB-07, NFR-THM-02 amended | `core/audio.js` (a system pause of the silence ends the turn — `pause` listener, `kStop`, `mk`; `KEEP_MAX` 3 min `keep cap`), `core/diag.js` (`flush`: the page-left check before the read and the write, lines back to the queue), `core/backup.js` (`KV_SCALAR`), `app.css` (plain `content` for `.g.*::before`), `manifest.webmanifest` (`theme_color` `#0f3f37`), `core/ui.js` (doc comment back on `initPage`) | `e2e/lock` (TST-108: system pause, both ways), `unit/diag` (TST-107), `unit/logic` (SET-04 round trip), `e2e/visual` (TST-110: iPhone install steps, grade signs) | done; the 3-minute cap has no test of its own (it would wait 3 minutes) |
| VIS-03…07 amended 2026-12-23 (owner: «اعملهم» — the tester's list of what was missing against the mockups) | `pages/hub.js` (`cont`: second lines, `loadMeta`, `juzOfPage`, `items`/`isDone`), `strings.hub.ar.js` (`contPages`, `sep`, `contWhere`), `pages/range.js` (pick row, `#pickBtn`, order, `.opts`, `#toTest`/`testLink`, `remember` keeps `t`), `materials/quran.js` and `materials/poem.js` (`test()`), `docs/MATERIALS.md`, `strings.range.ar.js` (`change`; `usage` gone), `strings.ar.js` (`listen.loop` without ↻), `core/ui.js` (back link), `pages/exam.js` (head, score bar, badge), `pages/quiz.js`, `pages/random.js` (badge), `app.css` (`.pick`, `.opts`, `.ctls`, `.nowbar` both edges, `.gradetag`, `.score`, `.homelink .i`, `button.g`, `.tx.on .n`, `#rangeP`; room: `--pad` removed, `--f-display` named once, three rules merged) | `e2e/visual` (TST-110, 7 new cases), `e2e/map` (HUB-12 title), `e2e/range` (TST-21: the bar on screen at either edge) | done |
| VIS-04, VIS-07, EX-01 amended 2026-12-23 (the tester's and reviewer's findings on the mockup details); VIS-06 badge on «أكمل بعد الآية» | `pages/range.js` (`stay()` takes a selector; units, «من», «إلى», sura, previous/next range; `savePrefs` keeps `t`; `pinUi`: `.pin`, `--bh`; loop/speed/«دورك» inside `.now`), `pages/hub.js` (`cont`: `rp.t`), `materials/quran.js` (`test()`: none when b < a), `pages/quiz.js` (`tag()` on both cards), `app.css` (`.nowbar` safe area, `.pin`, toasts over `--bh`, `scroll-padding-block-end`, `.ask` no longer a line of its own; room made) | `e2e/visual` (TST-110: controls under the finger with `overflow-anchor: none`, the hub's line names what it opens, the wrapping range has no «اختبرني», the pinned player and the toast, the «أكمل بعد الآية» badge) | done |
| RNG-46; MAT-05 retired; MAT-04, RNG-40, VIS-05, VIS-07 amended (owner 2026-12-23: «نص المدى ممكن نشيله … الترديد ممكن يتحط في المشغل ايكون واحدة زي السرعة») | `pages/range.js` (no `#textBox`; `delete prefs.text`; `#echoBtn`, `echoUi`, `menu`, `#echoes`; a list closes on a choice, a press anywhere else (document `pointerdown`), focus leaving it (`focusout`), Escape anywhere (document `keydown`), its height capped by the room above its row; `stay()` simplified; `readHtml` keeps MAT-06), `core/strings.range.ar.js` (`echoShort`; `text`, `textWait` gone), `core/materials/quran.js` and `poem.js` (`text()` gone), `app.css` (`.mn` a size container, `.speeds` over the player and scrolling, options 2.75 rem, the narrow row by `@container`, `#echoBtn` fixed width and pressed look; `#text`, `.tx.on`, `.qt` gone), `assets/icons/ui.svg` and `docs/design/icons.svg` (`i-echo`), `docs/MATERIALS.md` | `e2e/range` (TST-111 «RNG-46», RNG-40/41 and MAT tests), `e2e/feel` TST-101 c, `e2e/visual` TST-110, `e2e/lock`, `e2e/lock-tester`, `unit/logic` (SET-04 old backup), `unit/icons` | done |
| DATA-64, CNT-03, CNT-04, QZ-19, OFF-32, LIC-32; CNT-01, EX-41, QZ-11 amended (owner 2026-12-23: «نكمله ل باقي السور و يبقى فولدابل», answers 3, 6, 7; `docs/plans/2026-12-23-outlines.md` steps 1–2) | `data/source/outlines/002.json` (was `baqarah.json` + the outlines of `baqarah-1…4`), `data/source/outlines/aims-biqai.json` (the 114 aims, CNT-04; `quotes` of suras 10 and 82 added; `show` of suras 10, 68, 80, 82, 95: the quotations as `[[q:…]]` references, reviewer 2026-12-23), `tools/lib/outlines.mjs` (`checkSura`, `checkAims`, `quoted`, `haystack`, `cleanText` (Simple-Clean), `quranRuns`, `LIMITS`, `BOOKS`, `LEAD`), `tools/write-outlines.mjs`, `schemas/outline.schema.json` (`aim.ayat`), `schemas/outline-index.schema.json`, `site/data/outlines/002.json` + `index.json` (generated), `site/data/exams/baqarah-1.json`, `-2.json` (`by`/`review`), `baqarah-3.json` (rub' 6: one typed phrase now a reference), `tools/validate-data.mjs` (outlines; `aim.ayat` is Tanzil's, the aim's references resolve), `tools/content-lint.mjs` (outlines, `plainQuotes` from the source), `core/content.js` (`loadOutlineIndex`, `loadOutline`), `pages/quiz.js` (`loadWritten`: outlines per sura, aims only with a section shown, Quran order, the span's load number `gen` dropping late results, no wait: the tab at once from the precached index with «جارٍ التحميل…» until the files arrive, removed only when nothing belongs, focus kept (`keep`), a stale failed text load ignored; `summaryHtml`: headings, aim line with its references resolved from `aim.ayat`, `src`), `strings.quiz.ar.js` (`rounds.summary`, `sec`, `aim` (name, author), `books` ([author, book]), `oursAim`), `app.css` (`.sum a, .aim a` padding: tap target), `CONTENT-TODO.md` §8, `pages/about.js` + `strings.pages.ar.js` (`outlinesH`, `outlines`, `masaid`), `tools/build.mjs` (precache rule, pack size), `sw.template.js` (keep-once rule), `core/offline-pack.js` (the index's files) | done (TST-112, TST-24); the content of suras other than al-Baqarah and the aims are plan steps 4–5; the fold (QZ-20) is step 3 |
| CNT-03, CNT-04, TST-112 — the pilot (owner 2026-12-23, answer 3: «الميسر + مقصد كل سورة»; `docs/plans/2026-12-23-outlines.md` step 4) | `data/source/outlines/001.json`, `003.json`, `078.json`, `103.json` … `114.json` (new, ours, from «التفسير الميسر», unreviewed), `site/data/outlines/` the same 15 + `index.json` (generated by `tools/write-outlines.mjs`), `tests/unit/outlines.test.mjs` (j: every source copied; l: the pilot), `tests/e2e/quiz-written.test.mjs` (g, the juz' 30 aims, the late-arrival test on sura 4) | done; the grain, the fold and its default state wait for owner questions 1, 2, 4, 5 (pictures made, not in the repo) |
| QZ-20; CNT-03, CNT-04, LIC-24, QZ-19 amended (owner 2026-12-23, answers with pictures: Q1 «C مستويين», Q2 «B كله مقفول», Q4 «A مفصّل», Q5 «B أيوه، مطوية», Q6 «B نكمّل لحد ما يتم», Q7 «B اللي قال عليه أحسن»; `docs/plans/2026-12-23-outlines.md` step 3) | `core/fold.js` (new: `fold`, `items`, `link`, `withAll`, `watch` — the folds, the list of points and the open-all button of both pages, state in `st.fold`), `pages/quiz.js` (`summaryHtml`: a fold per sura, its aim and section folds inside, one section held by the sura's fold; look-alikes carry their sura; `keep` keeps the focus on a summary; compacted for the budget: `BT`/`DV`/`RW`/`SP`/`BE`/`MS`/`BA`/`PS`, `$`, `grades3`, `put`, `vname`, `renderRound` → `paint`), `pages/exam.js` (`summaryHtml`: every block a fold; `watch` on `#qs`), `core/strings.ar.js` (`S.exam.openAll`, `closeAll`), `assets/css/app.css` (`details.sum`: a closed fold one row), `tools/lib/outlines.mjs` (`tafsirHay`, the four-word check against «الميسر» for `basis: "muyassar"`; `LEAD` takes «وأحسن من هذا…»; `first`), `data/source/outlines/aims-biqai.json` (15, 50, 53, 57, 59, 69, 73, 74, 77, 78, 84, 86, 101, 114), `data/source/outlines/{001,003,078,104,107,111,113}.json` (the checker's ten rewordings), `site/data/outlines/` (regenerated) | `e2e/quiz-written` «QZ-20 a–e», `e2e/feel` «TST-101 d», `a11y` (fold open), `unit/outlines` «TST-112 g4, m» (TST-113) | done |
| CNT-03, TST-112 — wave 1, batch 2 (owner 2026-12-23, Q4 «A مفصّل»; `docs/plans/2026-12-23-outlines.md` step 5) | `data/source/outlines/004.json`, `005.json` (new, ours, from «التفسير الميسر», unreviewed), `site/data/outlines/004.json`, `005.json`, `index.json` (generated by `tools/write-outlines.mjs`), `tests/e2e/quiz-written.test.mjs` (the late-arrival test on sura 36) | written; the batch's content check applied 2026-12-24 (5 wrong, 34 doubtful items, 2 titles and the 7 optional rewordings; 4:157–159 / 160–161 re-cut; all pass the tool's checks, `unit/outlines` «n»); the wave's review sample and the aim comparison to follow |
| CNT-03, TST-112 — wave 1, batches 3 and 4 (owner 2026-12-23: «نكمله ل باقي السور», Q4 «A مفصّل»; `docs/plans/2026-12-23-outlines.md` step 5) | `data/source/outlines/006.json`, `007.json`, `008.json` (new, ours, from «التفسير الميسر», unreviewed), `site/data/outlines/006.json`, `007.json`, `008.json`, `index.json` (generated by `tools/write-outlines.mjs`), `tests/unit/outlines.test.mjs` («o») | written 2026-12-24 (78, 94 and 34 items); the tool, the scans and `quiz-written.test.mjs` pass; the batch's content check applied 2026-12-24 (1 wrong and 15 doubtful items, no title, and the 5 optional rewordings — 21 items reworded by script, none re-cut; all pass the tool's checks, `unit/outlines` «o»); the stale `note` of the 20 «الميسر» sources corrected (no aim in an outline file, DATA-65); the wave's review sample to follow |
| QZ-20, SET-04, TST-112, TST-113 amended (reviewer and tester of QZ-20, 2026-12-23) | `core/backup.js` (`KV_KEY`: `quiz`, `quiz:g`, `exam:<id>:r<n>`; shapes `quiz`, `quiz:g`, `FOLD`; `mergeKv` `quiz:g` union), `pages/exam.js` (folds saved without `updatedAt`), `core/fold.js` (`fold`: `role="heading"` with a level; `withAll(h, p)`: the row while pending; `watch`: a fold toggled keeps its summary in place, the page keeps its height when it cannot scroll back), `pages/quiz.js` (one key per section in every view; `held`: late files keep the first fold on the screen in place; `keep`: the focus on «افتح الكل»; `head`: the lines under the picker before the text), `core/hifz-plan.js` (new: `today`, `K`, `R`, `I`, `Rnow`, `rollDay`, `nearNext`, `farDue`, `gate`, `plan` moved out of `hifz-logic.js`, which re-exports them — the quiz graph −7.4 KB), `assets/css/app.css` (`.rounds:empty::before`); re-review: `core/backup.js` (`stage:prefs`; `DEVICE_ONLY` skipped), `pages/quiz.js` (`save` stamps `updatedAt`; `pend` counts the files, the row only for more than one; `inSpan`), `pages/exam.js` (`renderRound` drops the kept height) | `unit/logic` SET-04, `e2e/diag` (device-only keys), `e2e/quiz-written` «QZ-20 b, h, i, j», `e2e/feel` «TST-101 d», `a11y` (Tuhfa exam, headings) | done |
| DATA-65, CNT-05, LIC-33, QZ-21, OFF-33, TST-114, TST-115; QZ-19, QZ-20 amended (owner 2026-12-24: «فيه مصادر تانية ناخد منها مقصد السورة … و ناخدها كاملة عندنا بدل اللينك ده»; the source: «المختصر في التفسير» (مركز تفسير), QuranEnc's edition — «تمام خدها و زودها عندك يلا»; no asbab, no permission requests now; `docs/plans/2026-12-24-sura-intro.md` phase 1) | `data/source/mokhtasar/aims.json` (the 114 lines, by the lead; not edited), `tools/lib/sura-info.mjs` (`build`, `PIN`, `PAGE`), `tools/import-sura-info.mjs`, `schemas/sura-info.schema.json`, `site/data/sura-info.json` (generated), `package.json` (`validate`, `import:sura-info`), `tools/validate-data.mjs`, `core/content.js` (`loadSuraInfo`), `pages/quiz.js` (`loadWritten`: an aim block for every sura of the span; `summaryHtml`: the two lines; `held`: the sura's own fold stays, the page keeps its height; the note while files are coming), `core/strings.quiz.ar.js` (`aimM`, `mokh`, `ver`, `oursAim`), `pages/about.js`, `core/strings.pages.ar.js` (`mokhH`, `mokh`, `mokhLink`, `outlines`), README (map, layout, Licenses), `CONTENT-TODO.md` §9, `tests/unit/sura-info.test.mjs`, `tests/e2e/quiz-written.test.mjs`, `tests/e2e/update.test.mjs` | built, default placement; waits for the owner's answers with pictures (placement, al-Biqa'i's sentence, facts line, how far on QuranEnc's terms alone), the tester and the reviewer; not committed |
| LIC-24, TAF-01, TST-116 (owner 2026-12-24: «شيل الرقم مش فارقة») | `data/source/tafsir/muyassar/004.json` (the stray «110» at the end of 4:86 removed — the one correction of an import artefact), `site/data/tafsir/muyassar/004.json` (re-imported), `tools/import-tafsir.mjs` (fails on a commentary ending in digits, writes nothing for that sura) | `tests/unit/tafsir.test.mjs` «TST-116 a, b»; validate (`--check`) | done; not committed |
| DATA-64, DATA-65, CNT-04 amended — `aim` out of the outline files (lead 2026-12-24, after QZ-21) | `tools/lib/sura-info.mjs` (`checkAims`, `LEAD`, `BOOKS`, `AIM_MAX` moved here), `tools/lib/outlines.mjs` (no `aim` key in a source, none shipped; exports `plain`, `spellings`, `SHAMELA`, `BRACKET`), `tools/write-outlines.mjs`, `tools/validate-data.mjs`, `tools/content-lint.mjs`, `schemas/outline.schema.json`, `site/data/outlines/*.json` (regenerated), `CONTENT-TODO.md` §8, §9 | `unit/outlines` «TST-112 a, g, g2–g4, l», `unit/sura-info` «TST-114 g», `e2e/quiz-written` «CNT-04» | done; not committed |
| CNT-03, LIC-24, TST-112 amended — the wide check (lead 2026-12-24, under rule 4 of `CLAUDE.md`) | `tools/lib/outlines.mjs` (`forms`, `quoted3`: three words in a row of the item's own verses, of a title's section; attached letters, the alif of tanwin, dagger alifs and open ta folded; `copied`: «الميسر» with «السموات» and the alif of tanwin folded; the four-word rules kept) | `unit/outlines` «TST-112 e, f, m» changed, «p–v» new | done; not committed; the 102 runs found in the sources of suras 2–42: see the next row but one |
| QZ-20, QZ-21, LIC-33 amended (reviewer of QZ-21, 2026-12-24; the owner's answers with pictures the same day: «الاتنين», «كمان صفحة «عن السورة»») | `pages/quiz.js` (`add`: a fold opened during the wait is carried to the section's key, the focus kept; `loadSuraInfo` here, asked once, a failure not kept), `core/content.js` (`loadSuraInfo` removed), `pages/about.js` (the date of the last update through `fullDate`), `docs/plans/2026-12-24-sura-intro.md` (built note, the answers, step 5: the page «عن السورة» for the planner) | `e2e/quiz-written` «QZ-20 k», «LIC-33» | done; the page «عن السورة» not built (next step, planner); production answered by the owner 2026-12-24 («اه اللي عالتجربة هنزله عالموقع الرسمي لما نجهز»): with the rest, on QuranEnc's terms, when he says «انشر»; not committed |
| SUR-01…06, OFF-34, DATA-66, MSH-20, RNG-47, HUB-15, TST-118, TST-119; QZ-21, DATA-51, NFR-FEEL-09 amended (owner 2026-12-24: «كمان صفحة «عن السورة»»; his answers with pictures the same day: «C الاتنين», «A أيوه، زرار تالت», «A ومعاه ترتيب النزول», «A مطوية», «A لأ», «A أيوه»; TST-117 kept for the collaborator's pull request #17) | `site/sura/index.html`, `pages/sura.js` (new page: the list of suras, the facts line, the two aim lines, the row of links, the outline folded, `sura:view`, the outline added below and asked for again on `online`), `core/strings.sura.ar.js`, `core/fold.js` (`aims`: the two aim lines drawn once), `pages/quiz.js` (calls `aims`; «عن السورة ←» at the end of each sura's fold), `core/strings.quiz.ar.js` (`about`), `core/go.js` (`go.about`, `aboutLink`, `goRow(…, s, name)`), `pages/mushaf.js` (`links()`: the row after a turn and a tap; the link in the tafsir sheet), `pages/range.js` (`#toAbout`, `testLink` sets both links), `core/materials/quran.js` (`about()`), `core/strings.ar.js` (`S.go.about`, `aboutOf`), `core/backup.js` (`sura:view`), `tools/lib/sura-info.mjs` (`facts()`: `type`, `order` from `data/source/quran-data.js`; the check), `schemas/sura-info.schema.json`, `site/data/sura-info.json` (regenerated, 1.1.0), `pages/about.js` + `core/strings.pages.ar.js` (`suraFacts`), README (map, layout, licences), `docs/plans/2026-12-24-sura-intro.md` (the answers; step 5 built) | `tests/e2e/sura.test.mjs` (21; `tests/e2e/map.test.mjs` takes `KH_DIST` too), `tests/unit/sura-info.test.mjs` «TST-118 a–d», `tests/e2e/quiz-written.test.mjs` «QZ-21 a, b» amended, `tests/e2e/a11y.test.mjs` and `tests/e2e/update.test.mjs` (the page added to their lists) | done on `v1`, not committed; step 5d (usability review, reviewer, `docs/SYNC-QUEUE.md`, one push) is the lead's |
| CNT-03, TST-112 — all 114 outlines; `basis: "earlier"` exempt from the three-word rule (lead 2026-12-24; owner 2026-12-23: «نكمله ل باقي السور و يبقى فولدابل», Q4 «A مفصّل»; `docs/plans/2026-12-23-outlines.md` step 5 closed) | `data/source/outlines/009…102.json` (new, each read by a content checker and corrected), `003, 004, 006…018, 020…025, 027…030, 038, 039, 041, 042.json` (86 items and one title reworded: the wide check's 87 runs), `tools/lib/outlines.mjs` (`wide3`: a source of basis "earlier" keeps the four-word rule only), `site/data/outlines/` (114 files and `index.json`, regenerated: 313 sections, 2,766 items), `CONTENT-TODO.md` §8, `README.md`, `docs/SYNC-QUEUE.md` 1b | `unit/outlines` «TST-112 e, l, p» amended, «w» new, «a, j» pass; `e2e/quiz-written` (QZ-19, QZ-21 a, b, OFF-32, OFF-33: a sura without an outline is a fixture route), `e2e/sura` (SUR-02/03 fixture; Ya-Sin's own folds), `e2e/update` (al-Imran's own file) | done on `v1`, not committed; precache 237 files, 1,612 KB of 2,048 (the 39 precached suras' outlines and the index: 49 KB), CSS and JS unchanged; every outline waits for the owner's review; the wave reviewer's sample (plan step 5, item 3) was not run for suras 9–102 |
| MAT-08, DATA-67, MTN-10, TST-120; §2.1, §4.1, §4.4, DATA-15, DATA-16 amended (owner 2026-12-24: «بعد كده ندخل في متن الجزرية إن شاء الله», «ممكن نظم الاجرومية»; `docs/plans/2026-12-25-jazariyya.md` step 1; his answers of 2026-12-25 recorded under MAT-08 and in the plan) | `site/data/poems.json` (new: the Tuhfa's line), `core/load.js` (new: every loader, `loadPoems`, `loadPoem(id)`, `loadPoemSharh(id)`; pages that only read texts import it instead of `content.js`), `core/content.js` (`poemOf`, `loadCorpus(['quran', …poems])` with `bayt(n, poem)`, `review(n, poem)`, `poem(id)`; `normalizeExam` adds `poem`), `core/refs.js` (`m:<poem>:…`, `poem` on a parsed bayt, `baytRef`, inline `[[m:…]]`), `core/render.js`, `core/go.js` (`go.poem(id)`), `core/materials/poem.js` (poems from the list, no `LOADERS`), `core/random-logic.js` (a range per poem), `core/backup.js` (`ui:matn:<id>`), `pages/matn.js` (`?m=`, names from the list), `pages/exam.js`, `pages/random.js`, `pages/history.js`, `pages/admin.js`, `types/{first-letters,progressive-hide,order-verses,random-number,which-number}.js`, `strings.matn.ar.js`, `strings.random.ar.js`, `strings.ar.js` (`stageCtx`); `tools/import-poem.mjs`, `tools/import-poem-sharh.mjs`, `tools/lib/poems.mjs` (new; `import-tuhfa.mjs`, `import-tuhfa-sharh.mjs` removed), `tools/validate-data.mjs`, `tools/build.mjs`, `tools/release-check.mjs`, `package.json`; `data/source/poems/tuhfa/poem.json` (new); `schemas/poem-abyat.schema.json` (was `tuhfa-abyat`), `schemas/poems.schema.json` (new), `schemas/exam-index.schema.json` (`kind: "poem"`, `poem`), `schemas/exam.schema.json` (`m:` refs) | `tests/unit/poems.test.mjs` (14), `tests/e2e/poems.test.mjs` (6), fixture `tests/fixtures/poem/`; validate | done (step 1; the hub and the names — HUB-16 — wait for the owner's answers with pictures) |
| MAT-08, MTN-10, GEN-08, DATA-17, DATA-67, TST-120 amended (reviewer and tester of step 1, 2026-12-25) | `pages/random.js` (chapters of a poem whose text has not arrived), `pages/matn.js`, `core/materials/poem.js`, `pages/range.js` (the error with «أعد المحاولة»; `S.retry`), `core/load.js` (keys `poem:<id>`, `sharh:<id>`), `core/ui.js` `setNotes(kinds, short)` + `S.notes.mailSubject(short)` (exam, random, history, matn, range pass the poem's short name), `core/refs.js` `splitInline` (the shorthand stays in its poem), `tools/import-poem.mjs` (review state from `poem.json` only), `data/source/poems/tuhfa/poem.json` (its three abyat verified, as the site file says), `tests/lib/tanzil.mjs` (`m:` refs, `sourceOf`, `poemAbyat`), `tests/unit/quran-integrity.test.mjs` | `tests/unit/poems.test.mjs` (TST-120a), `tests/e2e/poems.test.mjs` (assertions strengthened; failures of loading; mail subject) |
| HUB-16, TST-121; §2.2, HIS-13, ABT-01, RNG-44, NFR-FEEL-09, MTN-10 amended (owner 2026-12-25, with pictures: «B قسم «متون التجويد»», «A «المقدمة الجزرية»»; plan step 2) | `site/data/poems.json` + `schemas/poems.schema.json` (`groups`, `group`), `core/load.js` `loadPoemGroups`, `pages/hub.js` (`poemSec`: a section per group, each poem's cards, the listening card by the build's audio index), `core/strings.hub.ar.js` (`matnOf`, `listenOf`, `matnSubPlain`), `pages/matn.js` (the listening link by the same rule), `pages/range.js` + `strings.range.ar.js` (`titleOf`), `pages/history.js` (empty state from the exam index), `pages/about.js` + `strings.pages.ar.js` (poems from data), `pages/settings.js` (every recited poem), `pages/admin.js` + `strings.admin.ar.js` (sharh sections per poem), `tools/validate-data.mjs` (group), `README.md` map | `tests/e2e/map.test.mjs` «HUB-16» (6 cases), `tests/e2e/visual.test.mjs`, `tests/e2e/jazariyya.test.mjs` (hub) |
| LIC-34, TST-121; DATA-67, ADM-02, MTN-10 amended (owner 2026-12-25: «طبعة القاسم من الشاملة», «القاسم في الكل», «نضيفهم ونكتب مصدرهم», «الأبيات المختلف فيها بس»; plan step 3) | `tools/build-jazariyya.mjs` → `data/source/poems/jazariyya/{matn,variants,poem}.json` (from `text-qasim.json` and the comparison kept outside Git); `tools/import-poem.mjs` (`added`, `variants`) → `site/data/jazariyya/abyat.json`; `schemas/poem-abyat.schema.json`; `site/data/poems.json`; `core/matn-logic.js` (`noted`, two rows), `pages/matn.js` + `strings.matn.ar.js` (`variant`, `added`); `tools/review-list.mjs` → `site/data/review.json` (`poems`), `pages/admin.js` («ما يُراجَع أولًا»); `tools/release-check.mjs` (`verifiedAgainst` gate, `--accept-unverified`, `--root`); `tools/validate-data.mjs` (109 in 18); `pages/about.js` (editions); `docs/MATERIALS.md` | `tests/unit/jazariyya.test.mjs`, `tests/e2e/jazariyya.test.mjs`, `tests/unit/poems.test.mjs` (gate), `tests/unit/fonts-subset.test.mjs` (unchanged, green) |
| CNT-06, TST-122; LIC-34, ADM-02 amended (plan step 4, owner 2026-12-25: «نكتبه إحنا»; and «استخدم المصادر المتاحة للشرح و مراجعة ٢١ بيت») | `data/source/poems/jazariyya/sharh.json` (by `tools/set-poem-sharh.mjs`) → `tools/import-poem-sharh.mjs` (a poem's word quoted without the edition's punctuation) → `site/data/jazariyya/sharh.json`; `site/data/poems.json` (`sharh: true`); `data/source/poems/jazariyya/{added,source-review}.json` (by `tools/build-jazariyya.mjs --review`) → `tools/build-jazariyya.mjs` (verdicts a / b / c, `dropped`, CHAPTERS — the agreed headings, DATA-16 amended —, `chaptersFrom`, `sourceReview`, `edition.addedFrom`, `reviewNotes`) → `{matn,variants,poem}.json` → `site/data/jazariyya/abyat.json`, `site/data/review.json`; `strings.matn.ar.js` (`added`), `strings.pages.ar.js` + `pages/about.js` (`road`, `edition2`, `addedFrom`, `pageLink`), `strings.admin.ar.js` (`secMsub`) + `pages/admin.js` (no empty line); `README.md`, `docs/MATERIALS.md`, `CONTENT-TODO.md` §10 | `tests/unit/jazariyya.test.mjs`, `tests/unit/poems.test.mjs`, `tests/e2e/jazariyya.test.mjs`, `tests/e2e/jazariyya-sharh.test.mjs`, `tests/e2e/map.test.mjs` |
| OFF-05b, OFF-05c, TST-123; CNT-06 amended (2026-12-25: the trial deploy failed, «precache is 2.09 MB > 2.0 MB») | `site/data/poems.json` + `schemas/poems.schema.json` (`sharhPrecache: false`), `tools/build.mjs` (left out of the list; the full-build guard), `tools/lib/precache.mjs`, `site/sw.template.js` (a sharh outside the list is kept once read), `pages/matn.js` + `strings.matn.ar.js` (`sharhFail`; asked for again) | `tests/unit/precache.test.mjs`, `tests/e2e/jazariyya.test.mjs`, `tests/e2e/persistence.test.mjs` |
| EX-43, RND-12, OFF-05d, OFF-05e, TST-124; OFF-05b, OFF-05c, TST-123, HIS (round names), ABT-01 amended (plan step 5, owner 2026-12-25: «اختبارات زي التحفة، من غير صوت»; step 4's leftovers from its reviewer) | `tools/import-poem-exam.mjs` ← `data/source/poems/jazariyya/exam/{exam,chapters,bayt-topic,codes,quran-to-tuhfa}.json` → `site/data/exams/jazariyya.json`; `site/data/exams/index.json`, `site/data/poems.json` (`exam: true`), `schemas/exam.schema.json` (`source`), `tools/validate-data.mjs` (range 1…N, answers inside the poem), `tools/import-mutashabihat.mjs` → `site/data/quran/extra.json` (verses a poem's exam quotes), `package.json` (validate); `core/refs.js` (picked words end without the edition's mark), `types/order-verses.js`, `core/render.js` (one «قيد المراجعة» on a chain), `pages/history.js` (a round's own title), `strings.pages.ar.js` (road); `docs/POEM-EXAM-WRITERS.md`. Leftovers: `tools/build.mjs` + `site/sw.template.js` (`"precache": false`, `KEPT`), `tools/review-list.mjs` → `site/data/review.json`, `tools/lib/precache.mjs` (`guard`), `pages/admin.js` + `strings.admin.ar.js` (`offline`), `core/sw-client.js` (first control), `pages/matn.js` (tap-retry) | `tests/unit/poem-exam.test.mjs`, `tests/e2e/jazariyya-exam.test.mjs`, `tests/unit/precache.test.mjs`, `tests/e2e/jazariyya-sharh.test.mjs`; `tests/unit/jazariyya.test.mjs`, `tests/e2e/jazariyya.test.mjs`, `tests/e2e/map.test.mjs` updated |
| EX-43 (written rounds, refusals, chain ids, «قيد المراجعة» in drills and tips, the chain's instruction), ADM-02 (exam tips), OFF-05e (a read in flight), OFF-05f, TST-124a (plan step 5, fix round after its reviewer and tester, 2026-12-25; owner: «اختبارات زي التحفة، من غير صوت») | `data/source/poems/jazariyya/exam/{chapters,bayt-topic,codes,quran-to-tuhfa}.json` (22, 36, 24, 21) → `tools/import-poem-exam.mjs` (whole poem, whole Tanzil, marks; `chain/<first bayt>`) → `site/data/exams/jazariyya.json`; `tools/review-list.mjs` → `site/data/review.json` (`exams`), `pages/admin.js` + `strings.admin.ar.js` (`secX`); `core/render.js` (`inlineHtml`: one mark at the end of a text), `pages/exam.js` (`RVW`), `site/data/round-types.json` (chain, poem); `site/sw.template.js` (network first for `KEPT` and a kept sharh), `core/sw-client.js` (`PerformanceObserver`); `docs/POEM-EXAM-WRITERS.md` | `tests/unit/poem-exam.test.mjs`, `tests/unit/precache.test.mjs`, `tests/e2e/jazariyya-exam.test.mjs`, `tests/e2e/jazariyya-exam-text.test.mjs`, `tests/e2e/jazariyya-sharh.test.mjs` |
| MTN-11 (owner 2026-12-25: the last bayt not alone on its page) | `core/matn-logic.js` (`paginate`) | `tests/unit/matn.test.mjs` «MTN-11» |
| RND-13; RND-06 amended (owner 2026-12-25: the random exam's share per material, the Quran chips by name only) | `core/random-logic.js` (`pickBalanced`), `pages/random.js` | `tests/unit/logic.test.mjs` «RND-13» |
| RND-14, RND-15, RND-16, RND-17, RND-18, TST-125…128; RND-01, -02, -03, -05, -06, -08, -10, -13, QZ-01, QZ-17, HIS-12, SET-04 amended (owner 2026-12-25 on the trial site: «فين باقي المصحف؟ ليه بقرة بس؟»; «اه ابدا دلوقتي»; `docs/plans/2026-12-25-random-whole-quran.md` steps 1–6) | `core/random-logic.js` (`quranPool`, `spanOf`, `inBaqarah`, `pickBalanced` by a list of keys, `take`), `core/span-pick.js` (new: `optLabel`, `spanLabel`, `pickHtml`, `pick`), `pages/random.js` (the chip and the picker, `pool` counted once, `newSet` reads the drawn suras and replaces what cannot be read, `retry`, the kept set, `verseQ` with «رقم عشوائي» and the written tips, `savePrefs` write-back), `pages/quiz.js` (imports the picker), `core/srs.js` (`askable`), `types/random-number.js` (`ref`), `pages/history.js` (the answer of a `q/…/random-number` from its snapshot), `core/backup.js` (`random:prefs.span`), `core/strings.random.ar.js` | `tests/unit/logic.test.mjs` «TST-125», `tests/e2e/random-span.test.mjs` (TST-126…128); amended: `extension`, `findings`, `persistence`, `quiz-plan` (the one chip, the tag «سورة X») |
| QZ-22, TST-129; QZ-07, QZ-08 amended (owner 2026-12-25: «الاسئلة بالترتيب ورا بعض في كذا باب .. المفروض تبقى عشوائية؟»; D8) | `pages/quiz.js` (`deck` with `r`, `dealW`, `ofType`, `sortRow`, the `data-sort` handler), `core/strings.quiz.ar.js` (`order`, `sort`) | `tests/e2e/quiz.test.mjs` «TST-129 a–c»; `quiz-written`, `quiz-voice`, QZ-08 choose «بالترتيب» where they find a card by its place |
| Fix round of the same work (2026-12-25, tester and reviewer before the push): RND-13, RND-15, RND-16, RND-17, QZ-22 amended; TST-125…127, TST-129 extended | `core/random-logic.js` (`spanOf`: runs and `cut`; `take`: materials draw in turn, no verse twice; `buildPool` / `inRange` for poems only), `pages/random.js` (`busy`, `touched`, `cut`, `shown`, `reread`, `changed`, the card of a question that cannot be read, `part` 2, `w`), `pages/quiz.js` (`dealW` keeps a half-answered round, the pressed chip), `core/strings.random.ar.js` (`offQ`, `noQuran`, `cut`, `word`); bytes: `core/plan-logic.js` → `tests/lib/plan-logic.js` (the rows HUB-05, PL-03…15 above name it: no page imports it), `P.plan` and five unread strings deleted, `make()` of `types/random-number.js` removed | `tests/unit/logic.test.mjs`, `tests/unit/random-span-qa.test.mjs` (tester), `tests/e2e/random-span.test.mjs` «TST-126 f–g», «TST-127 d, f, g», `tests/e2e/random-span-qa.test.mjs` (tester), `tests/e2e/quiz.test.mjs` «TST-129 a, d», `tests/e2e/extension.test.mjs`; `jazariyya.test.mjs` (CNT-06 / MTN-09: the abyat of the page of 107 from `paginate`); `free.test.mjs`, `range.test.mjs` read `KH_DIST` |
| MAT-06a, TST-121a; LIC-34, MTN-10, DATA-17, MAT-08, MAT-01 amended (fix round after the reviewer and the tester of steps 2–3, 2026-12-25; owner on the Jazariyya: «من غير صوت») | `site/data/poems.json` + `schemas/poems.schema.json` (`audio: false`), `core/materials/poem.js` (`quiet`), `pages/range.js` (a quiet poem only at its own address: its text, `noRecitation`, the way back), `tools/validate-data.mjs`; `tools/build-jazariyya.mjs` (`--root`, the dash rule, `SLIPS`, `at` once, the review state by text, `reviewNotes`), `tools/import-poem.mjs` + `schemas/poem-abyat.schema.json` (`at`); `core/matn-logic.js` (`rowsOf`), `pages/matn.js` (a line per word, the line above the text, the picked chapter), `core/matn-head.js` + `matn/index.html`; `core/render.js`, `core/stage.js`, `core/materials/poem.js` (the mark after a space); `pages/random.js` (no range and no question without a text; stored ranges checked); `pages/about.js` + `strings.pages.ar.js` (`road`) | `tests/unit/jazariyya.test.mjs`, `tests/e2e/jazariyya.test.mjs`, `tests/e2e/poems.test.mjs`, `tests/e2e/range.test.mjs` |
| MSH-21, TST-131; MSH-17, MSH-18, MSH-09, MSH-03 amended (owner 2026-12-26: 17:59, a screenshot of his phone held sideways, «ينفع المصحف يملا الشاشة بالعرض؟ ولما اسوايب مايظهرش الزراير؟»; 18:25 «انا عايز اشوف المصحف كله في الشاشة»; 18:27 «بالعرض يبان الصفحتين كلهم»; 19:24 «هو فعلا خارج ملء الشاشة مش يوزر فريندلي اوي» — the full-width layout built first and the state outside «ملء الشاشة» on a phone were both withdrawn the same day, MSH-05 is as it was) | `pages/mushaf.js` (`SQUAT`, `AUTO`, `auto()`, `full()`: the layout of «ملء الشاشة» is on by the reader's choice or by a phone held sideways; `lay()`: the class `mt-imm`, the button hidden sideways, the room, the bars; `turned()` on the media query's change and on `resize`; `room()`: the height of the faces' place and its centring in a short window with a mouse, its side padding in the layout, each page's largest width — called by `fit()`, by `lay()` and as soon as the faces' place exists; `head()`, `foot()`, `tafAt()`; `pick()`: the face tapped is the reader's page), `core/imm.js` (`immBars`: `tap`, `TAP_MS`, `TAP_PX` — the bars wake at the click of a real tap or of no pointer at all, not at `pointerdown`; `entry`: the history entry follows the choice, not the layout; `own`: the page's own taking back of its entry is no «رجوع»); no stylesheet change, no new string | `tests/e2e/imm.test.mjs` «TST-131 a, a2, b–i» (new), `tests/e2e/free.test.mjs` «MSH-21 with FRE-03» (new). Run on the build of this work, one file at a time: `imm` 14 of 14, `review` (MSH-18/19) 8 of 8, `a11y` 3, `visual` 27, `free` 6, `range` 26, `sura` 17 (4 skipped as on `v1`), `persistence` 5, `e2e` 13 (1 skipped as on `v1`), `map` 15, `jazariyya` 17, `poems` 10, then `feel` alone 6 of 6 (its TST-101 c and d pass or fail by their timing limits on this container, on `v1` no less than here; no limit was changed); unit 312 of 315 (3 skipped), validate and lint clean. Budgets: «المصحف» page graph 144,810 B of 153,600 (143,600 on `v1`), «متن» 80,282 (80,320); CSS 45,033 B of 45,056, unchanged; precache with every recitation and the speech model 2,044.3 KB of 2,048 (3.7 KB free; 4.9 on `v1`) | done: on a phone held sideways «المصحف» is always in the layout of «ملء الشاشة», a short wide window with a mouse keeps the ordinary page with the whole-spread fit. Open for the owner: a link to the hub in the sideways bar (MSH-21 b5). Not verified on a device: iPhone Safari, Android's real full screen through a turn |
| MSH-22, TST-132; MSH-17, MSH-21 (a), (b2), (b5)–(b7), MSH-08, NFR-FEEL-08, NFR-PERF-03, VIS-03 amended (owner 2026-12-26 Cairo: 19:26, his phone held sideways, «و الزراير كبيرة و فوق و تحت»; 20:05, on the picture of proposal C, «ج حلوة بالعرض»; 20:07, the stylesheet's limit, «١. ماشي»; 20:07, one strip everywhere else, «٢. تمام و ممكن بالايكونز برضه»; the designer's review and spec, `design-bars/`) | `core/imm.js` (`sign()`, `word()`; `immBars(on, nav, close, entry)`: one bar, no `--nt`; `set()` leaves `--nb` alone when the bar is 0 px high), `pages/mushaf.js` (the strip's markup — `#muFr` gone, `#muHome` new; `SIDE`, `bars()`: the hub's sign, the order of the controls, the sheet's place between the sides; `lay()`, `turned()`: the face of the verse being recited and the scroll place come back upright; `own()`; `say()` hides an empty status; `btn()`), `pages/matn.js`, `strings.mushaf.ar.js` (`resume`; the typed arrows and triangles gone), `strings.matn.ar.js`, `assets/icons/ui.svg` and `docs/design/icons.svg` (six signs), `assets/css/app.css` (`.mt-nav` and the block under `(min-aspect-ratio:8/5) and (max-height:31.24em)`; `.mu-fr` and `--nt` gone), `tools/build.mjs` (the stylesheet's limit 45 KB, bytes printed) | `tests/e2e/imm.test.mjs` «TST-132 a–f» (new; TST-131 a, c, g and `state()` follow the signs), `free.test.mjs` (FRE-01, FRE-02…05, «MSH-21 with FRE-03»), `range.test.mjs` «MSH-22, MSH-21» (new) and MSH-13, `a11y.test.mjs` «…the signs of «المصحف» and of a matn's page» (new), `tests/unit/icons.test.mjs` (the six signs; «MSH-22» new). Run on a scratch build of this work, one file at a time: `imm` 24/24, `free` 6/6, `range` 27/27, `a11y` 4/4, `e2e` 13/13 (1 skipped), `sura` 17/17 (4 skipped), `review` 8/8, `visual` 27/27, `persistence` 5/5, `map` 15/15, `poems` 10/10, `jazariyya` 17/17, `jazariyya-sharh` 5/5, `feel` alone 6/6; unit 313 (3 skipped); validate and lint pass. Budgets: CSS 46,029 B of 46,080; JS «المصحف» 142.5 KB of 150 (the largest page 148.9); precache with every recitation and the speech model 2,047.5 KB of 2,048 (0.5 KB free; 3.7 before) | done: one strip of signs at the foot in «المصحف» and a matn's page; round signs beside the pages on a phone held sideways, with the hub's among them (MSH-21 b5 decided). Words kept: the page, and «انتهيت» while «التسميع الحر» listens. Not verified on a device (margins stood in for). The precache has 0.5 KB left: the next change that adds bytes needs something to leave it (given back the same night: the next row) |
| MSH-22, OFF-02, DATA-30, VIS-03, NFR-PERF-03, OFF-05c amended; TST-132 g–i (the reviewer's round, 2026-12-26; OFF-02: the lead's decision, reported to the owner, reversible) | `site/assets/css/app.css` (`.mt-imm #muPlay.primary`; `#muFrS:not(:empty)+#muInfo`; the chip's rule for `.muted:not(:empty)`, padding 0.5 rem); `pages/mushaf.js` (`#muFrS` before `#muInfo`, never `hidden`; `bars()`: the focus given back, the status capped and scrolled sideways; `put()`, `named()`, `paged()`: the short label); `core/strings.mushaf.ar.js` (`verseShort`, `oneShort`); `core/ui.js` (`icon()` says the line attributes); `tools/build.mjs` (ui.svg stripped, the manifest minified, `MANIFEST_ONLY`); `site/assets/icons/ui.svg` (no `i-star`); `site/data/plan/baqarah.json` (`"precache": false`) | `tests/e2e/imm.test.mjs` TST-132 g, h, i (27/27); `free.test.mjs` «MSH-22 with FRE-06» (7/7); `range.test.mjs` «MSH-13 with MSH-22» (fails on the old rule: 255,253,248 on 255,253,248); `tests/unit/precache.test.mjs` (the bytes given back), `unit/icons`; `persistence.test.mjs` (the files outside the list by name; offline, no failed request) 5/5; `a11y` 4/4, `visual` 27/27, `map` 15/15, `update` 3/3, `e2e` 13/13 (1 skipped); unit 317 (3 skipped). Budgets: CSS 46,064 B of 46,080; JS «المصحف» 143.2 KB of 150 (the largest page 149.0); precache with every recitation and the speech model 1,965.2 KB of 2,048 (82.8 KB free) | done. Not verified on a device: an installed app started offline without the maskable icon in our cache; the phone's margins (stood in for). A long message sideways is scrolled inside a chip 77 px wide (the room beside the pages): readable, not comfortable |
| MSH-10, MSH-21, PLN-14 amended; MSH-22 (the reviewer's notes); TST-133 (owner 2026-12-26 Cairo: 23:11 «يحتاج اليك دي مقسومة اتنين .. خليها ايكونات احسن بدل الكلام»; 23:13 «كمان الفراغ الكبير حوالين الصفحتين ده ممكن يقل ولا بلاش؟») | `pages/mushaf.js` (`badge()`: the sign; `room()`: paper margins, head and foot rows; `fit()`: words measured, repeated, `loadingdone` and `ResizeObserver`; `go()` clears a failure message; `foot()` after the two buttons appear), `assets/css/app.css` (`.legend i, .mu-pl`, `.hz-mid:empty`, `.hz-weak:empty`; two pairs of like rules joined) | `tests/e2e/imm.test.mjs` TST-133 a–c; `tests/e2e/free.test.mjs` «MSH-22» (the message cleared by a page turn) |
| MSH-03, MSH-21, MSH-22, TST-133 amended (owner 2026-12-27 00:15 Cairo: «كمان وجه ايمن و ايسر دي مش مهمه اوي») | `pages/mushaf.js` (the page number alone under a face and in the strip; the side in the face's `aria-label`; `refit` once a frame), `core/strings.mushaf.ar.js` (`one` removed) | `tests/e2e/imm.test.mjs` TST-132 c, i, TST-133 a, c; `tests/e2e/e2e.test.mjs` MSH | done |
| MTN-03 amended; MSH-22, TST-132 e (owner 2026-12-27 00:58 Cairo: «اه شيلها من التحفة») | `pages/matn.js` (the page number alone under a page and in the strip; the side in the page's `aria-label`), `core/strings.matn.ar.js` (`one` replaced by `oneShort`) | `tests/e2e/imm.test.mjs` TST-132 e; `tests/e2e/e2e.test.mjs` MTN | done |
| MSH-05 amended; TST-134 (owner 2026-12-27 01:00 Cairo: «خلاص خليها ا لو هتبقى شكلها مظبوط دايما») | `pages/mushaf.js` (`rub()`: star and two lines; the note's name in `title` and in the page's `aria-label`; sideways margin 2.6 rem and the note's offset), `core/strings.mushaf.ar.js` (`rubName`), `assets/css/app.css` (`.mu-r`) | `tests/e2e/imm.test.mjs` TST-134 a, b | done; checked on all 240 pages with the print fonts at eight views. Not verified on a device |
| DATA-68, MSH-23, NFR-TYP-08, TST-135…138; STG-24, STG-29 amended (owner 2026-12-27 01:02 and 01:07 Cairo, with a screenshot of «وضع العرض» on 2:76 from his phone: «علامة المد كانت ساعات بتدخل في علامات التشكيل .. راجعها و عايز دايما ان الكلام يبقى واضح و مش داخل في بعضه»; a tester's measurement of every place Quran text is drawn) | `core/refs.js` (`joinPauses`), `core/stage.js` (the sign in its word's span; the controls' own row), `core/render.js`, `types/first-letters.js`, `types/progressive-hide.js`, `pages/plan.js`, `pages/history.js`, `pages/matn.js`, `core/materials/poem.js`, `pages/mushaf.js` (sideways: head row 15 px, side room 4 px), `assets/css/app.css` (controls row, sura box, first line, Quran line height and weight) | `tests/e2e/clear.test.mjs`, `tests/unit/pause-join.test.mjs`, `tests/e2e/range.test.mjs` |
| NFR-PERF-03 amended: the build packs JS and `fonts.css` tighter (step 1 of `docs/plans/2026-12-27-quran-text-font.md`; no behaviour changes, no limit raised) | `tools/lib/pack-js.mjs`, `tools/build.mjs` | `tests/unit/pack-js.test.mjs` | done |
| DATA-69, TST-139 (owner 2026-12-27 10:44 Cairo: «أ», the Complex's Hafs font; step 2 of the plan: the mapping only, no page calls it yet) | `core/refs.js` (`toHafs`, `fromHafs`) | `tests/unit/hafs-map.test.mjs` | done |
| LIC-36, DEP-12, OFF-35, TST-140; LIC-03, LIC-30, NFR-TYP-01 amended (owner 2026-12-27 10:44 Cairo: «أ»; 14:06: «مش فارقة»; step 3 of the plan: the font, its licence and the setting, no page draws with it yet) | `site/assets/fonts/kfgqpc-hafs-22.woff2`, `site/assets/fonts/LICENSES/KFGQPC-Hafs.txt`, `tools/fonts.mjs`, `tools/build.mjs`, `site/config.json`, `schemas/config.schema.json`, `pages/about.js`, `core/strings.about.ar.js` | `tests/unit/hafs-font.test.mjs`, `tests/e2e/qfont.test.mjs`, `tests/e2e/persistence.test.mjs` (fails on a «hafs» build until steps 4–5) | partial |
| MSH-24, TST-144 a–g; MSH-15 amended (owner 2026-12-27 14:49 Cairo: «في المصحف و التحفة لما ادوس على ايه او بيت الشرح بيفتح عايز لما ادوس في اي مكان يقفل») | `core/imm.js` (`tapOut`), `pages/mushaf.js` (`pick()`: the focus) | `tests/e2e/sheet.test.mjs`, `tests/e2e/free.test.mjs` (e), `tests/e2e/range.test.mjs` MSH-15, `tests/e2e/e2e.test.mjs` MSH | done; not verified on a device (iOS Safari) |
| MTN-12, TST-144 h–n; MTN-05 amended (the same words) | `pages/matn.js` (`shut()`, `tapOut`, «×», Escape, `render()`), `core/strings.matn.ar.js` (`shClose`, `x`) | `tests/e2e/sheet.test.mjs`; `jazariyya.test.mjs`, `jazariyya-sharh.test.mjs`, `poems.test.mjs`, `e2e.test.mjs` close the sharh before the next tap | done; not verified on a device |
| MSH-24, MTN-12 fixes after review (disabled buttons, mouse selection, the reader's page, no place lost, named group, «×») | `core/imm.js` (`tapOut`; its `holdPlace`, `letGo` since replaced), `pages/matn.js`, `pages/mushaf.js`, `core/strings.mushaf.ar.js` (`faces`), `assets/css/app.css` | `tests/e2e/sheet.test.mjs` | done; not verified on a device |
| MSH-21, MSH-22 (no behaviour change; the two faces' queries and room shared with the matn's page, step 3) | `core/imm.js` (`WIDE`, `SQUAT`, `AUTO`, `SIDE`, `faceRoom`, `between`), `pages/mushaf.js`, `pages/matn.js` | `tests/unit/shared-layout.test.mjs`, `tests/e2e/imm.test.mjs` | done |
| MTN-13, TST-145; MTN-03, MTN-07, MSH-18, MSH-22 amended (owner 2026-12-27 14:49 Cairo: «و بالعرض اعرض الصفحتين كاملين زي ماعملنا في المصحف... خليك دايما كونسيستنت») | `pages/matn.js` (`room()`, `foot()`, `bars()`, `lay()`, `turned()`), `assets/css/app.css` (the block of the signs) | `tests/e2e/matn-side.test.mjs`, `tests/e2e/imm.test.mjs` TST-132 e | done; not verified on a device (iOS Safari) |
| NFR-FEEL-11, TST-146 (owner 2026-12-27 14:49: «خليك دايما كونسيستنت»): pages of the same kind behave alike | `docs/REQUIREMENTS.md` §7.0, `CLAUDE.md` rule 1, `README.md` map, `.claude/agents/reviewer.md`, `app-tester.md` | `tests/e2e/same-kind.test.mjs` (one table of gestures run on mushaf/ and matn/ by the same code) | done |
| NFR-FEEL-11 fixes after review and test (owner 2026-12-27 14:49 Cairo: «خليك دايما كونسيستنت»); MTN-12, MTN-13, MSH-24 amended; TST-144 o, p; TST-145 i | `core/imm.js` (`resized`, `said`, `between`), `pages/matn.js` (`place()`, `linked()`, `foot()`), `pages/mushaf.js`, `core/strings.matn.ar.js` (`baytAt`), `assets/css/app.css` | `tests/e2e/sheet.test.mjs`, `matn-side.test.mjs`, `same-kind.test.mjs`, `imm.test.mjs` | done; not verified on a device |
| MTN-14, CNT-07, DATA-70, ADM-09, TST-147, TST-148 (owner 2026-12-27 20:04 Cairo: «عايز ازود الانميشن ده في خيركم في شرح الجزرية», «كل الحروف») | `core/makhraj.js`, `pages/matn.js` (`figs()`, `sharh()`), `pages/admin.js`, `core/load.js`, `data/jazariyya/makharij.json`, `schemas/poem-makharij.schema.json`, `tools/lib/makharij.mjs` | `tests/unit/makharij.test.mjs`, `tests/e2e/makharij.test.mjs` | done; drawings not reviewed; not verified on a device |
| MTN-13 fit held by construction (CI on bee1235: hemistichs cut sideways under the runner's font hinting); TST-145 k | `core/imm.js` (`holds`, `boxed`), `pages/matn.js`, `pages/mushaf.js` (`fit()` by the same loop), `assets/css/app.css` | `tests/e2e/matn-side.test.mjs` | done |
| MTN-12, NFR-FEEL-11, MTN-05 amended (owner 2026-12-27 20:26 Cairo, with three pictures: «خليها متسقة»): the matn's sharh is the tafsir's sheet; exception (4) removed | `pages/matn.js`, `core/strings.matn.ar.js` (`shTitle`, `shOf`), `assets/css/app.css` (the box's own rules removed) | `tests/e2e/same-kind.test.mjs`, `sheet.test.mjs`, `jazariyya.test.mjs`, `e2e.test.mjs` | done; not verified on a device |
| MSH-24, MTN-12, MSH-15 amended (owner 2026-12-27: «لما بدوس فا اي مكان عشان الشرح يقفل بيحصل كده»): after a close the page is as before; TST-144 q | `core/imm.js` (`spot`; `holdPlace`, `letGo` removed), `pages/matn.js`, `pages/mushaf.js` | `tests/e2e/sheet.test.mjs`, `same-kind.test.mjs` | done; not verified on a device (iOS Safari) |
| MSH-24, MTN-12, MSH-15, NFR-FEEL-11 after the owner's trial (2026-12-27 20:26 «خليها متسقة»; 20:31 an empty half screen after closing; 21:30 «المفروض يغير الشرح للبيت الجديد ميقفلش الشرح خالص») | `core/imm.js` (`tapOut` pass-through, `spot`, `holds`), `pages/matn.js`, `pages/mushaf.js`, `assets/css/app.css` (`.mu-taf` for both) | `tests/e2e/sheet.test.mjs`, `same-kind.test.mjs`, `matn-side.test.mjs`, `range.test.mjs` | done; not verified on a device |
| NFR-TYP-09, NFR-A11Y-11, TST-141, TST-142, TST-143; DATA-68, DATA-69, OFF-35, NFR-TYP-01/02/07/08, EX-32 amended (owner 2026-12-27 10:44 Cairo: «أ»; that night, 21:5: «مش دي المفروض اتصلحت؟»; steps 4–6 of the plan: the Hafs face drawn) | `core/qfont.js`, `core/ui.js`, `core/render.js`, `core/stage.js`, `core/rec-card.js`, `types/first-letters.js`, `types/progressive-hide.js`, `types/order-verses.js`, `pages/plan.js`, `pages/matn.js`, `core/materials/poem.js`, `pages/quiz.js`, `pages/exam.js`, `pages/hub.js`, `assets/css/app.css`, `config.json`, `tools/build.mjs` | `tests/e2e/qfont.test.mjs`, `tests/unit/pause-join.test.mjs`, `tests/lib/drawn.mjs` | done for the trial; not verified on a device; D2, D3 at their defaults |
| QZ-23, EX-44, TST-157, TST-158; QZ-04, QZ-17, RND-15, EX-31, NFR-FEEL-11 amended (owner 2027-01-01: «في اكمل بعد الاية السياق بيبقى مقتطع في المقطع و مش واضح اوي», «رقم ٢», «كمان في اكشف الاجابة ممكن كشف الايتين», «ا صح») | `core/next-prompt.js` (`clause`, `shownItems`, `refsFor`), `types/next.js` (`render`, `asked`), `pages/quiz.js` (`nextCard`), `pages/exam.js`, `pages/random.js`, `core/strings.ar.js` (`askedH`, `newSura`), `pages/exam.js` and `pages/random.js` (`stood`: no jump on reveal or «أخفِ»), `core/rec-card.js` (the marks brought into view; `showAnswer`: after a long verse the page goes down to «الإجابة», owner 2027-01-01 «ا تمام») | `tests/unit/next-clause.test.mjs`, `tests/e2e/next-clause.test.mjs`; `tests/e2e/qfont.test.mjs` (the verse number read in «وضع العرض») |
| QZ-24, EX-46, VIS-08, TST-160; EX-09, EX-44, REC-11, NFR-FEEL-11 amended (owner 2027-01-01: «هو في زرار اخف الاجابة؟», «… و بتدخل في بعض»; graded cards fold: «تمام زي ماقلت»; the border, option (أ): «ا تمام») | `core/rec-card.js` (`tidy`, the click listener, `toggle`, `tag`), `pages/quiz.js` (`art`, `tog`, `nextCard`, `writtenCard`), `pages/exam.js` (`questionHtml`, the round switch, `resetAttempt`), `pages/random.js`, `core/strings.ar.js` (`open`), `assets/css/app.css` | `tests/e2e/cards-fold.test.mjs`, `same-kind.test.mjs`; updated `next-clause`, `quiz`, `quiz-voice`, `quiz-written`, `recite`, `persistence`, `update`, `jazariyya-exam` | done; not verified on a device |
