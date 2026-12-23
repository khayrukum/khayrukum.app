#!/usr/bin/env node
// Writer of the outlines of «قبل أن تبدأ» (DATA-64, CNT-03, CNT-04, EX-41) from data/source/outlines/NNN.json, one
// file per sura: checks each source (tools/lib/outlines.mjs: the sections tile the sura cut at its rub' starts, the
// items tile their section, no Quran text typed, lengths, source links, the aim's shape) and writes
// site/data/outlines/NNN.json and index.json (the suras that have a file). For al-Baqarah it also writes the exams
// after verse 141 (baqarah-5 … baqarah-10: the outlines and the page starts from meta.json; the questions are left as
// tools/import-mutashabihat.mjs writes them — run this first), says what each one's entry in
// site/data/exams/index.json must be, and checks that the outline blocks of baqarah-1 … baqarah-4 equal the source.
// Nothing is written when any check fails.
//
//   node tools/write-outlines.mjs [--check]
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, SITE, readJson, ok, fail, warn } from './lib/util.mjs';
import { checkSura, checkAims } from './lib/outlines.mjs';

const check = process.argv.includes('--check');
const SRC = path.join(ROOT, 'data/source/outlines'), OUTD = path.join(SITE, 'data/outlines');
const meta = readJson(path.join(SITE, 'data/quran/meta.json'));
const pad = s => String(s).padStart(3, '0');
const ar = x => String(x).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
const ORD = { 1: 'الأول', 2: 'الثاني', 3: 'الثالث', 4: 'الرابع', 5: 'الخامس', 6: 'السادس', 7: 'السابع', 8: 'الثامن', 9: 'التاسع', 10: 'العاشر', 11: 'الحادي عشر', 12: 'الثاني عشر', 13: 'الثالث عشر', 14: 'الرابع عشر', 15: 'الخامس عشر', 16: 'السادس عشر', 17: 'السابع عشر', 18: 'الثامن عشر', 19: 'التاسع عشر', 20: 'العشرون' };
const MARK = /^[\u06D6-\u06ED]+$/;
export const fmt = d => JSON.stringify(d, null, 1) + '\n';
let bad = 0; const out = [], E = m => { fail(m); bad++; };
const put = (file, text) => { if (check) { if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== text) E(`${path.relative(ROOT, file)} is not what tools/write-outlines.mjs writes`); } else out.push([file, text]); };

// CNT-04: aims-biqai.json is the aims source (al-Biqa'i, «مصاعد النظر», all 114 suras); a sura's file gets its aim by number
const AIMS = 'aims-biqai.json';
const files = fs.readdirSync(SRC).filter(f => /^\d{3}\.json$/.test(f)).sort();
for (const f of fs.readdirSync(SRC)) if (!files.includes(f) && f !== AIMS) E(`data/source/outlines/${f}: a source is named NNN.json (the sura's number), or is ${AIMS}`);
const A = fs.existsSync(path.join(SRC, AIMS)) ? checkAims(readJson(path.join(SRC, AIMS))) : { errors: [], aims: {}, quotes: [] };
A.errors.forEach(E);
if (Object.keys(A.aims).length) ok(`aims-biqai: ${Object.keys(A.aims).length} aims; the author's Quran quotations, listed: ${[...new Map(A.quotes.map(([s, , at]) => [s, `${s} (${at.join(', ')})`])).values()].join(', ') || 'none'}`);
const suras = [], shipped = {};
let nSec = 0, nItems = 0, nAims = 0;
for (const f of files) {
  const src = readJson(path.join(SRC, f));
  if (pad(src.sura) + '.json' !== f) { E(`data/source/outlines/${f}: its sura is ${src.sura}`); continue; }
  const { errors, warnings, out: o } = checkSura(src, { meta, ayat: readJson(path.join(SITE, `data/quran/${f}`)).ayat, aim: A.aims[src.sura] });
  errors.forEach(E); warnings.forEach(m => warn(m));
  if (!o) continue;
  suras.push(src.sura); shipped[src.sura] = { src, o };
  nSec += o.sections.length; nItems += o.sections.reduce((a, s) => a + s.items.length, 0); nAims += o.aim ? 1 : 0;
  put(path.join(OUTD, f), fmt(o));
}
// a shipped file whose source is gone
if (fs.existsSync(OUTD)) for (const f of fs.readdirSync(OUTD)) if (f !== 'index.json' && !files.includes(f)) E(`site/data/outlines/${f} has no source`);
put(path.join(OUTD, 'index.json'), fmt({ schema: 'outline-index', version: '1.0.0', suras }));

// ---------- the exams of al-Baqarah (EX-40, EX-41) ----------
const B = shipped[2];
if (B) {
  const S = 2, sura = readJson(path.join(SITE, 'data/quran/002.json')), index = readJson(path.join(SITE, 'data/exams/index.json'));
  const secOf = r => B.o.sections.find(s => s.rub === r) || (E(`002: no section of rub' ${r}`), null);
  const pageOf = a => { let p = 0; meta.pages.forEach(([s, v], i) => { if (s < S || (s === S && v <= a)) p = i + 1; }); return p; };
  // the exam's block of a rub', as the exams have always titled it
  const block = r => { const s = secOf(r); return s && { kind: 'outline', title: `الربع ${ORD[r]} (${ar(s.from)}–${ar(s.to)})${s.title ? ': ' + s.title : ''}`, items: s.items }; };
  const mark = (e, rs) => (rs.every(r => secOf(r)?.review === 'reviewed') ? null : 'unreviewed');
  // baqarah-1 … baqarah-4 are written by hand: their outlines must be the source's (one source of truth)
  for (const [e, ...rs] of B.src.handExams || []) {
    const id = `baqarah-${e}`, ex = readJson(path.join(SITE, 'data/exams', id + '.json'));
    if (JSON.stringify(ex.summary.filter(b => b.kind === 'outline')) !== JSON.stringify(rs.map(block))) E(`${id}.json: its outlines differ from data/source/outlines/002.json`);
    if (mark(e, rs) && (ex.by !== 'ours' || ex.review !== 'unreviewed')) E(`${id}.json: its outlines are ours and not reviewed: it must say "by": "ours", "review": "unreviewed" (CNT-01)`);
  }
  for (const [e, r1, r2] of B.src.exams || []) {
    const id = `baqarah-${e}`, a = secOf(r1)?.from, z = secOf(r2)?.to, file = path.join(SITE, 'data/exams', id + '.json');
    if (a == null || z == null) continue;
    const summary = [block(r1), block(r2)];
    const starts = meta.pages.map(([s, v], i) => ({ s, v, page: i + 1 })).filter(p => p.s === S && p.v >= a && p.v <= z)
      .map(p => ({ page: p.page, ref: `${S}:${p.v}:1-${Math.min(4, sura.ayat[p.v - 1].split(' ').filter(w => !MARK.test(w)).length)}` }));
    summary.push({ kind: 'pageStarts', items: starts });
    const old = fs.existsSync(file) ? readJson(file) : null;
    put(file, fmt({ schema: 'exam', version: '1.0.0', by: 'ours', review: 'unreviewed', id, summary,
      rounds: ['summary', 'lookalikes', 'random-number', 'which-number', 'first-letters', 'progressive-hide', 'order-verses', 'page-map'],
      roundText: {}, plainQuotes: [], questions: old?.questions || [], retired: old?.retired || [] }));
    // the index entry this exam must have
    const pa = pageOf(a), pz = pageOf(z), range = `${ar(a)}–${ar(z)}`;
    const entry = { id, kind: 'quran', status: 'published', title: `اختبار ${ar(e)} – الربعان ${ar(r1)}–${ar(r2)}`, short: `الربعان ${ar(r1)}–${ar(r2)}`, sub: `البقرة ${range}`,
      card: `البقرة ${range} – ص ${ar(pa)}–${ar(pz)}`, intro: `الربعان ${ORD[r1]} و${ORD[r2]} – سورة البقرة، الآيات ${range} – من ص ${ar(pa)} إلى ص ${ar(pz)}`,
      sura: S, range: [a, z], rubs: [r1, r2], pages: [pa, pz], file: id + '.json', unit: 'آية' };
    const cur = index.exams.find(x => x.id === id);
    if (JSON.stringify(cur) !== JSON.stringify(entry)) E(`index.json: the entry of ${id} should be\n    ${JSON.stringify(entry)}`);
  }
  for (const s of B.o.sections) if (![...(B.src.exams || []), ...(B.src.handExams || [])].some(([, a, b]) => s.rub === a || s.rub === b)) E(`002: rub' ${s.rub} is in no exam`);
}
if (bad) process.exit(1);
if (!check) { fs.mkdirSync(OUTD, { recursive: true }); for (const [file, text] of out) fs.writeFileSync(file, text); } // nothing is written from a source that fails
ok(`outlines: ${suras.length} suras, ${nSec} sections, ${nItems} items, ${nAims} aims ${check ? 'match the source' : 'written'} (ours, not reviewed); the exams of al-Baqarah agree`);
