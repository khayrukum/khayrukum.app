#!/usr/bin/env node
// Writer of the exams of al-Baqarah after verse 141 (baqarah-5 … baqarah-10) from data/source/outlines/baqarah.json:
// «قبل أن تبدأ» (our outlines of each rub', not reviewed; the page starts from meta.json) and the exam's frame. The
// questions are left as they are: tools/import-mutashabihat.mjs writes them (run this first). It also says what each
// exam's entry in site/data/exams/index.json must be, and fails when one differs.
//
//   node tools/write-outlines.mjs [--check]
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, SITE, readJson, ok, fail } from './lib/util.mjs';

const check = process.argv.includes('--check');
const src = readJson(path.join(ROOT, 'data/source/outlines/baqarah.json'));
const meta = readJson(path.join(SITE, 'data/quran/meta.json'));
const sura = readJson(path.join(SITE, 'data/quran/002.json'));
const index = readJson(path.join(SITE, 'data/exams/index.json'));
const ar = x => String(x).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
const ORD = { 9: 'التاسع', 10: 'العاشر', 11: 'الحادي عشر', 12: 'الثاني عشر', 13: 'الثالث عشر', 14: 'الرابع عشر', 15: 'الخامس عشر', 16: 'السادس عشر', 17: 'السابع عشر', 18: 'الثامن عشر', 19: 'التاسع عشر', 20: 'العشرون' };
const MARK = /^[ۖ-ۭ]+$/;
// the mushaf's dagger alif as it is written in ordinary spelling (السموت → السماوات), for the check of typed quotes
const spoken = w => w.replace(/ىٰ/g, 'ى').replace(/ٰ/g, 'ا');
const plain = w => w.replace(/[ً-ٰٟۖ-ۭـ]/g, '').replace(/[ٱأإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/[ءؤئ]/g, '');
const S = src.sura, LAST = meta.suras[S - 1].ayas;
// a rub' inside the sura: from its first verse to the verse before the next rub' (or the sura's last verse)
const rubOf = n => { const a = meta.rubs[n - 1], b = meta.rubs[n]; if (a.sura !== S) throw new Error(`rub' ${n} does not start in sura ${S}`); return [a.aya, b && b.sura === S ? b.aya - 1 : LAST]; };
const pageOf = a => { let p = 0; meta.pages.forEach(([s, v], i) => { if (s < S || (s === S && v <= a)) p = i + 1; }); return p; };
export const fmt = d => JSON.stringify(d, null, 1) + '\n';
let bad = 0, n = 0; const out = [];
for (const [e, r1, r2] of src.exams) {
  const id = `baqarah-${e}`, [a] = rubOf(r1), [, z] = rubOf(r2), file = path.join(SITE, 'data/exams', id + '.json');
  const summary = [r1, r2].map(r => {
    const [title, items] = src.rubs[r], [ra, rz] = rubOf(r);
    // the items of a rub' cover it exactly, in order
    if (!ORD[r]) { fail(`${id}: rub' ${r} has no ordinal name in ORD`); bad++; }
    for (const [f, t, text] of items) {
      const said = text.split(/[\s،؛:]+/).filter(Boolean).map(plain), vw = sura.ayat.slice(f - 1, t).join(' ').split(' ').filter(w => !MARK.test(w)), verses = ' ' + vw.map(plain).join(' ') + '  ' + vw.map(w => plain(spoken(w))).join(' ') + ' ';
      for (let i = 0; i + 4 <= said.length; i++) if (verses.includes(' ' + said.slice(i, i + 4).join(' ') + ' ')) { fail(`${id}: ${f}–${t}: «${text}» quotes the verses by hand (rule 4)`); bad++; break; }
    }
    let at = ra; for (const [f, t] of items) { if (f !== at || t < f) { fail(`${id}: rub' ${r}: the item ${f}–${t} should start at ${at}`); bad++; } at = t + 1; }
    if (at !== rz + 1) { fail(`${id}: rub' ${r} ends at ${rz}, its items end at ${at - 1}`); bad++; }
    return { kind: 'outline', title: `الربع ${ORD[r]} (${ar(ra)}–${ar(rz)}): ${title}`, items: items.map(([f, t, text, srcs]) => {
      if (srcs && !(Array.isArray(srcs) && srcs.every(x => Array.isArray(x) && x.length === 2 && /^https:\/\/shamela\.ws\/book\/\d+\/\d+$/.test(x[1])))) { fail(`${id}: ${f}–${t}: src must be [[title, shamela page link]]`); bad++; }
      return { range: f === t ? `${S}:${f}` : `${S}:${f}-${t}`, text, ...(srcs ? { src: srcs } : {}) };
    }) };
  });
  const starts = meta.pages.map(([s, v], i) => ({ s, v, page: i + 1 })).filter(p => p.s === S && p.v >= a && p.v <= z)
    .map(p => ({ page: p.page, ref: `${S}:${p.v}:1-${Math.min(4, sura.ayat[p.v - 1].split(' ').filter(w => !MARK.test(w)).length)}` }));
  summary.push({ kind: 'pageStarts', items: starts });
  const old = fs.existsSync(file) ? readJson(file) : null;
  const want = { schema: 'exam', version: '1.0.0', by: 'ours', review: 'unreviewed', id, summary,
    rounds: ['summary', 'lookalikes', 'random-number', 'which-number', 'first-letters', 'progressive-hide', 'order-verses', 'page-map'],
    roundText: {}, plainQuotes: [], questions: old?.questions || [], retired: old?.retired || [] };
  if (check) { if (!old || fmt(old) !== fmt(want)) { fail(`${id}.json is not what tools/write-outlines.mjs writes`); bad++; } }
  else out.push([file, fmt(want)]);
  // the index entry this exam must have
  const pa = pageOf(a), pz = pageOf(z), range = `${ar(a)}–${ar(z)}`;
  const entry = { id, kind: 'quran', status: 'published', title: `اختبار ${ar(e)} – الربعان ${ar(r1)}–${ar(r2)}`, short: `الربعان ${ar(r1)}–${ar(r2)}`, sub: `البقرة ${range}`,
    card: `البقرة ${range} – ص ${ar(pa)}–${ar(pz)}`, intro: `الربعان ${ORD[r1]} و${ORD[r2]} – سورة البقرة، الآيات ${range} – من ص ${ar(pa)} إلى ص ${ar(pz)}`,
    sura: S, range: [a, z], rubs: [r1, r2], pages: [pa, pz], file: id + '.json', unit: 'آية' };
  const cur = index.exams.find(x => x.id === id);
  if (JSON.stringify(cur) !== JSON.stringify(entry)) { fail(`index.json: the entry of ${id} should be\n    ${JSON.stringify(entry)}`); bad++; }
  n++;
}
for (const r of Object.keys(src.rubs)) if (!src.exams.some(([, a, b]) => +r === a || +r === b)) { fail(`rub' ${r} is in no exam`); bad++; }
if (bad) process.exit(1);
for (const [file, text] of out) fs.writeFileSync(file, text); // nothing is written from a source that fails
ok(`outlines: ${n} exams ${check ? 'match the source' : 'written'} (${Object.keys(src.rubs).length} rub's, ours and not reviewed)`);
