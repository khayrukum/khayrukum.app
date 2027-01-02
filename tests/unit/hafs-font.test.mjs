// TST-140 (LIC-36, DEP-12, OFF-35): the King Fahd Complex's Hafs font as shipped — the pinned file, what it says of
// itself, its licence beside it — and what a build of each Quran face holds. Builds into temporary folders only.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { woff2Tables, nameStrings } from '../lib/woff2.mjs';
import { guard, LIMIT } from '../../tools/lib/precache.mjs';
import { fontsCss, HAFS } from '../../tools/fonts.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const FONTS = path.join(ROOT, 'site/assets/fonts');
const FILE = 'assets/fonts/kfgqpc-hafs-22.woff2', AQ = 'assets/fonts/amiri-quran-400.woff2', LICENCE = 'assets/fonts/LICENSES/KFGQPC-Hafs.txt';
const SHA = '01dd316fa9d838128c021833cb964d6d2d3a4f712fcac8dc88b0055116623d8e';
const font = fs.readFileSync(path.join(ROOT, 'site', FILE));
const CFG = JSON.parse(fs.readFileSync(path.join(ROOT, 'site/config.json'), 'utf8'));
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'khayr-hafs-')); after(() => fs.rmSync(TMP, { recursive: true, force: true }));
const made = new Map();
function build(...args) {
  const key = args.join(' ');
  if (!made.has(key)) {
    const out = path.join(TMP, String(made.size)), r = spawnSync(process.execPath, [path.join(ROOT, 'tools/build.mjs'), '--out', out, '--audio', 'off', ...args], { cwd: ROOT, encoding: 'utf8' });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    const list = JSON.parse(fs.readFileSync(path.join(out, 'sw.js'), 'utf8').match(/const PRECACHE = (\[.*?\]); \/\//s)[1]);
    made.set(key, { out, log: r.stdout, list, urls: list.map(e => e.url), css: fs.readFileSync(path.join(out, 'assets/css/fonts.css'), 'utf8'), cfg: JSON.parse(fs.readFileSync(path.join(out, 'config.json'), 'utf8')) });
  }
  return made.get(key);
}
const has = (b, f) => fs.existsSync(path.join(b.out, f));

test('LIC-36: the shipped font is the pinned file, «Version 2.2» of the Complex, without the signature table', () => {
  assert.equal(font.length, 107084);
  assert.equal(crypto.createHash('sha256').update(font).digest('hex'), SHA, 'never subset, converted again or edited');
  assert.deepEqual(nameStrings(font, 1), ['KFGQPC HAFS Uthmanic Script']);
  assert.deepEqual(nameStrings(font, 5), ['Version 2.2']);
  assert.deepEqual(nameStrings(font, 8), ['King Fahd Glorious Quran Printing Complex']);
  assert.ok(!woff2Tables(font).DSIG);
});

test('LIC-36, LIC-30: the licence file is name record 13 of the font, byte for byte', () => {
  const [text] = nameStrings(font, 13);
  assert.match(text, /cannot be Sold, Modified, Altered/);
  assert.ok(fs.readFileSync(path.join(ROOT, 'site', LICENCE)).equals(Buffer.from(text, 'utf8')));
  assert.ok(fs.readFileSync(path.join(FONTS, 'LICENSES/README.md'), 'utf8').includes(SHA));
});

test('DEP-12: the face is declared under our short name only for «hafs»', () => {
  assert.equal(HAFS[0], 'KFGQPC Hafs');
  assert.match(fontsCss(FONTS, 'hafs').css, /font-family: "KFGQPC Hafs";[^\n]*kfgqpc-hafs-22\.woff2/);
  for (const c of [fontsCss(FONTS, 'amiri').css, fontsCss(FONTS).css]) { assert.doesNotMatch(c, /KFGQPC|kfgqpc/); assert.match(c, /"Amiri Quran"/); }
  assert.doesNotMatch(fontsCss(FONTS, 'hafs').css, /OFL/);
  assert.equal(fs.readFileSync(path.join(ROOT, 'site/assets/css/fonts.css'), 'utf8'), fontsCss(FONTS, CFG.quranFont.trial).css, 'run node tools/fonts.mjs');
});

// TST-156 (NFR-PERF-08): what the full precache of a «hafs» build keeps free. The limit is the owner's 2,048 KB; the floor
// is our own margin. It is lowered only by a decision written here with its date and reason.
// 50 KB from 2026-12-27. Lowered four times in two days, as each piece of work ate into it:
//   40  2026-12-27  tap-to-close and the matn's sideways pages (MSH-24, MTN-12, MTN-13) took 5.7 KB, 46.5 were left
//   35  2026-12-27  the makharij drawn in the Jazariyya's sharh (MTN-14)
//   32  2026-12-28  the pages drawing in the Hafs face left 35.1 KB
//   30  2026-12-28  REC-28 (unheard words are never blamed on the reader) took 3.3 KB, 190 B under 32
// Back to 50 on 2026-12-29 (the clean-up, docs/plans/2026-12-29-cleanup.md): the JS packed on tokens gave about 35 KB,
// what only the tools read left out of the build 3.7 KB, the dead code 0.4 KB; 69.1 KB were free that day.
const FLOOR = 50 * 1024;

test('DEP-12, OFF-35, TST-156: a «hafs» build precaches the Hafs file and ships «Amiri Quran» outside the precache; under 2,048 KB with 50 KB free', () => {
  const b = build('--quran-font', 'hafs');
  assert.ok(b.urls.includes(FILE)); assert.ok(!b.urls.includes(AQ)); assert.ok(has(b, AQ), 'shipped, for a failed Hafs file');
  assert.ok(fs.readFileSync(path.join(b.out, FILE)).equals(font), 'copied byte for byte');
  assert.ok(has(b, LICENCE)); assert.match(b.css, /KFGQPC Hafs/); assert.equal(b.cfg.quranFont, 'hafs');
  const g = guard(b.list); assert.ok(g.ok); assert.ok(g.free >= FLOOR, `${(g.free / 1024).toFixed(1)} KB free of ${LIMIT / 1024}`);
});

test('TST-156: the build ends with one budget table — the stylesheet, every page\'s JS, the precache — used, limit and free in bytes', () => {
  const b = build('--quran-font', 'hafs');
  const table = /\n {2}budgets \(bytes\) +used +limit +free\n([\s\S]*?)\n\n/.exec(b.log); assert.ok(table, b.log);
  const rows = new Map(table[1].split('\n').map(l => { const m = /^ {2}(.+?) {2,}(\d+) +(\d+) +(-?\d+)$/.exec(l); assert.ok(m, l); return [m[1], { used: +m[2], limit: +m[3], free: +m[4] }]; }));
  for (const [name, r] of rows) assert.equal(r.used + r.free, r.limit, name);
  const size = f => fs.statSync(path.join(b.out, f)).size;
  const css = rows.get('CSS (assets/css)'); assert.equal(css.limit, 45 * 1024); assert.equal(css.used, fs.readdirSync(path.join(b.out, 'assets/css')).reduce((a, f) => a + size('assets/css/' + f), 0));
  const pages = fs.readdirSync(path.join(ROOT, 'site/assets/js/pages')).filter(f => f.endsWith('.js'));
  assert.deepEqual([...rows.keys()].filter(k => k.startsWith('JS ')).sort(), pages.map(p => 'JS ' + p).sort(), 'one row for each page');
  for (const p of pages) { const r = rows.get('JS ' + p); assert.equal(r.limit, 150 * 1024, p); assert.ok(r.used >= size('assets/js/pages/' + p) && r.free >= 0, p); }
  assert.equal(rows.get('precache, this build').used, b.list.reduce((a, e) => a + e.bytes, 0));
  assert.equal(rows.get('precache, full build (computed)').free, guard(b.list).free); assert.equal(rows.get('precache, full build (computed)').limit, LIMIT);
});

test('DEP-12: an «amiri» build has no Hafs file, face or licence text, and precaches «Amiri Quran» — the way back', () => {
  const b = build('--quran-font', 'amiri');
  assert.ok(!has(b, FILE)); assert.ok(!has(b, LICENCE)); assert.doesNotMatch(b.css, /KFGQPC|kfgqpc/);
  assert.ok(b.urls.includes(AQ)); assert.ok(!b.urls.some(u => /kfgqpc/i.test(u))); assert.equal(b.cfg.quranFont, 'amiri');
  assert.ok(guard(b.list).ok);
});

test('DEP-12: a build takes `trial`, a --strict (release) build `release`', () => {
  for (const [args, want] of [[[], CFG.quranFont.trial], [['--strict'], CFG.quranFont.release]]) {
    const b = build(...args);
    assert.equal(b.cfg.quranFont, want, args.join(' '));
    assert.equal(has(b, FILE), want === 'hafs'); assert.equal(/KFGQPC Hafs/.test(b.css), want === 'hafs'); assert.equal(b.urls.includes(AQ), want === 'amiri');
  }
});
