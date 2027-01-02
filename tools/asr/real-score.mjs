// REC-18: judges on real recordings whose mistakes are marked (tools/asr/real-sets.py).
//   node tools/asr/real-score.mjs name=rows.json name=rows.json …
// A mistake is caught when a judge marks any of its words (agree.mjs says which words a row marks). A mark on a word
// with no event is a false one; a word with an event that is no mistake (a repetition, a self-correction) counts for
// neither. The last mistakes of the first judge's rows are shown by kind; no text heard is printed.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { marked } from './agree.mjs';

/** → { n, unread, mistakes, caught, kinds: Map label → [marked, caught], words, falseMarks, correct, clean } */
export function realScore(rows) {
  const g = { n: 0, unread: 0, mistakes: 0, caught: 0, kinds: new Map(), words: 0, falseMarks: 0, correct: 0, clean: 0 };
  for (const r of rows) {
    const m = marked(r); if (!m) { g.unread++; continue; }
    g.n++;
    const event = new Set(r.events.flatMap(e => e.words)), wrong = [...m].filter(i => !event.has(i)).length;
    g.words += r.expected.length - event.size; g.falseMarks += wrong;
    if (!r.events.some(e => e.mistake)) { g.correct++; g.clean += !wrong; }
    for (const e of r.events) if (e.mistake && e.words.length) {
      const hit = e.words.some(i => m.has(i)), k = g.kinds.get(e.label) || [0, 0];
      g.mistakes++; g.caught += hit; g.kinds.set(e.label, [k[0] + 1, k[1] + hit]);
    }
  }
  return g;
}

export function realTable(judges) {
  const pc = (a, b) => b ? ` (${Math.round(100 * a / b)} %)` : '';
  return ['| judge | recordings | with no mistake: left clean | words wrongly marked | mistakes caught | by kind |', '|---|---|---|---|---|---|',
    ...[...judges].map(([name, rows]) => { const g = realScore(rows);
      return `| ${name} | ${g.n}${g.unread ? ` (+${g.unread} not followed)` : ''} | ${g.clean} of ${g.correct}${pc(g.clean, g.correct)} | ${(100 * g.falseMarks / g.words).toFixed(1)} % | ${g.caught} of ${g.mistakes}${pc(g.caught, g.mistakes)} | ${[...g.kinds].sort().map(([k, [n, c]]) => `${k} ${c}/${n}`).join(', ')} |`; })].join('\n');
}

if (process.argv[1] && fileURLToPath(import.meta.url) === fs.realpathSync(process.argv[1]))
  console.log(realTable(new Map(process.argv.slice(2).map(a => { const i = a.indexOf('='); return [a.slice(0, i), JSON.parse(fs.readFileSync(a.slice(i + 1), 'utf8'))]; }))));
