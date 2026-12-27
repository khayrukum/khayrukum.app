// NFR-PERF-03: how the build packs the JS it ships. The source under site/ is not touched.
// Shipped JS drops whole-line comments (`// …` lines and `/** … */` blocks that start and end on their own lines).
// So are blank lines and the indentation of a line of code (v2.6.2, v2.7: pages grew to their budget), and the spaces
// next to punctuation (`squeeze` below, 2026-12-27: two pages were at their budget again). Code, strings and line
// breaks stay as written, so an error still names its line.
// Lines inside a template literal are never touched (a running count of backticks tells where we are).
// A comment at the end of a line of code goes too (v2.7.1), when a scan of the line finds `//` outside any string,
// template literal or regular expression; a line that opens or closes a template literal is left whole.
function tailComment(line) {
  if (line.includes('`')) return line;
  let q = null, re = false, cls = false, prev = '';
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (q) { if (c === '\\') i++; else if (c === q) q = null; continue; }
    if (re) { if (c === '\\') i++; else if (cls) { if (c === ']') cls = false; } else if (c === '[') cls = true; else if (c === '/') re = false; continue; }
    if (c === '"' || c === "'") { q = c; prev = c; continue; }
    if (c === '/' && line[i + 1] === '/') return line.slice(0, i).replace(/\s+$/, '');
    if (c === '/' && line[i + 1] !== '*' && (!prev || '(,=:[!&|?{};+-*%<>~^'.includes(prev) || /\b(return|typeof|case|in|of)$/.test(line.slice(0, i).trimEnd()))) { re = true; continue; }
    if (!/\s/.test(c)) prev = c;
  }
  return line;
}
function stripComments(src) {
  const out = []; let inDoc = false, inTpl = false;
  for (const line of src.split('\n')) {
    if (inDoc) { if (/\*\/\s*$/.test(line)) inDoc = false; continue; }
    if (!inTpl && /^\s*\/\//.test(line)) continue;
    if (!inTpl && /^\s*\/\*/.test(line)) { if (!/\*\/\s*$/.test(line)) inDoc = true; continue; }
    if (!inTpl && !line.trim()) continue;
    // indentation before code means nothing to the browser; inside a template literal a line is left as written
    out.push(inTpl ? line : tailComment(line.replace(/^[ \t]+/, '')));
    const ticks = (line.replace(/\\./g, '').match(/`/g) || []).length;
    if (ticks % 2) inTpl = !inTpl;
  }
  return out.join('\n');
}
// The spaces next to punctuation, only on a line that holds no quote, backtick or slash and does not stand inside a
// template literal: there is then no string, template text or regular expression on it to change. `+ - * / .` are left
// alone (two side by side could become one), and so are `import` lines (the build follows them). A lexer that also packed
// the other lines saved more and was fooled (reviewer, 2026-12-27). This rule has one known limit: an odd backtick inside
// a quoted string or a comment hides where the next template starts. The guard is the unit test, which compares the
// tokens of every file with its source and so fails before anything ships.
export function squeeze(src) {
  let inTpl = false;
  return src.split('\n').map(line => {
    const was = inTpl;
    if ((line.replace(/\\./g, '').match(/`/g) || []).length % 2) inTpl = !inTpl;
    return was || /['"`\/]/.test(line) || line.startsWith('import ') ? line : line.replace(/ *([{}()[\],;:=?&|<>!]) */g, '$1');
  }).join('\n');
}
export const packJs = src => squeeze(stripComments(src));
