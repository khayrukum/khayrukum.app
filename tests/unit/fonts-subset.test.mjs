// VIS-02 (owner 2026-12-23): both «Amiri» files are cut down to the letters the site shows (tools/fonts/subset-amiri.py).
// This reads the shipped WOFF2 files (their cmap, after Brotli) and checks that every letter the site can show in them
// is there: the UI strings, the pages, the Tuhfa, the hadith and the Tanzil text (Amiri is the Quran face's fallback).
// A new string in a new letter fails here: run the tool again.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const SITE = path.join(ROOT, 'site');

/** The code points of a WOFF2 font's cmap (formats 4 and 12). */
export function woff2Cmap(buf) {
  assert.equal(buf.toString('latin1', 0, 4), 'wOF2', 'a WOFF2 file');
  const numTables = buf.readUInt16BE(12), compLen = buf.readUInt32BE(20);
  let o = 48; const u128 = () => { let v = 0; for (let i = 0; i < 5; i++) { const b = buf[o++]; v = v * 128 + (b & 0x7f); if (!(b & 0x80)) return v; } throw new Error('bad UIntBase128'); };
  const tables = [];
  for (let i = 0; i < numTables; i++) {
    const flags = buf[o++], idx = flags & 0x3f, ver = flags >> 6;
    const tag = idx === 0x3f ? buf.toString('latin1', o, (o += 4)) : ['cmap', 'head', 'hhea', 'hmtx', 'maxp', 'name', 'OS/2', 'post', 'cvt ', 'fpgm', 'glyf', 'loca', 'prep'][idx] || '#' + idx;
    const orig = u128(); const transformed = tag === 'glyf' || tag === 'loca' ? ver === 0 : ver !== 0;
    tables.push({ tag, len: transformed ? u128() : orig });
  }
  const data = zlib.brotliDecompressSync(buf.subarray(o, o + compLen));
  let at = 0; const cmapT = tables.find(t => (t.off = (at += t.len) - t.len, t.tag === 'cmap'));
  const c = data.subarray(cmapT.off, cmapT.off + cmapT.len), out = new Set();
  const n = c.readUInt16BE(2);
  for (let i = 0; i < n; i++) {
    const pid = c.readUInt16BE(4 + i * 8), eid = c.readUInt16BE(6 + i * 8), so = c.readUInt32BE(8 + i * 8), fmt = c.readUInt16BE(so);
    if (pid !== 3 && pid !== 0) continue;
    if (fmt === 12) { const k = c.readUInt32BE(so + 12); for (let g = 0; g < k; g++) { const a = c.readUInt32BE(so + 16 + g * 12), b = c.readUInt32BE(so + 20 + g * 12); for (let x = a; x <= b; x++) out.add(x); } }
    else if (fmt === 4 && eid !== 0) {
      const seg = c.readUInt16BE(so + 6) / 2, ends = so + 14, starts = ends + seg * 2 + 2, deltas = starts + seg * 2, ranges = deltas + seg * 2;
      for (let s = 0; s < seg; s++) {
        const e = c.readUInt16BE(ends + s * 2), st = c.readUInt16BE(starts + s * 2), d = c.readUInt16BE(deltas + s * 2), r = c.readUInt16BE(ranges + s * 2);
        for (let x = st; x <= e && x !== 0xffff; x++) { const gid = r === 0 ? (x + d) & 0xffff : c.readUInt16BE(ranges + s * 2 + r + (x - st) * 2); if (gid) out.add(x); }
      }
    }
  }
  return out;
}

/** Every text the site shows: the strings and page code, the pages, the string values of the data the pages read. */
function siteText() {
  const parts = []; const strings = v => (typeof v === 'string' ? parts.push(v) : v && typeof v === 'object' && Object.values(v).forEach(strings));
  const walk = d => { for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const f = path.join(d, e.name), rel = path.relative(SITE, f).split(path.sep).join('/');
    if (/^(assets\/(asr|fonts)|audio|data\/(audio|mushaf))(\/|$)/.test(rel)) continue;
    if (e.isDirectory()) walk(f);
    else if (/\.(js|html|webmanifest)$/.test(e.name)) parts.push(fs.readFileSync(f, 'utf8'));
    else if (e.name.endsWith('.json')) strings(JSON.parse(fs.readFileSync(f, 'utf8')));
  } };
  walk(SITE); return parts.join('');
}
// the letters drawn in Amiri: the Arabic script and its punctuation («» ، ؛ ؟ ٪ ﴿﴾ digits, marks, ZWJ/ZWNJ, dashes, …)
const ARABIC = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF\u00AB\u00BB\u200C\u200D\u2013\u2014\u2026]/u;

const text = siteText();
const want = [...new Set([...text].filter(ch => ARABIC.test(ch)))];

for (const f of ['amiri-400.woff2', 'amiri-700.woff2']) {
  test(`VIS-02: ${f} has every letter the site shows, and is the subset (≤ 80 KB)`, () => {
    const buf = fs.readFileSync(path.join(SITE, 'assets/fonts', f));
    const have = woff2Cmap(buf);
    assert.ok(have.has(0x0627) && have.has(0x0644), 'alef and lam are read from the cmap');
    // a letter the subset dropped would fall back to another face, in the middle of a title or a bayt
    const missing = want.filter(ch => !have.has(ch.codePointAt(0)));
    assert.deepEqual(missing.map(ch => 'U+' + ch.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')), [], `run python3 tools/fonts/subset-amiri.py (${f})`);
    for (let c = 0x20; c < 0x7f; c++) assert.ok(have.has(c), `basic Latin U+${c.toString(16)} is kept`);
    assert.ok(buf.length <= 80 * 1024, `${f} is ${buf.length} bytes: the full file is back? (NFR-PERF-02, OFF-05)`);
  });
}
test('VIS-02: the letter set is taken from the real text (Tuhfa, hadith, Quran)', () => {
  assert.ok(want.length > 60, `${want.length} letters`);
  for (const ch of ['\u0651', '\u0670', '\u06DA', '\u00AB']) assert.ok(want.includes(ch), `U+${ch.codePointAt(0).toString(16)} is in the site's text`);
});
