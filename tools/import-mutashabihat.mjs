#!/usr/bin/env node
// Writer of the look-alike questions taken from the mutashabihat references (EX-33, CLAUDE.md rule 6) into the
// Baqarah exams, from data/source/mutashabihat/baqarah.json.
//
//   node tools/import-mutashabihat.mjs [--check]
//
// Each item names a phrase of al-Baqarah and the phrases it is compared with (sura|plain words); they are found in the
// Tanzil text (never typed) and become a «المتشابهات» question in the exam whose range holds the verse, with the tip
// (ours, summarising the book) and `books` (book, entry, printed page). `cite` adds `books` to questions written before.
// --check fails when an exam does not hold exactly what this writes (npm run validate).
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, SITE, readJson, ok, fail } from './lib/util.mjs';

const check = process.argv.includes('--check');
const src = readJson(path.join(ROOT, 'data/source/mutashabihat/baqarah.json'));
const meta = readJson(path.join(SITE, 'data/quran/meta.json'));
const MARK = /^[ۖ-ۭ]+$/u;
const plain = w => w.replace(/[ً-ٰٟۖ-ۭـ]/g, '').replace(/[ٱأإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/[ءؤئ]/g, '');
const TZ = new Map(); let basm = null;
for (const line of fs.readFileSync(path.join(ROOT, 'data/source/quran-uthmani.txt'), 'utf8').split('\n')) {
  if (!line || line.startsWith('#')) continue; const [s, a, ...r] = line.replace(/\r$/, '').split('|'); let t = r.join('|');
  if (s === '1' && a === '1') basm = t; if (a === '1' && s !== '1' && s !== '9' && basm && t.startsWith(basm + ' ')) t = t.slice(basm.length + 1);
  TZ.set(`${s}:${a}`, t.split(' ').filter(w => w && !MARK.test(w)));
}
let bad = 0;
/** sura|plain words, or sura:aya|plain words → { s, a, f, t, n } (unique in that sura / verse) */
function locate(spec, where) {
  const [at, phrase] = spec.split('|'); const [s, a] = at.split(':').map(Number); const want = phrase.split(' ').map(plain); const hits = [];
  for (const [k, ws] of TZ) {
    const [ks, ka] = k.split(':').map(Number); if (ks !== s || (a && ka !== a)) continue; const p = ws.map(plain);
    for (let i = 0; i + want.length <= p.length; i++) if (want.every((w, j) => p[i + j] === w)) hits.push({ s, a: ka, f: i + 1, t: i + want.length, n: p.length });
  }
  if (hits.length !== 1) { fail(`${where}: «${spec}» found ${hits.length} times`); bad++; return null; }
  return hits[0];
}
const ref = (h, pad = 0) => `${h.s}:${h.a}:${Math.max(1, h.f - pad)}-${Math.min(h.n, h.t + pad)}`;
// a quotation «…» of words in the verses compared, typed by hand, fails: it must be a token [[q:s:a|words]]
function typed(text, verses, where) {
  for (const m of text.matchAll(/«([^»\[]+)»/g)) {
    const w = m[1].replace(/…/g, ' ').split(/\s+/).filter(Boolean).map(plain).join(' ');
    if (w && verses.some(k => [x => x, x => x.replace(/ىٰ/g, 'ى').replace(/ٰ/g, 'ا')].some(f => (' ' + TZ.get(k).map(x => plain(f(x))).join(' ') + ' ').includes(' ' + w + ' ')))) { fail(`${where}: «${m[1]}» is Quran text typed by hand — use [[q:${verses[0]}|…]]`); bad++; }
  }
}
const tip = (text, where) => text.replace(/\[\[q:(\d+:\d+)\|([^\]]+)\]\]/g, (all, at, w) => { const h = locate(`${at}|${w}`, where); return h ? `[[q:${h.s}:${h.a}:${h.f}-${h.t}]]` : all; });
const srcOf = l => l.map(([book, n, page]) => ({ book, n, page }));
// exams 5 … 10 (2026-12-09) are written whole by tools: tools/write-outlines.mjs makes their frame, and every look-alike
// question in them is one of these (`own`), so those are rewritten as that tool formats it instead of being patched
const EXAMS = readJson(path.join(SITE, 'data/exams/index.json')).exams.filter(x => x.sura === 2 && /^baqarah-\d+$/.test(x.id)).map(x => { const e = +x.id.split('-')[1]; return [e, ...x.range, e >= 5 ? 'own' : undefined]; });
const want = new Map(EXAMS.map(([e]) => [`baqarah-${e}`, []]));
const seen = new Set();
src.items.forEach(it => {
  // the question's number is the item's own (b21 → 71): adding or moving an item never renumbers another's saved grade
  const num = 50 + Number(it.id.slice(1)); if (!/^b\d+$/.test(it.id) || seen.has(num)) { fail(`${it.id}: the id is not b<number>, or is used twice`); bad++; return; } seen.add(num);
  const h = locate(it.at, it.id); const vs = it.vs.map(v => locate(v, it.id)); if (!h || vs.some(v => !v)) return;
  const ex = EXAMS.find(([, a, b]) => h.s === 2 && h.a >= a && h.a <= b); if (!ex) { fail(`${it.id}: 2:${h.a} is in no exam`); bad++; return; }
  const names = [...new Set(vs.map(v => v.s))].map(s => meta.suras[s - 1].name);
  const where = vs.every(v => v.s === 2 && v.a === h.a) ? 'بموضعها الآخر في الآية نفسها' : vs.every(v => v.s === 2) ? `بموضعها في الآية ${vs.map(v => v.a).join(' و')}` : `بموضعها في سورة ${names.join(' و')}`;
  // the verses the tip itself names are checked for hand-typed words too
  const named = [...it.tip.matchAll(/\[\[q:(\d+:\d+)\|/g)].map(m => m[1]);
  want.get(`baqarah-${ex[0]}`).push({
    id: `baqarah-${ex[0]}/lookalikes/${String(num)}`, type: 'lookalikes',
    ask: (it.ask || `قارنها ${where}: ما الفرق؟`).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]),
    prompt: [{ ref: ref(h), dots: 'both' }],
    answer: [{ ref: ref(h, 2) }, ...vs.map(v => ({ ref: ref(v, 2), outOfRange: 'lookalike' }))],
    tip: (typed(it.tip, [...new Set([...[h, ...vs].map(v => `${v.s}:${v.a}`), ...named])], it.id), tip(it.tip, it.id)), books: srcOf(it.src)
  });
});
const cite = new Map(src.cite.map(c => [c.q, srcOf(c.src)]));
// put a question's object text in place of the one with the same id, or after the exam's last look-alike question
function place(s, q) {
  const text = JSON.stringify(q, null, 1).split('\n').map((l, i) => (i ? '    ' + l : l)).join('\n');
  const at = s.indexOf(`"id": "${q.id}"`);
  const open = at >= 0 ? s.lastIndexOf('{', at) : -1;
  if (open >= 0) { let d = 0, e = open; for (; e < s.length; e++) { if (s[e] === '{') d++; else if (s[e] === '}' && --d === 0) break; } return s.slice(0, open) + text + s.slice(e + 1); }
  const last = [...s.matchAll(/"id": "[^"]+\/lookalikes\/\d+"/g)].pop(); let d = 0, e = s.lastIndexOf('{', last.index);
  for (; e < s.length; e++) { if (s[e] === '{') d++; else if (s[e] === '}' && --d === 0) break; }
  return s.slice(0, e + 1) + ',\n    ' + text + s.slice(e + 1);
}
let n = 0;
for (const [e, , , own] of EXAMS) {
  const file = path.join(SITE, `data/exams/baqarah-${e}.json`); let s = fs.readFileSync(file, 'utf8'); const d = JSON.parse(s);
  const qs = want.get(`baqarah-${e}`);
  if (own) {
    n += qs.length; qs.unshift(...d.questions.filter(q => q.type !== 'lookalikes')); // questions of other kinds, written elsewhere, stay
    if (check) { if (JSON.stringify(d.questions) !== JSON.stringify(qs)) { fail(`baqarah-${e}: its questions are not what tools/import-mutashabihat.mjs writes`); bad++; } }
    else fs.writeFileSync(file, JSON.stringify({ ...d, questions: qs }, null, 1) + '\n');
    continue;
  }
  for (const q of d.questions) if (cite.has(q.id)) qs.push({ ...q, books: cite.get(q.id) });
  for (const q of qs) {
    n++; const cur = d.questions.find(x => x.id === q.id);
    if (check) { if (JSON.stringify(cur) !== JSON.stringify(q)) { fail(`${q.id}: not what tools/import-mutashabihat.mjs writes`); bad++; } }
    else s = place(s, q);
  }
  if (!check) { JSON.parse(s); fs.writeFileSync(file, s); }
}
// the verses of other suras the exams quote (EX-33): their Tanzil text, verbatim, in site/data/quran/extra.json — the
// exam pages load al-Baqarah only (DATA-26)
const tzText = new Map(); basm = null;
for (const line of fs.readFileSync(path.join(ROOT, 'data/source/quran-uthmani.txt'), 'utf8').split('\n')) {
  if (!line || line.startsWith('#')) continue; const [s, a, ...r] = line.replace(/\r$/, '').split('|'); let t = r.join('|');
  if (s === '1' && a === '1') basm = t; if (a === '1' && s !== '1' && s !== '9' && basm && t.startsWith(basm + ' ')) t = t.slice(basm.length + 1);
  tzText.set(`${s}:${a}`, t);
}
const need = new Set();
for (const [e] of EXAMS) for (const m of fs.readFileSync(path.join(SITE, `data/exams/baqarah-${e}.json`), 'utf8').matchAll(/(?:"ref": "|\[\[q:)(\d+):(\d+)/g)) if (m[1] !== '2') need.add(`${m[1]}:${m[2]}`);
// EX-43: and the verses the exam of a poem quotes (its Quran examples, tools/import-poem-exam.mjs) — any exam of the index that is not a Quran exam
for (const x of readJson(path.join(SITE, 'data/exams/index.json')).exams) if (x.kind !== 'quran' && x.file && fs.existsSync(path.join(SITE, 'data/exams', x.file))) for (const m of fs.readFileSync(path.join(SITE, 'data/exams', x.file), 'utf8').matchAll(/(?:"ref":\s*"|\[\[q:)(\d+):(\d+)/g)) if (m[1] !== '2') need.add(`${m[1]}:${m[2]}`);
const keys = [...need].sort((x, y) => { const [a, b] = x.split(':').map(Number), [c, d] = y.split(':').map(Number); return a - c || b - d; });
const extra = { schema: 'quran-extra', note: 'Verses of other suras quoted by the exams (EX-33), verbatim from data/source/quran-uthmani.txt; written by tools/import-mutashabihat.mjs', ayat: Object.fromEntries(keys.map(k => [k, tzText.get(k)])) };
const XF = path.join(SITE, 'data/quran/extra.json');
if (check) { if (!fs.existsSync(XF) || JSON.stringify(readJson(XF)) !== JSON.stringify(extra)) { fail('site/data/quran/extra.json is not what tools/import-mutashabihat.mjs writes'); bad++; } }
else fs.writeFileSync(XF, JSON.stringify(extra, null, 1) + '\n');
if (bad) process.exit(1);
ok(`mutashabihat: ${n} questions ${check ? 'match the source' : 'written'} (${src.items.length} from the books, ${src.cite.length} cited)`);
