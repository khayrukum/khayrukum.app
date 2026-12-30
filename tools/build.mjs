#!/usr/bin/env node
// Minimal build (§9.1): copy site/ → dist/, generate sw.js with the inlined hash list (OFF-02a), config.json,
// build.json and fonts.css; enforce budgets (OFF-05, NFR-PERF-03); apply the audio switch (AUD-40/41).
//
//   node tools/build.mjs [--out dist] [--audio on|off|auto] [--audio-dir local-audio] [--version 1.0.0] [--strict]
//                        [--quran-font hafs|amiri]
//
// --audio-dir  where the audio of each collection lives (default site/audio): tuhfa/{bayt,chapter}/*.mp3, tuhfa/full.mp3,
//              minshawi/*.mp4. Never committed. A collection whose files are absent is left out of the build.
// --quran-font the Quran face instead of config.json `quranFont` (DEP-12: `release` with --strict, else `trial`)
// --strict     fail on warnings that a release must not have (missing Quran text, missing fonts).
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, SITE, readJson, tryJson, sha256, walk, ok, warn, fail } from './lib/util.mjs';
import { guard } from './lib/precache.mjs';
import { fontsCss, FACES, HAFS } from './fonts.mjs';
import { packJs } from './lib/pack-js.mjs';
import * as acorn from 'acorn';

const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d; };
const OUT = path.resolve(ROOT, opt('--out', 'dist'));
const STRICT = argv.includes('--strict');
const cfg = readJson(path.join(SITE, 'config.json'));
const local = tryJson(path.join(SITE, 'config.local.json')) || {};
const audioFlag = opt('--audio', null);
const audioDir = path.resolve(ROOT, opt('--audio-dir', local.audioDir || 'site/audio'));
// --audio auto (hosted builds): on when the files of at least one collection were fetched into the audio folder, else off
const anyAudio = () => readJson(path.join(SITE, 'data/audio/index.json')).collections.some(c => readJson(path.join(SITE, 'data/audio', c.manifest)).items.some(it => fs.existsSync(path.join(audioDir, it.src.replace(/^audio\//, '')))));
const audioOn = audioFlag === 'auto' ? anyAudio() : audioFlag ? audioFlag === 'on' : (local.audio?.enabled ?? cfg.audio.enabled);
// MSH-07: the page fonts of «المصحف» are never in Git (96 MB): tools/mushaf/fetch-fonts.mjs puts them in a folder,
// and the page is in the build when every one of them is there with its sha256
const mushafDir = path.resolve(ROOT, opt('--mushaf', local.mushafDir || 'local-mushaf'));
const QPC = readJson(path.join(ROOT, 'tools/mushaf/qpc2.json'));
const mushafOn = Object.keys(QPC.files).every(f => fs.existsSync(path.join(mushafDir, f)));
// DEP-12, OFF-35: which Quran face this build has. «hafs»: the Complex's face is declared and its file precached,
// «Amiri Quran» is shipped but not precached. «amiri»: no face, file or licence text of the Complex's font at all.
const quranFont = opt('--quran-font', cfg.quranFont?.[STRICT ? 'release' : 'trial']);
if (!['hafs', 'amiri'].includes(quranFont)) { fail(`quranFont is «${quranFont}»: hafs or amiri (config.json, DEP-12)`); process.exit(1); }
const HAFS_LICENCE = 'assets/fonts/LICENSES/KFGQPC-Hafs.txt';
const AMIRI_QURAN = 'assets/fonts/' + FACES.find(f => f[0] === 'Amiri Quran')[2];
const version = opt('--version', process.env.APP_VERSION || cfg.appVersion);
const MB = 1048576;
let problems = 0;
const strictWarn = m => { if (STRICT) { fail(m); problems++; } else warn(m); };

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

// ---------- content gates ----------
const quranOk = fs.existsSync(path.join(SITE, 'data/quran/002.json'));
const index = readJson(path.join(SITE, 'data/exams/index.json'));
const excluded = [];
for (const e of index.exams) {
  if (e.status !== 'published') continue;
  const f = path.join(SITE, 'data/exams', e.file || '');
  const needsQuran = e.kind === 'quran';
  if (!fs.existsSync(f) || (needsQuran && !quranOk)) { excluded.push(e.id); }
  else { const x = readJson(f); if (x.ported && x.ported.status !== 'complete') strictWarn(`${e.id}: ported.status is "${x.ported.status}" (pending: ${(x.ported.pending || []).length})`); }
}
if (excluded.length) {
  const msg = `\n######## EXAMS EXCLUDED: ${excluded.join(', ')} ########\n# Their data or the Quran text is missing. Run: npm run import:tanzil && npm run port\n# See CONTENT-TODO.md. They are shown as «قريبًا» until then.\n`;
  if (STRICT) { fail(msg); process.exit(1); } else warn(msg);
}

// ---------- copy ----------
// Shipped JS: comments go, and the white space between two tokens but its line break (tools/lib/pack-js.mjs).
// Shipped CSS (v2.9, the stylesheet reached its budget): comments go, runs of white space become one space, and the
// space around `{ } ; ,` and after `:` goes. Selectors, values and their order stay as written.
const packCss = src => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ').replace(/ ?([{};,]) ?/g, '$1').replace(/: /g, ':').replace(/;}/g, '}').replace(/ > /g, '>').replace(/([ :(,])0\.(\d)/g, '$1.$2').trim() + '\n';
// Shipped HTML: the line breaks between the tags of <head> go (they mean nothing there; 19 pages, and the precache was
// at its floor). OFF-35, NFR-TYP-09: a «hafs» build preloads the Hafs file where the source preloads «Amiri Quran»,
// which it only fetches when the Hafs file fails
const packHtml = src => (quranFont === 'hafs' ? src.replace(AMIRI_QURAN, 'assets/fonts/' + HAFS[2]) : src)
  .replace(/>\n(?=<(?:meta|title|link|script|\/head))/g, '>');
// OFF-05g: the line breaks between the tags of <body> go too — only between tags that start on their own line anyway
// (between inline ones a line break is a space the reader sees), so any other tag there stops the build
const BLOCK = /^(?:html|body|div|header|main|nav|footer|section|article|aside|h[1-6]|p|ul|ol|li)$/;
const packBody = (html, rel) => {
  const at = html.indexOf('<body'); if (at < 0) return html;
  return html.slice(0, at) + html.slice(at).replace(/>\n(?=<)/g, (m, i, body) => {
    const before = /<\/?([a-z][a-z0-9-]*)[^<>]*$/i.exec(body.slice(0, i))?.[1], after = /^<\/?([a-z][a-z0-9-]*)/i.exec(body.slice(i + 2))?.[1];
    if (!BLOCK.test(before) || !BLOCK.test(after)) { fail(`${rel}: a line break between <${before}> and <${after}> in <body> may be a space the reader sees (tools/build.mjs, OFF-05g)`); process.exit(1); }
    return '>';
  });
};
// OFF-05g: what only the tools read in the source is not shipped. A field goes on this list only when no module under
// site/assets/js/ names it (tests/unit/precache.test.mjs fails as soon as one does). By the files it is taken from:
const TOOLS_ONLY = [{
  files: /^data\/exams\/(?!index\.json$)[^/]+\.json$/,
  top: ['plainQuotes',   // tools/content-lint.mjs
    'ported',            // tools/validate-data.mjs, tools/release-check.mjs, this file (from site/)
    'retired'],          // tools/validate-data.mjs, tools/import-poem-exam.mjs
  anywhere: ['outOfRange'], // tools/validate-data.mjs, tools/port/align.mjs
}];
const withoutToolsOnly = (rel, j) => {
  for (const d of TOOLS_ONLY.filter(x => x.files.test(rel))) {
    for (const k of d.top) delete j[k];
    (function walkIn(x) { if (x && typeof x === 'object') { for (const k of d.anywhere) delete x[k]; Object.values(x).forEach(walkIn); } })(j);
  }
  return j;
};
// OFF-05g: a file that only the tools read is left out of the build: data/quran/rub-openings.json (the old plan's;
// written by tools/import-tanzil.mjs, checked by tools/validate-data.mjs)
const SKIP = rel => rel === 'data/quran/rub-openings.json' || rel === 'sw.template.js' || rel === 'config.local.json' || rel.startsWith('audio/') || (!audioOn && rel.startsWith('data/audio/'))
  || rel === 'assets/css/fonts.css' || rel.endsWith('.DS_Store') || (quranFont !== 'hafs' && (rel === 'assets/fonts/' + HAFS[2] || rel === HAFS_LICENCE));
for (const rel of walk(SITE)) {
  if (SKIP(rel)) continue;
  const dst = path.join(OUT, rel);
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  if (rel.startsWith('assets/js/') && rel.endsWith('.js')) fs.writeFileSync(dst, packJs(fs.readFileSync(path.join(SITE, rel), 'utf8')));
  else if (rel.startsWith('assets/css/') && rel.endsWith('.css')) fs.writeFileSync(dst, packCss(fs.readFileSync(path.join(SITE, rel), 'utf8')));
  else if (rel.endsWith('.html')) fs.writeFileSync(dst, packBody(packHtml(fs.readFileSync(path.join(SITE, rel), 'utf8')), rel));
  else fs.copyFileSync(path.join(SITE, rel), dst);
}
// OFF-05 (2026-12-26, the precache was 0.5 KB from its limit): the icon file is shipped without what every line
// drawing repeats — `fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"`
// is said once, on the <svg> that `ui.icon()` writes, and inherited through <use>. A symbol with another stroke width
// keeps it; a filled one (no attribute of its own, every shape with its fill) says `stroke="none"`; any other symbol
// stops the build. The source file stays the designer's (tests/unit/icons.test.mjs); so does the rendering.
{
  const f = path.join(OUT, 'assets/icons/ui.svg'), LINE = /^ fill="none" stroke="currentColor" stroke-width="([\d.]+)" stroke-linecap="round" stroke-linejoin="round"$/;
  const said = fs.readFileSync(path.join(SITE, 'assets/js/core/ui.js'), 'utf8').includes('aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><use ');
  if (!said) { fail('ui.icon() no longer says the line attributes that the build takes off ui.svg'); process.exit(1); }
  const out = fs.readFileSync(f, 'utf8').replace(/<symbol id="([^"]+)" viewBox="([^"]+)"([^>]*)>([\s\S]*?)<\/symbol>\n?/g, (m, id, vb, at, body) => {
    const w = LINE.exec(at), shapes = body.match(/<\w+[^>]*>/g) || [];
    let keep;
    if (w) keep = w[1] === '1.6' ? '' : ` stroke-width="${w[1]}"`;
    else if (!at && !/stroke/.test(body) && shapes.every(x => / fill="/.test(x))) keep = ' stroke="none"';
    else { fail(`ui.svg: the symbol ${id} is neither a line drawing nor a filled one (tools/build.mjs)`); process.exit(1); }
    return `<symbol id="${id}" viewBox="${vb}"${keep}>${body}</symbol>`;
  });
  fs.writeFileSync(f, out);
}
if (excluded.length) {
  const idx = readJson(path.join(OUT, 'data/exams/index.json'));
  idx.exams.forEach(e => { if (excluded.includes(e.id)) e.status = 'soon'; });
  fs.writeFileSync(path.join(OUT, 'data/exams/index.json'), JSON.stringify(idx, null, 2) + '\n');
}

// ---------- fonts.css (only faces whose files exist) ----------
const { css, missing } = fontsCss(path.join(SITE, 'assets/fonts'), quranFont);
fs.writeFileSync(path.join(OUT, 'assets/css/fonts.css'), packCss(css));
if (missing.length) strictWarn(`fonts missing (system fallbacks used): ${missing.join(', ')} — see CONTENT-TODO.md`);
if (!fs.existsSync(path.join(SITE, 'assets/fonts/LICENSES')) || walk(path.join(SITE, 'assets/fonts/LICENSES')).filter(f => /OFL/i.test(f)).length === 0) strictWarn('assets/fonts/LICENSES/ has no OFL texts (LIC-30)');
if (quranFont === 'hafs' && !fs.existsSync(path.join(SITE, HAFS_LICENCE))) { fail(`${HAFS_LICENCE} is missing: the font may not ship without its licence (LIC-36)`); problems++; }

// ---------- audio (AUD-40/41) ----------
const outCfg = { ...cfg, appVersion: version, audio: { ...cfg.audio, enabled: audioOn }, mushaf: { enabled: mushafOn }, quranFont };
if (mushafOn) {
  fs.mkdirSync(path.join(OUT, 'assets/mushaf'), { recursive: true }); let bytes = 0;
  for (const [f, [, sum, size]] of Object.entries(QPC.files)) {
    const buf = fs.readFileSync(path.join(mushafDir, f));
    if (sha256(buf) !== sum) { fail(`${f}: sha256 differs from tools/mushaf/qpc2.json`); process.exit(1); }
    fs.writeFileSync(path.join(OUT, 'assets/mushaf', f), buf); bytes += size;
  }
  ok(`«المصحف»: ${Object.keys(QPC.files).length} page fonts copied (${(bytes / MB).toFixed(0)} MB), fetched a page at a time (MSH-07)`);
} else { warn(`«المصحف» left out: its page fonts are not under ${path.relative(ROOT, mushafDir)} (node tools/mushaf/fetch-fonts.mjs)`); }
if (audioOn) {
  // Per collection (AUD-33): its files are copied from the audio folder and checked against its manifest.
  // A collection none of whose files are there is left out of this build (its pages say so); so is, in a
  // --strict (release) build, a collection without a recorded grant: it is never served.
  const aidx = readJson(path.join(SITE, 'data/audio/index.json'));
  const perm = readJson(path.join(SITE, 'data/audio/permission.json'));
  const kept = [];
  for (const c of aidx.collections) {
    const man = readJson(path.join(SITE, 'data/audio', c.manifest));
    const byOwner = perm.collections?.[c.id]?.status === 'owner-decision'; // LIC-23: published on the owner's decision, no recorded grant
    const granted = byOwner || (perm.collections?.[c.id]?.status === 'granted' && perm.collections[c.id].granted && c.permission.granted);
    const local = it => path.join(audioDir, it.src.replace(/^audio\//, ''));
    const have = man.items.filter(it => fs.existsSync(local(it)));
    const drop = why => { warn(`audio collection «${c.id}» is left out of this build: ${why}`); fs.rmSync(path.join(OUT, 'data/audio', c.manifest), { force: true }); };
    if (STRICT && !granted) { drop('no recorded grant in permission.json (AUD-33)'); continue; }
    if (!have.length) { drop(`none of its files is under ${path.relative(ROOT, audioDir)}`); continue; }
    if (have.length < man.items.length) { fail(`audio enabled but ${man.items.length - have.length} files of «${c.id}» are missing under ${path.relative(ROOT, audioDir)}`); process.exit(1); }
    for (const it of man.items) {
      const buf = fs.readFileSync(local(it));
      if (it.sha256 && sha256(buf) !== it.sha256) { fail(`${it.src}: sha256 differs from the manifest (run check-audio --write; for a recitation, tools/audio/import-recitation.mjs)`); process.exit(1); }
      const dst = path.join(OUT, it.src); fs.mkdirSync(path.dirname(dst), { recursive: true }); fs.writeFileSync(dst, buf);
    }
    if (!granted) warn(`audio collection «${c.id}» is in this build but permission.json does not record a grant: this build must not be deployed (LIC-20, LIC-23). release-check.mjs will fail.`);
    ok(`audio collection «${c.id}»: ${man.items.length} files copied from ${path.relative(ROOT, audioDir)}${byOwner ? ' (owner decision, LIC-23)' : ''}`);
    kept.push(c);
  }
  if (!kept.length) { fail(`audio enabled but no collection could be included (files under ${path.relative(ROOT, audioDir)}, grants in permission.json)`); process.exit(1); }
  if (kept.length < aidx.collections.length) fs.writeFileSync(path.join(OUT, 'data/audio/index.json'), JSON.stringify({ ...aidx, collections: kept }, null, 2) + '\n');
} else ok('audio disabled: no audio files, no audio manifest in the build (AUD-40)');
// OFF-30: the size of «احفظ المصحف كله» in Settings (core/offline-pack.js): the suras' text and outlines (OFF-32), and
// with «المصحف» its lines and fonts
{ const sz = f => { try { return fs.statSync(path.join(OUT, f)).size; } catch { return 0; } }, pad = (k, w) => String(k).padStart(w, '0'); let bytes = 0;
  for (let s = 1; s <= 114; s++) bytes += sz(`data/quran/${pad(s, 3)}.json`) + sz(`data/outlines/${pad(s, 3)}.json`);
  if (mushafOn) { for (let k = 1; k <= 13; k++) bytes += sz(`data/mushaf/l${pad(k, 2)}.json`); for (const f of Object.keys(QPC.files)) bytes += sz(`assets/mushaf/${f}`); }
  outCfg.pack = { bytes }; }
fs.writeFileSync(path.join(OUT, 'config.json'), JSON.stringify(outCfg, null, 2) + '\n');
// REC-16: cross-origin isolation on every page (Cloudflare Pages reads _headers; sw.js adds the same to the pages it serves)
fs.writeFileSync(path.join(OUT, '_headers'), '/*\n  Cross-Origin-Opener-Policy: same-origin\n  Cross-Origin-Embedder-Policy: require-corp\n');

// ---------- speech model for «التسميع» (REC) ----------
// The model (tools/asr/export.py → R2 models/<name>/) and the runtime (tools/asr/vendor.mjs → site/assets/asr/) are
// never in Git. With both present the build copies the model to models/<name>/, splits every file larger than the host
// allows (Cloudflare Pages: 25 MiB) into <file>.part0… (listed in parts.json, joined by the worker) and writes
// data/asr.json, which turns the microphone on. Without them data/asr.json says { model: null }: no microphone.
{
  const ASR = 'whisper-base-ar-quran', PART = 24 * MB;
  const mdir = path.join(path.resolve(ROOT, opt('--models', local.modelsDir || 'local-models')), ASR);
  const runtime = fs.existsSync(path.join(OUT, 'assets/asr/transformers.js'));
  if (runtime && fs.existsSync(path.join(mdir, 'config.json'))) {
    const parts = {}; let bytes = 0;
    // walk() gives paths relative to the folder it walks
    for (const r of walk(mdir)) {
      const f = path.join(mdir, r), rel = r.split(path.sep).join('/'); const dest = path.join(OUT, 'models', ASR, rel); const size = fs.statSync(f).size; bytes += size;
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      if (size <= PART) { fs.copyFileSync(f, dest); continue; }
      const buf = fs.readFileSync(f); const k = Math.ceil(size / PART); parts[rel] = k;
      for (let i = 0; i < k; i++) fs.writeFileSync(`${dest}.part${i}`, buf.subarray(i * PART, (i + 1) * PART));
    }
    fs.writeFileSync(path.join(OUT, 'models', ASR, 'parts.json'), JSON.stringify(parts));
    fs.writeFileSync(path.join(OUT, 'data/asr.json'), JSON.stringify({ model: ASR, bytes: bytes + fs.statSync(path.join(OUT, 'assets/asr/ort-wasm-simd-threaded.wasm')).size }));
    ok(`speech model «${ASR}»: ${(bytes / MB).toFixed(1)} MB${Object.keys(parts).length ? `, ${Object.keys(parts).length} files split` : ''}`);
  } else {
    fs.rmSync(path.join(OUT, 'assets/asr'), { recursive: true, force: true });
    fs.writeFileSync(path.join(OUT, 'data/asr.json'), '{"model":null}');
    if (runtime || fs.existsSync(mdir)) warn(`speech model left out: ${runtime ? `no model under ${path.relative(ROOT, mdir)}` : 'no runtime (node tools/asr/vendor.mjs)'}`);
  }
}

// OFF-05d: a data file that says `"precache": false` at its top level is left out of the precache; the service worker
// is given the list and keeps each one the first time it is read (khayr-data-v1) — by the file's own word, no name in code
const KEPT = [];
// ---------- JSON written without spaces (OFF-05, 2026-12-20) ----------
// The data files are kept readable in Git; the site gets them minified (the whole recitation's manifest and the
// finder's index outgrew the precache budget, 2.17 MB, when parts 36–59 came in). Same values, fewer bytes.
{
  let saved = 0;
  for (const rel of walk(OUT)) {
    if (!rel.endsWith('.json')) continue;
    const f = path.join(OUT, rel), s0 = fs.readFileSync(f, 'utf8'); let s1;
    try { const j = withoutToolsOnly(rel.split(path.sep).join('/'), JSON.parse(s0)); s1 = JSON.stringify(j); if (j?.precache === false && rel.startsWith('data/')) KEPT.push(rel.split(path.sep).join('/')); } catch (e) { fail(`${rel}: not valid JSON (${e.message})`); process.exit(1); }
    if (s1.length < s0.length) { fs.writeFileSync(f, s1); saved += Buffer.byteLength(s0) - Buffer.byteLength(s1); }
  }
  // (the web manifest is JSON under another name: the same, 2026-12-26)
  { const f = path.join(OUT, 'manifest.webmanifest'), s0 = fs.readFileSync(f, 'utf8'); fs.writeFileSync(f, JSON.stringify(JSON.parse(s0))); saved += Buffer.byteLength(s0) - fs.statSync(f).size; }
  ok(`JSON minified: ${(saved / MB).toFixed(2)} MB saved`);
}

// ---------- precache list ----------
// PLN-20: the suras outside the precached set (data/quran/source.json `precache`) are kept once read (OFF-05a);
// OFF-32: so are their outlines (data/outlines/NNN.json), the precached suras' outlines and the index are precached
const QPRE = new Set(JSON.parse(fs.readFileSync(path.join(OUT, 'data/quran/source.json'), 'utf8')).precache || []);
const quranLater = rel => { const m = rel.match(/^data\/(?:quran|outlines)\/(\d{3})\.json$/); return !!m && QPRE.size > 0 && !QPRE.has(+m[1]); };
// AUD-51: a recitation marked `precache: false` in data/audio/index.json (a second reciter) is kept once read instead
const ALATER = new Set((readJson(path.join(SITE, 'data/audio/index.json')).collections || []).filter(c => c.precache === false).map(c => 'data/audio/' + c.manifest));
// OFF-05b: the sharh of a poem marked `sharhPrecache: false` in data/poems.json is kept once read instead (the matn page reads it as it opens)
const SLATER = new Set(readJson(path.join(SITE, 'data/poems.json')).poems.filter(p => p.sharh && p.sharhPrecache === false).map(p => `data/${p.id}/sharh.json`));
// OFF-02 (2026-12-26): the maskable 512 px icon is named by the web manifest only — the system fetches it itself when
// the app is installed, online, and keeps its own copy; no page draws it — so it is not in the list (81 KB). The plain
// 512 px one stays: the lock screen's picture of what is playing is it (core/audio-session.js), offline too.
const MANIFEST_ONLY = new Set(['assets/icons/icon-512-maskable.png']);
const PRE = rel => /\.(html|css|js|json|webmanifest|png|svg|woff2)$/.test(rel) && !MANIFEST_ONLY.has(rel) && !(quranFont === 'hafs' && rel === AMIRI_QURAN) && !quranLater(rel) && !ALATER.has(rel) && !SLATER.has(rel) && !KEPT.includes(rel) && !rel.startsWith('audio/') && !rel.startsWith('data/tafsir/') && !rel.startsWith('data/audio/words/') && !rel.startsWith('models/') && !rel.startsWith('assets/asr/') && !rel.startsWith('assets/mushaf/') && !/^data\/mushaf\/l\d/.test(rel) && rel !== 'data/quran/find.json' && rel !== 'sw.js' && !rel.startsWith('assets/fonts/LICENSES');
// SOURCE_DATE_EPOCH (set by the deploy workflows to the commit time) makes a re-deploy of the same commit byte-identical (OFF-10).
const date = (process.env.SOURCE_DATE_EPOCH ? new Date(+process.env.SOURCE_DATE_EPOCH * 1000) : new Date()).toISOString();
const files0 = walk(OUT).filter(PRE);
const entries0 = files0.map(rel => { const b = fs.readFileSync(path.join(OUT, rel)); return { url: rel, sha256: sha256(b), bytes: b.length }; });
const BUILD_HASH = sha256(JSON.stringify(entries0)).slice(0, 12);
fs.writeFileSync(path.join(OUT, 'build.json'), JSON.stringify({ version, date, hash: BUILD_HASH, audio: audioOn }) + '\n');
const bj = fs.readFileSync(path.join(OUT, 'build.json'));
const entries = entries0.concat({ url: 'build.json', sha256: sha256(bj), bytes: bj.length }).sort((a, b) => a.url.localeCompare(b.url));
const total = entries.reduce((a, e) => a + e.bytes, 0);
if (total > 2 * MB) { fail(`precache is ${(total / MB).toFixed(2)} MB > 2.0 MB (OFF-05)`); process.exit(1); }
ok(`precache: ${entries.length} files, ${(total / 1024).toFixed(0)} KB (budget 2048 KB)`);
// OFF-05c: the same list as the build with every recitation and the speech model would have it (the trial address) —
// worked out from the repository, with no audio file at hand (tools/lib/precache.mjs), so that a build without audio
// (`npm test`, CI) fails where that one would
{
  const g = guard(entries), full = g.full;
  if (!g.ok) { fail(`precache with every recitation and the speech model would be ${(full / MB).toFixed(3)} MB > 2.0 MB (OFF-05c): ${(-g.free / 1024).toFixed(1)} KB over — the trial build would fail`); process.exit(1); }
  ok(`precache with every recitation and the speech model (computed, OFF-05c): ${(full / 1024).toFixed(1)} KB (budget 2048 KB, ${(g.free / 1024).toFixed(1)} KB free)`);
}

const audioManifests = audioOn ? walk(path.join(OUT, 'data/audio')).filter(f => !f.includes('/') && !['index.json', 'permission.json', 'words.json'].includes(f)).map(f => 'data/audio/' + f) : [];
const sw = fs.readFileSync(path.join(SITE, 'sw.template.js'), 'utf8')
  .replace('__BUILD_HASH__', BUILD_HASH)
  .replace('__PRECACHE__', JSON.stringify(entries))
  .replace('__AUDIO_MANIFESTS__', JSON.stringify(audioManifests))
  .replace('__KEPT__', JSON.stringify(KEPT.sort()));
fs.writeFileSync(path.join(OUT, 'sw.js'), sw);

// ---------- budgets (NFR-PERF-03) ----------
const importsOf = (file, seen = new Set()) => {
  if (seen.has(file)) return seen; seen.add(file);
  const src = fs.readFileSync(file, 'utf8');
  // read from the parsed program, not by a pattern: a pattern once counted a page's own file alone and passed (2026-12-29)
  for (const n of acorn.parse(src, { ecmaVersion: 'latest', sourceType: 'module' }).body) if (typeof n.source?.value === 'string' && n.source.value.startsWith('.')) importsOf(path.resolve(path.dirname(file), n.source.value), seen);
  return seen;
};
for (const page of walk(path.join(OUT, 'assets/js/pages'))) {
  const set = importsOf(path.join(OUT, 'assets/js/pages', page));
  const bytes = [...set].reduce((a, f) => a + fs.statSync(f).size, 0);
  if (set.size < 2) { fail(`${page}: its graph has one module — the imports were not followed`); problems++; }
  if (bytes > 150 * 1024) { fail(`${page}: first-party JS ${(bytes / 1024).toFixed(0)} KB > 150 KB`); problems++; }
}
const cssBytes = walk(path.join(OUT, 'assets/css')).reduce((a, f) => a + fs.statSync(path.join(OUT, 'assets/css', f)).size, 0);
// NFR-PERF-03: 44 KB since 2026-12-23 (owner: «نرفع الحد لـ٤٤ كيلو», for the visual redesign VIS-*); 45 KB since
// 2026-12-26 (owner, 20:07 Cairo: «١. ماشي», for the controls of «المصحف» beside the pages, MSH-22)
if (cssBytes > 45 * 1024) { fail(`CSS ${(cssBytes / 1024).toFixed(1)} KB > 45 KB`); problems++; }
ok(`budgets: CSS ${cssBytes} B of ${45 * 1024}; JS per page checked`);

// ---------- reminders ----------
// every poem of data/poems.json (MAT-08)
for (const { id } of readJson(path.join(SITE, 'data/poems.json')).poems) {
  const ab = readJson(path.join(SITE, `data/${id}/abyat.json`));
  const pending = Object.entries(ab.review || {}).filter(([, v]) => v !== 'verified').map(([k]) => k);
  if (pending.length) warn(`${id}: abyat under review (shown «قيد المراجعة», DATA-17/LIC-11): ${pending.length === Object.keys(ab.abyat).length ? 'every bayt' : pending.join(', ')}`);
}
if (!cfg.analytics?.cloudflareToken) warn('config.json analytics.cloudflareToken is empty: analytics stays off (DEP-07, token pending)');

// ---------- the budget table (NFR-PERF-08) ----------
// Printing only: what a plan or a pull request quotes. The checks are where they were; the precache's floor is held by
// tests/unit/hafs-font.test.mjs (TST-156).
{
  const row = (name, used, limit) => console.log('  ' + name.padEnd(36) + [used, limit, limit - used].map(n => String(n).padStart(9)).join(''));
  console.log('\n  ' + 'budgets (bytes)'.padEnd(36) + ['used', 'limit', 'free'].map(h => h.padStart(9)).join(''));
  row('CSS (assets/css)', cssBytes, 45 * 1024);
  walk(path.join(OUT, 'assets/js/pages'))
    .map(page => [page, [...importsOf(path.join(OUT, 'assets/js/pages', page))].reduce((a, f) => a + fs.statSync(f).size, 0)])
    .sort((a, b) => b[1] - a[1]).forEach(([page, bytes]) => row('JS ' + page, bytes, 150 * 1024));
  row('precache, this build', total, 2 * MB);
  row('precache, full build (computed)', guard(entries).full, 2 * MB);
  console.log('');
}
if (problems) process.exit(1);
ok(`built ${path.relative(ROOT, OUT)}/ — version ${version}, hash ${BUILD_HASH}`);
