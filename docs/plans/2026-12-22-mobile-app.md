# Plan — «تطبيق الموبايل» (the mobile app), 2026-12-22

Planner: app-planner. Nothing here is built yet. Branch `v1`. This work is on the site only (trial address): the Claude
pages run inside claude.ai and have no service worker, lock screen, push or installable app, so rule 8 («Claude
pages first») cannot apply to it.

## 1. Goal, in the owner's words

- 2026-12-22: «بعدين عايز ازود لابلكيشن عالموبايل».
- Where it installs from: «من غير متاجر» (no stores, no Apple / Google developer fees).
- What it is: «نسخة من الموقع», plus three things it should do better:
  1. «الصوت يكمّل والشاشة مقفولة» — playback goes on with the screen locked (car, pocket), with lock-screen buttons;
  2. «تذكير يومي بالورد» — a daily reminder of the day's pages of «خطة الحفظ»;
  3. «المايك أثبت في التسميع» — a steadier microphone in the voice check, the iPhone first (RNG-41, REC-10/13).
- The owner's phone is an iPhone. Without the App Store an iPhone keeps no native app (a sideloaded one expires after
  7 days; the EU's alternative distribution also needs the paid Apple developer membership). So: on iPhone the
  **installed site** (home-screen web app) is the app; on Android the site installed from Chrome, and possibly an APK.

## 2. What exists today, and what is missing (read or measured 2026-12-22, commit 51df3d0)

| Area | Exists | Missing / not verified |
|---|---|---|
| Install | `site/manifest.webmanifest` (standalone, 192/512/maskable icons, OFF-01); `apple-touch-icon`; hub install card with iOS steps per iOS version (HUB-07, `strings.hub.ar.js` `iosSteps`), Android «install» button (`platform.promptInstall`); HUB-08 (iOS home-screen storage is separate from Safari: move by backup). | Nothing in «الإعدادات» says whether this is the installed app or how to install after the card was dismissed. No manifest `shortcuts`. |
| Lock screen | One `<audio>` element, `audioSession.type='playback'` (AUD-02); Media Session with title, artwork, play/pause/seek/prev/next/seekto, range clock (AUD-14/43/44, `core/audio-session.js`, used by `range.js` and `mushaf.js`); clip → next clip is synchronous (`clipEnd` → `start`). | **AUD-16 was never tried on a real iPhone** (README «Known limitation», «عن التطبيق» `limit`). **«الترديد» cannot survive a locked screen as written**: a turn pauses the element and waits on `setTimeout` (`range.js` `audio.on('hold')`, `audio.js` `holdAt`); a page with no sound playing is suspended by iOS within seconds, so the timer never fires. During a turn `playbackState` is `paused`, so the lock screen may drop the player. The blob fallback (`mediaError`) is asynchronous: unknown when locked. |
| Microphone | `core/recite.js`: one request per tap, 30 s / 8 s time-outs, `play-and-record` session while recording, closed on `pagehide` (REC-10/13); `ear()` listens for the track's `ended` (RNG-41). | `record()` (the voice check) does **not** listen for the track's `ended` / `mute`, nor for the page going hidden or the audio context being interrupted: a call, Siri, a headset change or the screen locking leaves a silent recorder and a wrong grade. **The screen is kept awake only in «التسميع الحر»** (`mushaf.js`); `rec-card.js` (exam, quiz, and the plan's «سمّع الصفحة», up to five minutes) holds no wake lock, so the phone's auto-lock can cut a recitation. `getUserMedia({audio:true})` with no constraints. Samples are taken with `ScriptProcessor` on the main thread (can drop samples while the page draws marks). No record of what happened on the phone: REC-13 closed «every candidate», cause unknown. |
| Reminder | None: no `Notification`, `PushManager`, `push` / `notificationclick` in `sw.template.js`. The plan's count for today exists on the device (`hifz-logic.js` `plan()` / `items()`, shown by the hub as «وِرد اليوم», HUB-12). §1.4 lists «local reminder notifications» under phase 2 (store apps). | Everything. A browser cannot schedule a notification by itself (no such API on iPhone; Chrome's was withdrawn): it takes either a push sender or the phone's calendar. |
| APK | ARCH-01/04/05 were written so a wrapper can run the site. | Everything: no Android project, no signing key, no `/.well-known/assetlinks.json`. |

Budgets measured on `dist/` (no audio, no model): JS per page — range 142.0 KB, quiz 141.8, mushaf 140.2, exam 126.3,
plan 124.9, random 124.7, hub 109.7, settings 104.0, admin 73.4 (limit 150). **CSS 40.0 KB of 40** (app.css 39,854 B +
fonts.css 1,102 B): no step below may add a CSS rule; new UI reuses `panel`, `row`, `chips`, `chip`, `btn`, `banner`,
`field`, `muted small`. Precache 1,637 KB of 2,048. `sw.js` is outside the page budgets.

## 3. Steps

Order: no owner decision, cheapest and most useful first (1–6); then the steps that wait for his answers (7–10).
Every step: فصحى strings in the page's own `strings.*.ar.js`; requirement text added to `docs/REQUIREMENTS.md` with the
owner's words above; one push per piece of work (rule 7).

### Step 1 — «سجل الجهاز»: what the phone did (REC-20)
The three complaints happen only on the real iPhone, and nothing records them. First make them visible.
- Files: new `core/diag.js` (≤ 0.7 KB: `log(kind, data)` keeps the last 80 lines in kv `diag:log`, written after the UI,
  never throws); calls in `core/recite.js` (request start / answer / error name + message + ms, track `ended` /
  `mute` / `unmute`, audio-context `statechange`, samples received against samples expected at stop, `audioSession.type`),
  `core/audio.js` (`pause` not asked by the reader, `visibilitychange`, hold start / release, `mediaError`), and the
  platform line (iOS major, standalone or Safari, `navigator.onLine`). `pages/admin.js`: section «سجل الجهاز» with
  «انسخ السجل» and «امسح السجل» (as ADM-05: copied by the owner, nothing sent — NFR-PRV-02). DATA-51: `diag:log`,
  left out of the backup.
- Tests: unit `diag.test.mjs` (ring of 80, survives a failing store); Playwright 390 px: a recitation with Chromium's
  fake microphone whose track is stopped from the test → the log shows the `ended` line; `/admin/` copies it.
- Budget: range.js +≈1 KB (143 of 150), admin +1 KB. No CSS. Offline: all local.

### Step 2 — «الترديد» and repeats go on with the screen locked (AUD-53, RNG-45; AUD-03 amended)
- AUD-53: while a turn of «الترديد» waits, the page keeps sounding so the phone does not suspend it: a second, silent
  element loops a generated silent clip (blob URL — CSP `media-src blob:` already allows it) from `holdAt` to `release`;
  the recitation's own element stays paused at its place, so `release()` is unchanged. AUD-03 becomes «one element
  for the recitation; a silent one only during a turn». Media Session says `playing` during a turn (the lock screen keeps
  the player); its pause button ends the turn and pauses, play goes on (as «أكمل»).
- RNG-45: when the page is hidden (`visibilitychange`), «حتى أُنهي بصوتي» takes the stretch's time and a half for that
  turn (the iPhone stops the microphone of a hidden page) without marking the microphone lost; back in view it listens
  again. The turn's progress bar is not driven while hidden.
- Because it cannot be tried here, the mechanism is switchable from `/admin/` «تجربة الشاشة المقفلة» (kv `ui:hold`:
  `silent2` default · `silent1` = the same element plays the silent clip then returns to its place · `timer` = today's):
  the owner tries each locked, the log of step 1 says which turns were released on time; the losers are deleted after.
- Files: `core/audio.js` (`holdAt`, `release`, `disarm`), `core/audio-session.js` (`pos`), `pages/range.js` (hold
  handler), `pages/admin.js`, `strings.range.ar.js` (no new text expected). Budget: range.js +≈1.2 KB (≈144.5 of 150):
  if short, the silent-clip maker goes into `core/audio-session.js`, which only range and mushaf load.
- Tests: unit — the silent WAV maker (length, header); Playwright (synthetic tones, as `range.test.mjs`): with «الترديد»
  on and `document.visibilityState` stubbed to hidden, the turn ends and the next stretch plays; during a turn
  `navigator.mediaSession.playbackState === 'playing'` and exactly one extra `<audio>` exists, removed after; with
  «بلا توقف» no second element ever exists; TST-102/104 still pass.
- NFR-FEEL: nothing visible changes; no layout change. Offline: no network involved.

### Step 3 — Close AUD-16 on the owner's iPhone; say the truth on the pages (AUD-54)
- After the owner's trial (section 4, list A): the README «Known limitation» and «عن التطبيق» `limit`
  (`strings.pages.ar.js`) state what was found, for Safari and for the installed app, with the iOS version tried;
  TST-50 M-03/M-04 get the result. If an asynchronous path stops a locked phone (`mediaError` blob fallback, an
  uncached next file), AUD-54: the next file of a sequence is warmed before the current one ends (extends AUD-11 to
  clips across parts) so the change of file needs no wait.
- Tests: Playwright — a range over two parts with the second not cached: the fetch of the second starts before the
  first ends. Budget: ≈0.3 KB.

### Step 4 — The screen stays on and the recitation is never silently lost (REC-21, REC-22)
- REC-21: every recitation (`rec-card.js`: exam, quiz, random, plan page) keeps the screen awake from the tap to the
  grade (`platform.keepAwake`, as «التسميع الحر» already does), and lets it go on cancel, error and `pagehide`.
- REC-22: in `recite.js` `record()`: the track's `ended` or a `mute` longer than 2 s, the page hidden for longer than
  2 s, or the audio context left `interrupted` / `suspended` after one `resume()` → the recitation ends as if «انتهيت»
  were pressed, what was heard is checked, and the card says once «انقطع الميكروفون، فصُحِّح ما سُمع حتى انقطاعه.» with
  «سمّع مرة أخرى» (never a wrong «لم تُقرأ» for words after the cut: they stay unmarked). `getUserMedia` asks for
  `{ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: true, channelCount: 1 } }` for the
  check (the model wants the plain voice) and `echoCancellation: true` for `ear()` (the reciter's sound must not count
  as the reader's voice) — each behind `ui:mic` so the owner can compare on `/admin/`; if `OverconstrainedError`,
  `{audio:true}`.
- Files: `core/rec-card.js`, `core/recite.js`, `core/recite-page.js` (words after the cut), `strings.rec.ar.js`,
  `pages/mushaf.js` (same notice for «التسميع الحر»). Budget: quiz.js +≈1 KB (≈143), plan +1, mushaf +0.5 (≈141).
- Tests: Playwright with the fake microphone — the test stops the track mid-recitation → the notice shows, the marks
  up to the cut are kept, no word after it is «لم تُقرأ», «سمّع مرة أخرى» works; `navigator.wakeLock.request` stubbed →
  called on start, released on end / cancel; unit for the «unmarked after the cut» grade in `recite-page`.
- NFR-FEEL: the card keeps its place; nothing the reader recited is lost (§7.0).

### Step 5 — Capture off the main thread, only if the log asks for it (REC-23, SHOULD)
- Condition: the owner's log (step 1) shows samples received < 97 % of samples expected, or cuts that step 4 does not
  explain. Then `ScriptProcessor` → `AudioWorklet` (`assets/js/rec/tap.js`, a 0.5 KB processor posting 4096-sample
  blocks; CSP `script-src 'self'` allows it; `ScriptProcessor` stays as the fallback). Also the one-line guidance under
  a refusal for the iPhone: «الإعدادات ← التطبيقات ← Safari ← الميكروفون ← السماح».
- Tests: unit guard that the worklet file is in the precache list; Playwright: a 10 s fake recitation delivers
  ≥ 97 % of the expected samples by both paths. Budget: +0.6 KB on pages with the check.

### Step 6 — «التطبيق على هذا الجهاز»: install guidance where it is looked for (HUB-15, SET-07)
- SET-07: «الإعدادات» gets a section «التطبيق على هذا الجهاز»: «مثبَّت ✓» or the steps (the same `iosSteps` /
  the Android button as HUB-07, moved to `platform.js` + shared strings so both pages use one text), and the two lines
  that matter on iPhone: progress in Safari is moved by «النسخ الاحتياطي» (HUB-08), and the daily reminder needs the
  installed app (shown only once step 7/8 exists). HUB-15: the hub card's text names the benefits («يعمل دون إنترنت،
  ويبقى في شاشتك الرئيسية») — one name everywhere: «تثبيت التطبيق».
- Manifest: `shortcuts` to `plan/` («خطة الحفظ») and `range/?resume=1` («آخر ما استمعت إليه») — Android long-press;
  ignored by iOS. `tools/validate-data.mjs` checks the shortcut URLs exist.
- Tests: Playwright 390 px — settings shows the steps in a browser tab and «مثبَّت ✓» with
  `matchMedia('(display-mode: standalone)')` emulated; the hub card and settings show the same step text; `map.test.mjs`
  knows the new section. Budget: settings +0.8 KB, hub ±0. No CSS.

### Step 7 — Reminder without a server: the phone's calendar (RMD-01…03) — waits for Q1
- RMD-01: «الإعدادات» → «التذكير اليومي بالوِرد»: a time (default from the plan's «بعد الفجر / العصر / العشاء»
  anchor, else 20:00) and «أضِف التذكير إلى التقويم». It hands the phone a calendar file made on the device
  (`VEVENT`, `RRULE:FREQ=DAILY`, `VALARM`, floating local time, `SUMMARY` «وِرد اليوم — خيركم من تعلّمه», `URL` of
  `plan/`): via the share sheet on iPhone (`platform.saveFile`, type `text/calendar`), a download elsewhere.
  RMD-02: the page says how to stop it («احذف الموعد من تقويم هاتفك»). RMD-03: nothing leaves the device, works
  offline, no permission. Its text is fixed (the calendar cannot count pages). Linked from «خطة الحفظ» set-up
  (NFR-FEEL-09: one name, «التذكير اليومي بالوِرد»).
- Files: new `core/remind.js` (the ICS text; pure), `pages/settings.js`, `strings.pages.ar.js`, `pages/plan.js` (a link).
- Tests: unit — the ICS (CRLF, folding at 75 octets, UTF-8 Arabic, the chosen time, a stable `UID`); Playwright —
  choosing 05:30 and tapping yields a file whose `DTSTART` ends `T053000`. Budget: settings +1.2 KB.

### Step 8 — Reminder by Web Push: the page and the service worker (RMD-04…08) — waits for Q1, Q2
- RMD-04: the same settings section offers «فعِّل التذكير على هذا الجهاز» when `PushManager` exists (on iPhone only
  in the installed app, iOS 16.4+; otherwise the section shows the install steps of step 6). The tap asks permission
  and subscribes with the public key from `config.json` `push.key`; refusal says how to allow it. «جرِّب الآن» asks the
  sender for one notification at once. «أوقِف التذكير» unsubscribes and tells the sender to forget the device.
- RMD-05 (privacy, NFR-PRV-07): what leaves the device, only on that tap: the push address the phone's maker gave
  (endpoint + two keys) and the minute of the day in UTC. No name, no plan, no pages, no time zone; the page re-sends
  the UTC minute when the phone's offset changes (summer time). Kept on the device: `remind:prefs` { on, hh, mm, utc }.
- RMD-06: the notification's words are made on the device. Each time the hub or the plan draws or a page is graded,
  the page writes kv `plan:due` { day, left, total, next[7] } (the count of HUB-12 for today and, with nothing graded,
  for the seven days after). `sw.template.js` `push`: reads it and shows «وِرد اليوم: <n> صفحات» /
  «حان وقت وِردك اليوم» when it has no count; **always shows something** (a push with no notification makes the iPhone
  cancel the subscription). The sender's message is itself a complete notification (declarative form,
  `{"web_push":8030,"notification":{title, body, navigate}}`), so iOS 18.4+ shows the plain text even if the worker
  fails. `notificationclick` opens or focuses `plan/`. The case «today is already done» follows Q3.
- RMD-07: offline: the setting shows its state from `remind:prefs`; changing it offline says «يحتاج تغيير التذكير
  إلى اتصال» and changes nothing. RMD-08: «الخصوصية» (ABT-02) and «عن التطبيق» say exactly what RMD-05 says.
- Files: `sw.template.js` (+≈1.5 KB, `push`, `notificationclick`, a 15-line IndexedDB read of `kv`),
  `core/remind.js`, `pages/settings.js`, `pages/hub.js` + `pages/plan.js` (write `plan:due`: +0.3 KB each),
  `strings.pages.ar.js`, `site/config.json` (`push: { url, key }`, empty = the feature is hidden), every page's CSP
  `connect-src` + the sender's origin (NFR-PRV-04 amended; `tools/build.mjs` / `content-lint` know it), DATA-51.
- Tests: unit — `plan:due` from a plan fixture equals the hub's count; the UTC minute across a DST change; Playwright
  (Chromium, permission granted, the sender mocked by route): subscribe posts only { endpoint, keys, minute };
  a `push` event dispatched to the worker (CDP `ServiceWorker.deliverPushMessage`) shows «وِرد اليوم: ٧ صفحات» from a
  seeded `plan:due`, the fixed text with none, and something even when IndexedDB throws; unsubscribe posts the delete.
  Budget: settings ≈107 KB.

### Step 9 — The reminder's sender: a Cloudflare Worker (DEP-12, RMD-09…11) — waits for Q2, Q4
- `push/worker.js` + `push/wrangler.toml` (outside `site/`, never in the precache): `POST /sub` (validates that the
  endpoint's host is Apple's, Google's, Mozilla's or Microsoft's push service; at most 500 devices; key = SHA-256 of
  the endpoint), `DELETE /sub`, `POST /test`; CORS for the site's two origins only; a cron trigger every 15 minutes
  sends to the devices of that quarter-hour (VAPID ES256 + `aes128gcm` with WebCrypto, no dependency), TTL 6 h; a
  `404` / `410` answer deletes the device. Storage: one KV namespace, keys `t:<quarter 0–95>:<hash>`.
- RMD-10: the Worker logs no address and no endpoint. RMD-11: a reminder comes within 15 minutes after the chosen time.
- Free-plan numbers (Cloudflare docs, read 2026-12-22): 100,000 requests a day, 5 cron triggers per account (this uses
  1), 50 subrequests per run (so ≈ 45 devices per quarter-hour before batching is needed), 10 ms CPU per run — the
  developer confirms the signing fits in a trial run before anything is promised. KV free limits to be read when built.
- Deploy: a workflow `push-worker.yml` started by hand (`workflow_dispatch`), `wrangler deploy` with the existing
  `CLOUDFLARE_API_TOKEN` **if the owner widens it** (Q4). Secrets: the VAPID private key as a Worker secret; the public
  key in `config.json`.
- Tests: unit (node) — the VAPID header verifies with the public key; the encrypted payload decrypts with a test
  subscription's keys (RFC 8291 vector); the quarter-hour selection; host validation; `410` deletes.

### Step 10 — Android: an APK (APK-01…05, DEP-13) — waits for Q5, Q6, Q7
What follows is the cheapest form (option B of Q5); the other options change this step, see section 5.
- APK-01: a Trusted Web Activity built by Bubblewrap in GitHub Actions (`android-apk.yml`, `workflow_dispatch`): a
  1–3 MB shell that opens the site's address full screen in the phone's Chrome. It carries **no page, no Quran text and
  no audio** (rule 5 holds by construction); it updates with the site; its storage is Chrome's (progress shared with the
  site opened in Chrome). APK-02: `site/.well-known/assetlinks.json` with the signing key's SHA-256 (`tools/build.mjs`
  copies it; without it the app shows an address bar). APK-03: lock-screen audio, the reminder (step 8, as Chrome) and
  the microphone behave as in Chrome. APK-04: «عن التطبيق» says where the APK comes from and that it is not from a
  store. APK-05: the install guide for members (allow «تثبيت تطبيقات غير معروفة», the Play Protect question).
- Signing key: made once, kept as GitHub secrets (`ANDROID_KEYSTORE_B64`, `ANDROID_KEYSTORE_PASSWORD`,
  `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`) and a copy with the owner: a lost key means every member uninstalls
  and installs again.
- Tests: CI — `apksigner verify`, the APK's manifest names the right host, `assetlinks.json` matches the key's
  fingerprint, APK ≤ 5 MB and contains no `*.mp3|*.mp4|*.m4a`; Playwright cannot run it — a member with an Android
  phone tries it (section 4, list D).

### Step 11 — The car: Android Auto (owner, 2026-12-25) — after the Jazariyya; to be planned by app-planner
The owner tried to open the site on his car's screen and did not find it in Android Auto's launcher («كنت عايز اشغله
على العربيه مش لاقيه»); he wants to see «الشاشة و المصحف و شاشة العرض على شاشة العربية», and decided: «زوده لخطة
التطبيق بعد مانخلص الجزرية بس افضل عالاقل شاشة العرض تظهر».
- Why it is not there: the launcher lists Android apps that declare car support; the site runs inside Chrome. It needs
  the Android app of step 10 (Q5 answer C, the full APK) with a native media service (Media3 `MediaLibraryService`,
  `automotive_app_desc`); an app installed from an APK shows in Android Auto only with «Unknown sources» on in its
  developer settings — Google Play removes that, with its own review for car apps.
- What Android Auto allows (read 2026-12-25: <https://developer.android.com/training/cars>): an audio app gets Google's
  own screens — a browse list and «now playing» (title, subtitle, artwork, controls); it cannot draw its own page while
  driving. Custom UI is for parked categories only (games on Android Auto; video and browsers on cars with Android
  built in; parked video for Android Auto was announced in May 2026 for Android 17 phones — availability not checked).
  So the mushaf page and «وضع العرض» as they are cannot be shown on the car's screen.
- The target, nearest to the owner's wish (the planner checks each against Google's car quality rules before promising
  it): the app in the launcher; browse = suras, the last range, the poems; «now playing» = sura and verse number, the
  current verse's text as the title, changing with the recitation (long verses are cut by the car); controls and the
  steering wheel = play, pause, next / previous verse, repeat the range. To investigate, because he asked that the
  display at least shows: (a) the current verse drawn as the «now playing» artwork image (text in an image — may be
  refused by the car-app review; legibility on a small square), (b) the parked-video route when it reaches Android
  Auto, (c) what the phone on a holder already gives (the stage display with the screen kept on, step 4).
- Rules that hold: audio is fetched, never bundled (rule 5); Quran text from Tanzil; anything that costs money (a Play
  developer account) is the owner's decision (rule 9).

## 4. Risks, and what only a real phone can show (for the owner to try)

Not testable here: a real iPhone's lock screen, its microphone, its notifications, the car. Each list is a few minutes.

- **A — lock screen (after step 2), installed app and Safari, each:** (1) a range of 10 verses, lock: does it reach the
  end and repeat? (2) the same across two parts; (3) «الترديد» «مهلة بقدر المقطع», lock for 3 minutes: does every turn
  go on? repeat with each of the three choices on `/admin/`; (4) the lock-screen buttons and the picture; (5) the car:
  title, next / previous; (6) a phone call in the middle: does play on the lock screen go on? Then «انسخ السجل».
- **B — microphone (after steps 1 and 4):** a whole page in the plan (3–5 min) without touching the phone; a
  recitation with a call or Siri in the middle; AirPods taken out in the middle; «الترديد» «بصوتك» in the car. Then
  «انسخ السجل».
- **C — reminder (after 7 or 8/9):** the calendar file opens «إضافة إلى التقويم» from the installed app; a push arrives
  with the phone locked, on the chosen time ± 15 min, three days running; its text has today's count; a tap opens the
  plan; after the phone was off for a day.
- **D — APK (after step 10), a member with Android:** installs, opens without an address bar, plays locked, records.

Risks:
- The silent second element may not keep an iPhone's page alive, or may take the lock-screen player; hence the three
  switchable ways and the log (step 2). If none works, «الترديد» locked is a real limit of the web on iPhone and the
  pages must say so (step 3).
- iPhone, installed app: Wake Lock works only from iOS 18.4; before it REC-21 does nothing and the page should say
  «أبقِ الشاشة مضاءة أثناء التسميع» once.
- Web Push on iPhone: exists only in the installed app; a subscription can be cancelled by the system (then the
  setting shows «أُوقِف التذكير — فعِّله من جديد» on the next opening); the home-screen app's storage is separate from
  Safari's, so the count comes from the plan kept **in the installed app**.
- Adding a server breaks a line the site has held until now (ARCH-06 «no feature depends on a server», NFR-PRV-01/02):
  it holds device addresses, even if nothing about the reader. That is Q1/Q2, the owner's.
- Budgets: range.js ends near 145 of 150 KB after steps 1–2; CSS has no room at all.
- Android from 2027 (Google's «developer verification», already in force in three countries since 2026-09-30): an APK
  from an unverified developer is refused on ordinary phones unless the user goes through an «advanced» path. A free
  «limited distribution» account (no identity document, up to 50 devices) exists — it is still an account at Google (Q7).
- The APK and push on the **trial** address would put the trial site (with the Tuhfa recitation, rule 5) in members'
  hands; production is released only by the owner (Q6).
- The GitHub account's suspensions (rule 7): the APK and Worker workflows are started by hand, never on push.

## 5. Owner decisions (not decided here)

**Answered by the owner, 2026-12-23 (chat):**
- Q8: «بس مع «الترديد»» and «مش بيقف» — on his locked iPhone plain listening goes on; the sound stops only with «الترديد». Step 2 is aimed at «الترديد»; the lock-screen buttons (AUD-16) are the rest.
- Q1: C — «الاتنين، التقويم الأول»: the calendar first (step 7), then Web Push (steps 8–9).
- Q2: A — «أيوه»: the free Cloudflare Worker may store, per device, only its push address and the minute chosen.
- Q5: C — «APK كامل»: a full Capacitor APK (step 10 to be re-planned for C: the site's files inside the app, the reminder as a local notification without the server, audio still fetched from R2 — never bundled, rule 5).
- Still open: Q3, Q4, Q6, Q7 (asked when their steps come).


**Q1 — How should «تذكير يومي بالورد» reach the phone?**
- A. The phone's calendar only (step 7): free, no server, nothing leaves the phone, works today on every phone; fixed
  words (no page count); the member adds and removes it in his calendar.
- B. Web Push only (steps 8–9): a real notification with today's count; needs the installed app on iPhone, and a small
  sender that keeps each device's push address and reminder time.
- C. Both: the calendar now, push after.
- D. None for now.

**Q2 — (if B or C) May the site have its first server-side piece, a Cloudflare Worker on the free plan that stores,
per device, its push address and the minute of its reminder — nothing else?**
- A. Yes, on the owner's Cloudflare account (cost 0 at the group's size; the privacy page is updated).
- B. No: stay with the calendar.

**Q3 — (if push) A member who already finished today's pages when the reminder is due:**
- A. Still gets one, with other words («أتممتَ وِرد اليوم، بارك الله فيك»).
- B. Gets the usual reminder (simplest).
- C. Gets none — possible only if the phone tells the sender «done today» each day (the sender then learns that the
  member opened the app and finished; on iPhone there is no other way to stay silent).

**Q4 — (if push) Keys and access.** The sender needs (1) a key pair made once — private half as a secret of the
Worker, public half in the site; (2) a Cloudflare API token allowed to edit Workers and KV (today's token deploys
Pages only, as far as the workflows show).
- A. The owner widens the existing token (Cloudflare dashboard → API Tokens → add «Workers Scripts: Edit» and
  «Workers KV Storage: Edit») and a hand-started workflow makes the key pair and deploys.
- B. The owner makes a second token for the Worker only and adds it as the GitHub secret `CLOUDFLARE_WORKERS_TOKEN`.
- C. The owner creates the Worker himself in the dashboard from the file Claude prepares (no token in GitHub).

**Q5 — Android: which form?**
- A. No APK: members install from Chrome («تثبيت التطبيق», works today, HUB-07). Cost 0, no key, no account; lock-screen
  audio, push and microphone are Chrome's. Nothing to send as a file.
- B. A small APK that opens the site (Trusted Web Activity, step 10): cost 0; a signing key in GitHub secrets; a file
  to send in the group; needs Chrome on the phone; same abilities as A; updates with the site.
- C. A full APK with the site inside (Capacitor): cost 0 in money, much more work and upkeep — every site change is a
  new APK installed by hand; its storage is its own (progress moved by backup); the audio, the mushaf fonts and the
  speech model must be fetched from the site across origins (CSP, CORS, new caching code, since rule 5 forbids
  putting audio in it); in return: a reminder with no server at all and native control of background audio.
- D. Not now: iPhone first.

**Q6 — (if B or C) Which address does the APK open, and when?**
- A. `khayrukum.app`, built only after the owner releases production.
- B. The trial address now, for named testers only (it carries the recitations that wait for permission — rule 5).

**Q7 — (if B or C) Where do members get the APK, and Google's 2027 rule?**
- A. A GitHub Release of the repository (public link). B. A file the owner sends in the group. C. A page of the site.
- And: when Google's verification reaches Egypt / Germany (planned 2027) — (i) the owner opens the free
  «limited distribution» account (≤ 50 devices), (ii) members use the «advanced» install path, (iii) decide then.

**Q8 — A fact, not a choice (it sharpens step 2):** today, on the owner's iPhone, when does the sound stop with the
screen locked? (a) at once; (b) at the end of the verse / the file; (c) only with «الترديد» on; (d) only in the
installed app, not in Safari; (e) it does not stop — the wish is the lock-screen buttons.

## 6. New requirement IDs (next free numbers, grep of 2026-12-22)

AUD-53, AUD-54 · RNG-45 · REC-20…23 · HUB-15 · SET-07 · RMD-01…11 (new family «التذكير») · NFR-PRV-07 ·
DEP-12, DEP-13 · APK-01…05 (new family) · tests from TST-107. Amended: AUD-03, AUD-16 (closed by trial), ABT-02,
NFR-PRV-04 (CSP), ARCH-06, §1.4 (phase 2 no longer «store apps»), §7.5, README map and «Known limitation».

Sources read for the platform facts: WebKit «Meet Declarative Web Push» and «Web Push for Web Apps on iOS and iPadOS»;
Cloudflare Workers limits; Google «Understanding Android developer verification».
