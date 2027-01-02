// NFR-PERF-03: the build packs the JS it ships (tools/lib/pack-js.mjs). What the code does must not change.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { tokenizer, parse } from 'acorn';
import { packJs } from '../../tools/lib/pack-js.mjs';

const SITE = fileURLToPath(new URL('../../site/', import.meta.url)), JS = path.join(SITE, 'assets/js');
const files = fs.readdirSync(JS, { recursive: true }).filter(f => f.endsWith('.js'));
// every token with its value, and whether it starts a line (a line break can end a statement)
const tokens = src => {
  const out = [], t = tokenizer(src, { ecmaVersion: 'latest', sourceType: 'module', locations: true }); let line = 0;
  for (const k of t) { out.push([k.type.label, k.value?.pattern !== undefined ? String(k.value.value ?? k.value.pattern + '/' + k.value.flags) : typeof k.value === 'bigint' ? String(k.value) : k.value, k.loc.start.line > line]); line = k.loc.end.line; }
  return out;
};
// the parser's tree without the positions: what the program is (ASI included)
const tree = src => JSON.stringify(parse(src, { ecmaVersion: 'latest', sourceType: 'module' }), (k, v) => (k === 'start' || k === 'end' ? undefined : typeof v === 'bigint' ? String(v) : v));
const same = (src, f = src) => { const p = packJs(src); assert.equal(tree(p), tree(src), f); return p; };

test('every shipped file has the tokens of its source, in their order, with the same line breaks between them', () => {
  assert.ok(files.length > 90, 'the files are found: ' + files.length);
  for (const f of files) { const src = fs.readFileSync(path.join(JS, f), 'utf8'); const p = same(src, f); assert.deepEqual(tokens(p), tokens(src), f); assert.equal(packJs(p), p, f); }
});

test('the speech worker packs to the same program, and so would the service worker (which the build ships unpacked)', () => {
  assert.ok(files.includes(path.join('rec', 'worker.js')));
  const sw = fs.readFileSync(path.join(SITE, 'sw.template.js'), 'utf8').replace(/__[A-Z_]+__/g, '0');
  const p = same(sw, 'sw.template.js'); assert.deepEqual(tokens(p), tokens(sw)); assert.ok(p.length < sw.length);
  new vm.Script(p); // a classic script, as the browser reads it
});

test('comments and white space go; a line break stays one line break; strings are not looked into', () => {
  assert.equal(packJs('const a = { b: 1, c: [2, 3] }; // x\n\n  /** d */\n  if (a.b > 0 && !a.d) f( \'a = ( b\' , "// no" );'), 'const a={b:1,c:[2,3]};\nif(a.b>0&&!a.d)f(\'a = ( b\',"// no");');
  assert.equal(packJs('a /* one\n two */ b'), 'a\nb', 'a comment over lines is a line break');
  assert.equal(packJs('a =\r\n\r\n1'), 'a=\n1');
  assert.equal(packJs("import { a as b } from './x.js';\nexport * from './y.js';"), "import{a as b}from'./x.js';\nexport*from'./y.js';");
});

test('a space stays where two tokens would join', () => {
  for (const [s, want] of [
    ['a + +b', 'a+ +b'], ['a - -b', 'a- -b'], ['a+ ++b', 'a+ ++b'], ['a++ + b', 'a++ +b'], ['a-- - b', 'a-- -b'], ['a + -b', 'a+-b'],
    ['x / /re/.source.length', 'x/ /re/.source.length'], ['/re/ / 2', '/re/ /2'], ['/re/ * 2', '/re/ *2'], ['/re/ in o', '/re/ in o'],
    ['1 .toString()', '1 .toString()'], ['1. .toString()', '1. .toString()'], ['1.5 .toFixed(1)', '1.5 .toFixed(1)'], ['(1).toString()', '(1).toString()'],
    ['a ? .5 : 1', 'a? .5:1'], ['a?.b?.[0]?.()', 'a?.b?.[0]?.()'], ['a < ! --b', 'a< !--b'], ['a-- > b', 'a-- >b'],
    ['a in b', 'a in b'], ['for (const x of y) ;', 'for(const x of y);'], ['a instanceof b', 'a instanceof b'], ['typeof a === "b"', 'typeof a==="b"'], ['new A()', 'new A()'],
    ["'a' in o", "'a'in o"], ['class A { #p; has(o) { return #p in o && this.#p; } static x = 1 }', 'class A{#p;has(o){return #p in o&&this.#p;}static x=1}'],
    ['const é = 1; const عدد = é; void عدد', 'const é=1;const عدد=é;void عدد'],
  ]) assert.equal(same(s), want, s);
  assert.equal(same('function f() { return /re/; }'), 'function f(){return /re/;}');
});

test('regular expressions and templates are written as they are, nested substitutions included', () => {
  for (const [s, want] of [
    ['s.replace( /\\/\\/ .*$ /gm , "" )', 's.replace(/\\/\\/ .*$ /gm,"")'],
    ['x = /[ /]+ \\// . test ( s )', 'x=/[ /]+ \\//.test(s)'],
    ['if (a) /x y/.test(s) ; else b = c / d / e;', 'if(a)/x y/.test(s);else b=c/d/e;'],
    ['t = `  a ${ b + `  c ${ d ? { e: 1 }.e : "}" }  ` }  // ${ f }${ g }  `', 't=`  a ${b+`  c ${d?{e:1}.e:"}"}  `}  // ${f}${g}  `'],
    ['u = `\n  one , two ( three )\n  ${\n x\n }\n`;', 'u=`\n  one , two ( three )\n  ${\nx\n}\n`;'],
    ['v = (a) / 2 + `\n , \n`; w = i++ / 2 + "/ , x" ; y = \'`\'; z = `\n x , y\n`', 'v=(a)/2+`\n , \n`;w=i++/2+"/ , x";y=\'`\';z=`\n x , y\n`'],
    ['k = String.raw `\\u{ }` ; l = `\\``', 'k=String.raw`\\u{ }`;l=`\\``'],
  ]) assert.equal(same(s), want, s);
});

test('automatic semicolons: every line break that could end a statement is kept', () => {
  for (const s of [
    'function f() { return\n  1 }', 'function f() { return /* a\n */ 1 }', 'a\n++b', 'a\n--\nb', 'x = a\n+b', 'x = a\n-b',
    'const a = b\n(c)', 'const a = b\n[0]', 'const a = b\n`t`', 'const a = b\n/c/g', 'x = 1\n/2/y',
    'for (;;) { break\nlabel }', 'for (;;) { continue\n x }', 'function* g() { yield\n 1 }', 'async\nfunction f() {}', 'async x => x\nawait 1',
    'let\nx = 1', 'do x++; while (x)\ny()', 'class A { a\n static\n b }', '{ 1\n2 } 3', 'a = b\n\n\n;[1].map(c)',
  ]) { const p = same(s); assert.equal(p.split('\n').length, s.replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]+/g, '')).replace(/\n\n+/g, '\n').split('\n').length, s); }
});

test('a file that does not parse stops the build', () => assert.throws(() => packJs('a = (')));
