// NFR-PERF-03: how the build packs the JS it ships. The source under site/ is not touched.
// The file is read as tokens by acorn's parser, which knows a regular expression from a division and the text of a
// template from code. Every token is written as the source has it; only what stands between two tokens changes:
// - nothing stood there: nothing is put;
// - comments and white space with a line break among them: one line break (a line break can end a statement);
// - comments and white space on one line: nothing, or one space where the two tokens would otherwise join.
// Strings, template text and regular expressions are inside a token, so they are never looked into. A file that does
// not parse stops the build. The guard is tests/unit/pack-js.test.mjs: the tokens of every file and the lines they
// start equal the source's.
import * as acorn from 'acorn';

const BREAK = /[\n\r\u2028\u2029]/;
const WORD = /[\p{ID_Continue}$_\u200C\u200D\\#]/u;
const wordLike = t => t.type.label === 'name' || t.type.label === 'num' || t.type.label === 'privateId' || !!t.type.keyword;

/** Would token `a` (text `x`) and token `b` (text `y`) be read otherwise if written side by side? */
function joins(a, x, b, y) {
  const last = x[x.length - 1], first = y[0];
  if ((wordLike(a) || WORD.test(last)) && (wordLike(b) || WORD.test(first))) return true; // return x, in of, 3 in
  if (a.type.label === 'regexp' && WORD.test(first)) return true;                        // /re/ in: else read as a flag
  if (a.type.keyword && first === '/') return true;                                      // return /re/
  if ((last === '+' || last === '-') && first === last) return true;                      // a + +b, a - -b, a++ + b
  if (last === '/' && (first === '/' || first === '*')) return true;                      // x / /re/: else a comment
  if ((last === '?' || last === '.') && first === '.') return true;                       // ? .5 is not ?.
  if (a.type.label === 'num' && first === '.') return true;                               // 1 .toString()
  return (last === '<' && first === '!') || (x.endsWith('--') && first === '>');          // <!-- and -->
}

export function packJs(src) {
  const tokens = [];
  acorn.parse(src, { ecmaVersion: 'latest', sourceType: 'module', onToken: t => { if (t.type.label !== 'eof') tokens.push(t); } });
  let out = '', prev = null, before = '';
  for (const t of tokens) {
    const text = src.slice(t.start, t.end);
    if (!text) continue; // the empty chunk of a template, between two substitutions
    if (prev && t.start > prev.end) out += BREAK.test(src.slice(prev.end, t.start)) ? '\n' : joins(prev, before, t, text) ? ' ' : '';
    out += text;
    prev = t; before = text;
  }
  return out;
}
