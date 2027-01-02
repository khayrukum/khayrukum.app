---
name: "khayrukum-dev-workflow"
description: "Use when changing the خيركم من تعلّمه app (khayrukum/khayrukum.app repo or its Claude hub artifact): rules, Claude-pages-first, testing, one push/deploy, reporting to the owner."
---

# Working on «خيركم من تعلّمه»

A Quran-memorization and Tuhfat al-Atfal PWA. Two places carry it:
- **Repo** `khayrukum/khayrukum.app`, branch `v1` (clone to `/home/claude/khayrukum.app`). PR #1 (v1→main) stays unmerged; production `khayrukum.app` is released only by the owner.
- **Claude hub artifact** `https://claude.ai/artifact/GUyktQgr4bAu91SCZ2dvhb` (index.html + exam-1..4.html, random.html, listen.html, tuhfa.html, qtext.js, tafsir.js, sharh.js, audio/*). The owner tries changes here first.

## Before anything
1. `git pull --ff-only origin v1`; read `CLAUDE.md`, `docs/REQUIREMENTS.md`, `docs/SYNC-QUEUE.md`.
2. Standing rules (CLAUDE.md wins over this list): interactive and smooth at phone width (375–390 px); everything works offline; all UI text Modern Standard Arabic (فصحى), never dialect; Quran text only from Tanzil (`data/source/quran-uthmani.txt`), never typed; text we write is marked «من إعداد الموقع · لم يُراجَع بعد» until reviewed; no audio in Git (the owner's trial address may carry it).
3. Questions to the owner about anything visible come with pictures (owner 2026-12-23: «بعد كده حط مع الاسئلة صور تفهمني»): a screenshot of each option at phone width, or a quick mock, sent before the question.
4. The owner writes Egyptian Arabic — reply in Egyptian Arabic, plain words, no internal tool names. Ask only when his answer changes what you build; for doubtful content, ask with multiple-choice questions before fixing.

## Making a change
1. **Claude pages first** when the owner asks for a feature: read the artifact (`Artifact read`, then `paths` for the files), edit the saved copies, smoke-test them locally (serve the folder with `tools/serve.mjs`, open with Playwright at 390 px, check `pageerror`), publish with `url` + `file_path` (index.html) + `files` map of only the changed files.
2. **Repo**: requirement IDs for every behaviour (add to REQUIREMENTS.md with the owner's words and date), a test for it, then `npm test` (lint, validate, build, unit, e2e). Look at a screenshot at phone width for anything visual.
3. Known traps:
   - JS budget 150 KB per page graph (raised from 120 by the owner, 2026-12-10), CSS budget 45 KB (raised by the owner 2026-12-23 to 44 and 2026-12-26 to 45; nearly full: compact new rules); no dynamic `import()` (ARCH-07); strings are split per page (`strings.*.ar.js`).
   - Budgets (NFR-PERF-08): state the cost in bytes for each budget touched and what it leaves free, from the build's table; a floor or limit is lowered only by a dated decision with its reason, in the test that holds it.
   - Write Arabic letter ranges in regexes as `\\u` escapes from Python/sed, not via a file-writing tool that may turn them into literal characters.
   - The vendored Transformers.js build exports only `pipeline` and `env` — take classes (e.g. Tensor) from returned objects; a unit test guards the worker's imports.
   - The service worker has four caches: versioned app, `khayr-audio-v1`, `khayr-asr-v1`, `khayr-data-v1` (read-once files that must survive deploys).
4. Record cross-site items in `docs/SYNC-QUEUE.md` (Pending → Done with the commit hash).

## The agent team (owner 2026-12-22: «شغل ايجنت فابل على بلانينج الاب و ايجنت تاني ي ديفيلوب و ايجنت يتيست … و خلي الايجنت في الريبو»)
Defined in `.claude/agents/`: **app-planner** (model fable) writes `docs/plans/<date>-<topic>.md` with requirement IDs,
acceptance tests and the owner's open questions; **app-developer** builds one step at a time (no commit, no push);
**app-tester** (sonnet) tests each step as QA and as a user, adds missing tests, reports defects; **reviewer**
(sonnet) reviews the diff before any push or merge; **visual-designer** (owner 2026-12-23: «ايجنت بخبرة جرافيكس
ديزاين … حاجة اسلامية و مبهرة و بسيطة») reviews the look and writes the design direction and spec in `docs/design/`. Order for a feature: plan → owner answers the plan's questions →
for each step: develop → test → fix → review → `npm test` → one push. The lead (the main session) assigns files so
two agents never edit the same file at once, and reports to the owner.

## Shipping
- The GitHub account was suspended three times for spam: **batch, one commit set, one push per piece of work**. After each push: `git fetch -q origin '+refs/heads/v1:refs/remotes/origin/v1'`.
- Trial deploy = `git push origin v1 v1:trial` (once). Watch the run with `gh run watch <id> --repo khayrukum/khayrukum.app`; its smoke steps test the live site (incl. the real speech model). If a step fails, read the job log, fix, push once more.
- The two-day batch ended on 2027-01-01 (owner: «الغي التاسك خلاص ملهاش لزمة»): nothing is ported on a schedule; when the owner says «على السايت كمان», deploy now and move the item to Done.
- PRs Claude opens are reviewed by a separate review agent before Claude merges; never ask the owner to merge. Releases, publishing audio and anything that costs money are the owner's decisions.

## Independent review
When asked to review everything, launch one fresh general-purpose agent, read-only, told to check content against Tanzil with scripts, run tests and screenshots, check each requirement, and report by severity (خطأ مؤكد / مشكوك فيه / ملاحظة) with evidence. Verify its claims before acting (it can be wrong), ask the owner about the doubtful ones, then fix in one batch on both the Claude pages and the repo.

## Reporting
End with what changed and where (Claude page version, trial address, waiting for the batch), what the owner should try, and any decision that is his. No step-by-step recap.