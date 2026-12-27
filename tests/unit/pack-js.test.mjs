// NFR-PERF-03: the build packs the JS it ships (tools/lib/pack-js.mjs). What the code does must not change.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { tokenizer } from 'acorn';
import { packJs, squeeze } from '../../tools/lib/pack-js.mjs';

const JS = fileURLToPath(new URL('../../site/assets/js/', import.meta.url));
const files = fs.readdirSync(JS, { recursive: true }).filter(f => f.endsWith('.js'));
// every token with its value, and whether it starts a line (a line break can end a statement)
const tokens = src => {
  const out = [], t = tokenizer(src, { ecmaVersion: 'latest', sourceType: 'module', locations: true }); let line = 0;
  for (const k of t) { out.push([k.type.label, k.value?.pattern !== undefined ? String(k.value.value ?? k.value.pattern + '/' + k.value.flags) : typeof k.value === 'bigint' ? String(k.value) : k.value, k.loc.start.line > line]); line = k.loc.end.line; }
  return out;
};

test('every shipped file has the tokens of its source, in their order, with the same line breaks between them', () => {
  assert.ok(files.length > 90, 'the files are found: ' + files.length);
  for (const f of files) { const src = fs.readFileSync(path.join(JS, f), 'utf8'); assert.deepEqual(tokens(packJs(src)), tokens(src), f); }
});

test('spaces next to punctuation go; the words between them and the line breaks stay', () => {
  assert.equal(squeeze('const a = { b: 1, c: [2, 3] };\nif (a.b > 0 && !a.d) return a;'), 'const a={b:1,c:[2,3]};\nif(a.b>0&&!a.d)return a;');
  assert.equal(squeeze('a + +b - -c;'), 'a + +b - -c;');
});

test('a line with a string, a template, a regular expression or a division is left whole, and so is template text over lines', () => {
  for (const l of ["f( 'a = ( b' );", 'f( "x , y" );', 'if (a) / , x/.test(s);', 'n = i++ / 2 + 1;', "import { a, b } from './x.js';"]) assert.equal(squeeze(l), l);
  // the cases that fooled the first version (reviewer, 2026-12-27)
  for (const s of ['w = (a) / 2; t = x / 3; u = `\none , two ( three )\n`;', 'n = (a) / 2 + `\none , two ( three )\n`;', 'm = i++ / 2 + `\n a , b\n`;', 'v = i++ / 2 + "/ , x";', 'v = y / /a , b/;']) assert.deepEqual(tokens(packJs(s)), tokens(s), s);
});

test('the known limit is seen by the token comparison: an odd backtick in a string hides the next template', () => {
  const s = "a = '`';\nb = `\nx , y\n`;";
  assert.notDeepEqual(tokens(packJs(s)), tokens(s));
});
