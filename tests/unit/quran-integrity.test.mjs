// Independent Quran/Tuhfa text-integrity check (written by the test agent; LIC-01/02, LIC-10, DATA-01, EX-16).
// It deliberately does NOT use tools/port/align.mjs, tools/validate-data.mjs or tools/lib/*.
// It has its own Tanzil parser and its own reference resolver, and compares their output with
// (1) the shipped corpus files and (2) what the application's own resolver (site/assets/js/core/refs.js) returns.
// No Quran text is typed in this file: everything is read from the Tanzil download.
//
// TANZIL_FILE=/path/to/quran-uthmani.txt overrides the source (default: data/source/quran-uthmani.txt).
import test from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { ROOT, read, loadTanzil, resolve, sourceOf, poemAbyat, allDataRefs } from '../lib/tanzil.mjs';


const tz = loadTanzil();
const abyat = read('site/data/tuhfa/abyat.json').abyat;

test('Tanzil source parses to 6236 verses', () => { assert.equal(tz.count, 6236); assert.ok(tz.basmala); });

test('shipped site/data/quran/002.json is byte-equal to Tanzil, verse by verse (LIC-01/02, DATA-14)', () => {
  const q = read('site/data/quran/002.json');
  assert.equal(q.ayat.length, 286);
  const bad = [];
  q.ayat.forEach((v, i) => { if (v !== tz.verses.get('2:' + (i + 1))) bad.push(i + 1); });
  assert.deepEqual(bad, []);
  assert.equal(q.basmala, tz.basmala);
  assert.ok(q.notice && q.notice.includes('Tanzil') && q.notice.includes('tanzil.net'), 'Tanzil notice present');
  assert.equal(q.ayat.join('\n').normalize('NFC') === q.ayat.join('\n'), false, 'sanity: text is not NFC-normalized (byte-exact copy)');
});

test('Tuhfa abyat are byte-equal to data/source/tuhfa-tashkeel.json (LIC-10)', () => {
  const src = read('data/source/tuhfa-tashkeel.json');
  const flat = JSON.stringify(src);
  let n = 0;
  for (const [k, hs] of Object.entries(abyat)) { for (const h of hs) { assert.ok(flat.includes(JSON.stringify(h).slice(1, -1)), `bayt ${k} hemistich not found verbatim in the source file`); n++; } }
  assert.equal(n, 122);
});

test('every reference in site/data resolves; the app resolver returns an exact substring of the claimed Tanzil verse', async () => {
  const { resolveRef } = await import(join(ROOT, 'site/assets/js/core/refs.js'));
  // every sura the site carries (the Tuhfa's explanation quotes several, STG-35)
  const qs = new Map(); const sura = s => { if (!qs.has(s)) { try { qs.set(s, read(`site/data/quran/${String(s).padStart(3, '0')}.json`)); } catch { qs.set(s, null); } } return qs.get(s); };
  const corpus = { verse: (s, a) => sura(s)?.ayat[a - 1] ?? tz.verses.get(s + ':' + a), bayt: (b, p) => (p && p !== 'tuhfa' ? poemAbyat(p) : abyat)?.[b] };
  const refs = allDataRefs();
  const problems = []; let nq = 0, nt = 0;
  for (const r of refs) {
    let mine, app;
    try { mine = resolve(r.ref, tz, abyat); } catch (e) { problems.push(`${r.file} ${r.path} ${r.ref}: ${e.message}`); continue; }
    try { app = resolveRef(r.ref, corpus).parts; } catch (e) { problems.push(`${r.file} ${r.path} ${r.ref}: app resolver threw ${e.message}`); continue; }
    /^[tm]:/.test(r.ref) ? nt++ : nq++;
    if (app.length !== mine.length) { problems.push(`${r.ref}: part count ${app.length} vs ${mine.length}`); continue; }
    app.forEach((p, i) => {
      const src = sourceOf(mine[i].key, tz, abyat);
      if (!src.includes(p.text)) problems.push(`${r.file} ${r.path} ${r.ref}: app text is not a substring of ${mine[i].key}`);
      // EX-43: words picked out of a hemistich are shown without the comma, colon or semicolon an edition put on the last of them
      const want = /^(t|m:[a-z0-9-]+):\d+:[12]:[0-9-]+$/.test(r.ref) ? mine[i].text.replace(/[\u060C\u061B:]+$/, '') : mine[i].text;
      if (p.text !== want) problems.push(`${r.file} ${r.path} ${r.ref}: app text differs from the independent resolver`);
      if (p.text !== p.text.trim() || p.text === '') problems.push(`${r.ref}: empty or padded`);
    });
  }
  console.log(`# refs checked: ${refs.length} (Quran ${nq}, Tuhfa ${nt}); problems: ${problems.length}`);
  assert.deepEqual(problems, []);
  assert.ok(nq > 300 && nt > 150);
});

test('STG-35: every example of the Tuhfa explanation carries exactly the Tanzil words of its reference', () => {
  const sh = read('site/data/tuhfa/sharh.json'); let n = 0; const bad = [];
  for (const [b, x] of Object.entries(sh.abyat)) for (const e of x.ex || []) { n++; const t = resolve(e.ref, tz, abyat).map(p => p.text).join(' '); if (e.w !== t) bad.push(`${b} ${e.ref}: «${e.w}» ≠ «${t}»`); }
  assert.deepEqual(bad, []); assert.ok(n >= 60);
});
