// REC-18: several judges on the same clips, alone and two by two (a word is marked only when both mark it).
//   node tools/asr/agree.mjs name=rows.json name=rows.json …
// Rows of node-check.mjs / khatma-check.mjs are judged by the page's comparison — with `known`, as the page runs, by its
// second opinion too (KNOWN_TH); rows of tajweed-judge.py --out (clear mistakes only are used), tilawa-check.mjs and
// tajweed-check.py carry their own marks.
// Rows are matched by their clip (`wav`); a clip one of the judges could not read is left out of the lines it is in.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { compare } from '../../site/assets/js/core/recite-check.js';
import { KNOWN_TH } from '../../site/assets/js/core/recite.js';


/** The words a row marks as mistakes: a Set of their numbers, or null when the clip was not read. */
export function marked(r) {
  if (r.unheard) return null; // never followed (tilawa-check.mjs)
  if ('marks' in r) return r.marks && new Set(r.marks.flatMap((m, i) => (typeof m === 'string' ? m === 'wrong' || m === 'missing' : m.clear.length) ? [i] : []));
  const sc = r.known?.diac;
  return new Set(compare(r.expected, r.heard).words.flatMap((w, i) => (w.state === 'wrong' || w.state === 'missing') && !(sc?.[i]?.[1] >= KNOWN_TH) ? [i] : []));
}

/** judges: Map name → rows. → [{ name, case, n, clean, alarms, words, caught }], every judge, then every pair. */
export function agree(judges) {
  const names = [...judges.keys()], by = new Map(names.map(n => [n, new Map(judges.get(n).map(r => [r.wav, { r, m: marked(r) }]))]));
  const sets = [...names.map(n => [n]), ...names.flatMap((a, i) => names.slice(i + 1).map(b => [a, b]))], out = [];
  for (const set of sets) {
    const g = new Map();
    for (const [wav, { r }] of by.get(set[0])) {
      const ms = set.map(n => by.get(n).get(wav)?.m); if (ms.some(m => !m)) continue;
      const bad = [...ms[0]].filter(i => ms.every(m => m.has(i)));
      const x = g.get(r.case) || { name: set.join(' + '), case: r.case, n: 0, clean: 0, alarms: 0, words: 0, caught: 0 }; g.set(r.case, x);
      const al = bad.filter(i => i !== r.k).length;
      x.n++; x.clean += !al; x.alarms += al; x.words += r.expected.length - (r.k != null); x.caught += r.k != null && bad.includes(r.k);
    }
    out.push(...g.values());
  }
  return out;
}

export function table(rows) {
  const cases = [...new Set(rows.map(r => r.case))], pc = (a, b) => b ? Math.round(100 * a / b) + ' %' : '—';
  const cell = (r, c) => !r ? '—' : (c === 'del' || c === 'sub') ? pc(r.caught, r.n) : pc(r.clean, r.n);
  return [`| judge | clips | ${cases.map(c => c === 'del' ? 'cut word caught' : c === 'sub' ? 'replaced word caught' : `${c}: no false mark`).join(' | ')} | false marks per word, all clips |`, '|---|---|' + '---|'.repeat(cases.length + 1),
    ...[...new Set(rows.map(r => r.name))].map(n => { const g = rows.filter(r => r.name === n), s = k => g.reduce((a, r) => a + r[k], 0);
      return `| ${n} | ${s('n')} | ${cases.map(c => cell(g.find(r => r.case === c), c)).join(' | ')} | ${(100 * s('alarms') / s('words')).toFixed(1)} % |`; })].join('\n');
}

if (process.argv[1] && fileURLToPath(import.meta.url) === fs.realpathSync(process.argv[1]))
  console.log(table(agree(new Map(process.argv.slice(2).map(a => { const i = a.indexOf('='); return [a.slice(0, i), JSON.parse(fs.readFileSync(a.slice(i + 1), 'utf8'))]; })))));
