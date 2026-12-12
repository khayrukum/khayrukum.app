// EX-40: exams split by rub'. Data-level checks: rub' boundaries, question partition, summary outline blocks.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { suraRubs, answerNumbers, normalizeExam } from '../../site/assets/js/core/content.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');
const json = p => JSON.parse(readFileSync(join(ROOT, p), 'utf8'));
const index = json('site/data/exams/index.json');
const meta = json('site/data/quran/meta.json');
const rt = json('site/data/round-types.json');
const exams = index.exams.filter(e => e.status === 'published' && e.kind === 'quran' && Array.isArray(e.rubs) && e.rubs.length);

const load = entry => normalizeExam(json('site/data/exams/' + entry.file), rt, entry);
const rubsOf = e => { const all = suraRubs(meta, e.sura); return e.rubs.map(n => all.find(r => r.n === n)); };
const verseRange = s => { const m = /^(\d+):(\d+)(?:-(\d+))?$/.exec(s); assert.ok(m, 'range shape ' + s); return { sura: +m[1], from: +m[2], to: +(m[3] || m[2]) }; };

test('there is at least one published Quran exam with rubs', () => { assert.ok(exams.length >= 1); });

test('sanity: baqarah-1 has rub 1 = 1-25 and rub 2 = 26-43', () => {
  const e = index.exams.find(x => x.id === 'baqarah-1');
  assert.deepEqual(e.rubs, [1, 2]); assert.deepEqual(e.range, [1, 43]);
  const r = suraRubs(meta, 2);
  assert.deepEqual(r.filter(x => x.n <= 2).map(x => [x.from, x.to]), [[1, 25], [26, 43]]);
});

for (const e of exams) {
  test(`${e.id}: rubs exist in meta and cover the range exactly`, () => {
    const rs = rubsOf(e);
    rs.forEach((r, i) => assert.ok(r, `rub ${e.rubs[i]} missing in suraRubs`));
    const sorted = [...rs].sort((a, b) => a.from - b.from);
    assert.equal(sorted[0].from, e.range[0], 'starts at range start');
    assert.equal(sorted.at(-1).to, e.range[1], 'ends at range end');
    for (let i = 1; i < sorted.length; i++) assert.equal(sorted[i].from, sorted[i - 1].to + 1, 'no gap or overlap');
  });

  test(`${e.id}: every question falls in exactly one rub', each rub' has a "next" question`, () => {
    const ex = load(e), rs = rubsOf(e);
    const buckets = rs.map(() => []);
    for (const q of ex.questions) {
      // the page's rule (EX-40): the first verse of the answer inside the exam; an answer wholly outside goes to the nearest rub'
      const v = answerNumbers(q), a = v.find(x => x >= e.range[0] && x <= e.range[1]) ?? (v[0] < e.range[0] ? e.range[0] : e.range[1]);
      const hit = rs.map((r, i) => (a >= r.from && a <= r.to ? i : -1)).filter(i => i >= 0);
      assert.equal(hit.length, 1, `${q.id}: first answer verse ${a} lies in ${hit.length} rub's`);
      buckets[hit[0]].push(q);
    }
    assert.equal(buckets.reduce((s, b) => s + b.length, 0), ex.questions.length, 'no question lost');
    // (the exams after verse 141 hold look-alikes only: their «أكمل بعد الآية» is the generated one of «اختبار أي مدى»)
    if (ex.rounds.includes('next')) buckets.forEach((b, i) => assert.ok(b.some(q => q.type === 'next'), `rub ${e.rubs[i]} has no next question`));
  });

  test(`${e.id}: summary has one outline block per rub', in order, with ranges inside the rub'`, () => {
    const ex = load(e), rs = rubsOf(e);
    const outlines = ex.summary.filter(b => b.kind === 'outline');
    assert.ok(outlines.length >= rs.length, `${outlines.length} outline blocks for ${rs.length} rubs`);
    rs.forEach((r, i) => {
      assert.ok(outlines[i].items.length > 0);
      for (const it of outlines[i].items) {
        const v = verseRange(it.range);
        assert.equal(v.sura, e.sura);
        assert.ok(v.from >= r.from && v.to <= r.to, `outline ${i} item ${it.range} outside rub ${r.n} (${r.from}-${r.to})`);
      }
    });
  });
}
