// TST-155 (NFR-PERF-03; docs/plans/2026-12-29-cleanup.md, owner 2026-12-29: «نضف و شيل اللي مالوش لزمة»): the shipped
// stylesheets hold no rule that nothing in the site's sources can reach. A selector fails when
//   - a class or id of it stands in no string or template of site/assets/js/** and in no site/**/*.html;
//   - a compound (`.a.b`) has no one expression that holds both names, unless one of them is a state class put on by
//     `classList.add / toggle` or `className +=`;
//   - a `tag.a` has no markup, and no `createElement`, that gives that tag that class;
//   - an attribute in `[…]` is written by nothing;
// and a rule that only repeats `[hidden] { display: none !important }` fails too.
// Class names built from parts are listed in DYNAMIC, each with the line that builds it: the line must still be there.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as acorn from 'acorn';

const SITE = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../site');
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const rel = f => path.relative(SITE, f).split(path.sep).join('/');
const read = f => fs.readFileSync(path.join(SITE, f), 'utf8');

/** Class families built from parts: the names, the file and the code that builds them. */
const DYNAMIC = [
  [['r-ok', 'r-mid', 'r-bad'], 'assets/js/pages/random.js', "' r-' + g"],
  [['hz-strong', 'hz-mid', 'hz-weak'], 'assets/js/pages/mushaf.js', 'hz-${k}'],
  [['hz-strong', 'hz-mid', 'hz-weak'], 'assets/js/core/hifz-logic.js', "r >= 0.95 ? 'strong' : r >= 0.85 ? 'mid' : 'weak'"],
  [['fo', 'fn', 'fw', 'fm', 'fb'], 'assets/js/pages/mushaf.js', "' f' + (m === 'u' ? 'b fu' : m)"],
];
const FAMILY = new Set(DYNAMIC.flatMap(d => d[0]));
/** Compounds (and `tag.a`) whose second name comes from a variable, the same way. */
const BUILT = [
  [['svg.i'], 'assets/js/core/ui.js', "export const icon = (id, cls = 'i') => `<svg class=\"${cls}\""],
  [['.gl.ok', '.gl.mid', '.gl.bad'], 'assets/js/pages/history.js', 'class="gl ${e.g}"'],
  [['.rw.o', '.rw.n', '.rw.w', '.rw.m'], 'assets/js/core/rec-card.js', 'class="rw ${c}"'],
  [['.g.ok', '.g.mid', '.g.bad'], 'assets/js/pages/plan.js', 'class="g ${k}"'],
  [['.gradetag.mid', '.gradetag.bad'], 'assets/js/core/rec-card.js', 'class="gradetag ${g}"'],
];
const KNOWN = new Set(BUILT.flatMap(d => d[0]));

// ---------- what the sources can produce ----------
const units = [];          // the text of each outermost string expression, template and HTML tag
const state = new Set();   // classes put on an element that already has others
const attrs = new Set();   // attributes set by name in code
const elements = [];       // [tag, classes] of createElement + className
const jsFiles = walk(path.join(SITE, 'assets/js')).filter(f => f.endsWith('.js') && !rel(f).startsWith('assets/asr/'));
const kids = node => Object.values(node).flat().filter(x => x && typeof x.type === 'string');
for (const f of jsFiles) {
  const ast = acorn.parse(fs.readFileSync(f, 'utf8'), { ecmaVersion: 'latest', sourceType: 'module' });
  const consts = new Map(); // `const SP = '<span class="'`: inlined, so that the markup reads whole
  (function collect(n) {
    if (n.type === 'VariableDeclarator' && n.id.type === 'Identifier' && (n.init?.type === 'TemplateLiteral' || typeof n.init?.value === 'string')) consts.set(n.id.name, n.init);
    kids(n).forEach(collect);
  })(ast);
  const flat = (n, seen = new Set()) => {
    switch (n.type) {
      case 'Literal': return typeof n.value === 'string' ? n.value : ' ';
      case 'TemplateLiteral': return n.quasis.map((q, i) => (q.value.cooked ?? q.value.raw) + (n.expressions[i] ? flat(n.expressions[i], seen) : '')).join('');
      case 'BinaryExpression': if (n.operator === '+') return flat(n.left, seen) + flat(n.right, seen); break;
      case 'Identifier': return consts.has(n.name) && !seen.has(n.name) ? flat(consts.get(n.name), new Set([...seen, n.name])) : ' ';
    }
    return ' ' + kids(n).map(k => flat(k, seen)).join(' ') + ' ';
  };
  const words = n => flat(n).split(/\s+/).filter(Boolean);
  const created = new Map(); // variable → tag
  (function visit(n, inside) {
    const string = n.type === 'TemplateLiteral' || (n.type === 'BinaryExpression' && n.operator === '+') || (n.type === 'Literal' && typeof n.value === 'string');
    if (string && !inside) units.push(flat(n));
    if (n.type === 'CallExpression' && n.callee.type === 'MemberExpression') {
      const { object, property } = n.callee;
      if (object.property?.name === 'classList' && ['add', 'toggle'].includes(property.name)) (property.name === 'toggle' ? n.arguments.slice(0, 1) : n.arguments).forEach(a => words(a).forEach(w => state.add(w)));
      if (['setAttribute', 'toggleAttribute'].includes(property.name) && typeof n.arguments[0]?.value === 'string') attrs.add(n.arguments[0].value);
    }
    if (n.type === 'VariableDeclarator' && n.init?.callee?.property?.name === 'createElement' && typeof n.init.arguments[0]?.value === 'string') created.set(n.id.name, n.init.arguments[0].value);
    if (n.type === 'AssignmentExpression' && n.left.type === 'MemberExpression') {
      const { object, property } = n.left;
      if (property.name === 'className') { if (n.operator === '+=') words(n.right).forEach(w => state.add(w)); if (created.has(object.name)) elements.push([created.get(object.name), words(n.right)]); }
      if (object.property?.name === 'dataset') attrs.add('data-' + property.name.replace(/[A-Z]/g, c => '-' + c.toLowerCase()));
      else attrs.add(property.name);
    }
    kids(n).forEach(k => visit(k, inside || string));
  })(ast, false);
}
for (const f of walk(SITE).filter(f => f.endsWith('.html'))) units.push(...(fs.readFileSync(f, 'utf8').match(/<[a-z][^>]*>/gi) || []));

const re = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const word = n => new RegExp(`(?<![\\w-])${re(n)}(?![\\w-])`);
const holds = (text, names) => names.every(n => word(n).test(text));
const produced = n => FAMILY.has(n) || units.some(u => word(n).test(u));
// a compound needs one class list: an attribute's value, or a string that is not markup (`'btn mic'`)
const classValues = units.flatMap(u => (u.includes('<') || /class=/.test(u) ? [...u.matchAll(/(?<![\w-])class=("|')([^"'<>]*)/g)].map(m => m[2]) : [u]));
const together = names => {
  const fixed = names.filter(n => !state.has(n) && !FAMILY.has(n));
  return fixed.length < 2 || classValues.some(v => holds(v, fixed));
};
const tagged = (tag, n) => FAMILY.has(n) || state.has(n)
  || elements.some(([t, c]) => t === tag && c.includes(n))
  || units.some(u => [...u.matchAll(new RegExp(`<${tag}(?![\\w-])[^<>]*?\\sclass=("|')([^"'<>]*)`, 'g'))].some(m => word(n).test(m[2])));
const attribute = n => attrs.has(n) || units.some(u => word(n).test(u));

// ---------- the stylesheets ----------
/** [{ file, line, selectors, body }] of every style rule, at any depth of @media / @supports. */
function rules(file) {
  const css = read(file).replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, ' '));
  const out = []; let at = 0, start = 0, quote = '', paren = 0; const stack = [];
  for (; at < css.length; at++) {
    const c = css[at];
    if (quote) { if (c === '\\') at++; else if (c === quote) quote = ''; continue; }
    if (c === '"' || c === "'") quote = c;
    else if (c === '(') paren++;
    else if (c === ')') paren--;
    else if (paren) continue;
    else if (c === ';') { if (!stack.at(-1)?.rule) start = at + 1; }
    else if (c === '{') {
      const head = css.slice(start, at), sel = head.trim();
      stack.push(sel.startsWith('@') ? {} : { rule: { file, line: css.slice(0, start + head.search(/\S/)).split('\n').length, selectors: split(sel), body: at + 1 } });
      start = at + 1;
    } else if (c === '}') {
      const top = stack.pop();
      if (top?.rule) out.push({ ...top.rule, body: css.slice(top.rule.body, at).trim().replace(/;$/, '') });
      start = at + 1;
    }
  }
  return out.filter(r => !r.selectors.every(s => /^(from|to|\d+%)$/.test(s))); // @keyframes steps
}
/** A selector list split at its top-level commas. */
function split(list) {
  const out = []; let depth = 0, last = 0;
  for (let i = 0; i < list.length; i++) {
    if ('(['.includes(list[i])) depth++; else if (')]'.includes(list[i])) depth--; else if (list[i] === ',' && !depth) { out.push(list.slice(last, i).trim()); last = i + 1; }
  }
  out.push(list.slice(last).trim());
  return out;
}
/** Why a selector can match nothing the site draws, or [] when it can. */
function why(selector) {
  const out = [];
  for (const [, a] of selector.matchAll(/\[\s*([\w-]+)[^\]]*\]/g)) if (!attribute(a)) out.push(`nothing writes the attribute «${a}»`);
  const bare = selector.replace(/\[[^\]]*\]/g, '');
  // each compound: what stands between combinators, commas and the brackets of :is() / :not() / :has() / :where()
  for (const compound of bare.split(/::?[\w-]+\(|[\s>+~,()]+/).filter(Boolean)) {
    const simple = compound.replace(/::?[\w-]+/g, '');
    const tag = /^[a-z][a-z0-9]*/.exec(simple)?.[0];
    const names = [...simple.matchAll(/([.#])(-?[_a-zA-Z][\w-]*)/g)].map(m => ({ id: m[1] === '#', n: m[2] }));
    const missing = names.filter(x => !produced(x.n));
    for (const x of missing) out.push(`no source produces «${x.id ? '#' : '.'}${x.n}»`);
    if (missing.length) continue;
    const classes = names.filter(x => !x.id).map(x => x.n);
    if (classes.length > 1 && !KNOWN.has('.' + classes.join('.')) && !together(classes)) out.push(`no expression holds «.${classes.join('.')}» together`);
    else if (tag) for (const n of classes) if (!KNOWN.has(`${tag}.${n}`) && !tagged(tag, n)) out.push(`no <${tag}> is given the class «${n}»`);
  }
  return out;
}

const RULES = walk(path.join(SITE, 'assets/css')).filter(f => f.endsWith('.css')).flatMap(f => rules(rel(f)));
const show = (r, s, w) => `${r.file}:${r.line}  ${s}  — ${w}`;

test('TST-155: the class families built from parts are still built where this file says', () => {
  for (const [names, file, code] of [...DYNAMIC, ...BUILT]) assert.ok(read(file).includes(code), `${file} no longer holds «${code}», which builds ${names.join(', ')}: update DYNAMIC`);
});

test('TST-155: the reader of the stylesheets finds their rules', () => {
  assert.ok(RULES.length > 400, `${RULES.length} rules read`);
  for (const s of ['.row', '.stage[data-kind="t"] .st-text', '.mt-imm .mt-nav', '[data-qf=h]']) assert.ok(RULES.some(r => r.selectors.includes(s)), s);
});

test('TST-155: every selector names only what the site\'s sources can produce', () => {
  const dead = RULES.flatMap(r => r.selectors.flatMap(s => why(s).map(w => show(r, s, w))));
  assert.deepEqual(dead, [], `dead selectors:\n${dead.join('\n')}`);
});

test('TST-155: no rule only repeats `[hidden] { display: none !important }`', () => {
  assert.ok(RULES.some(r => r.selectors.join() === '[hidden]' && /^display:\s*none\s*!important$/.test(r.body)), 'the global rule is there');
  const again = RULES.filter(r => r.selectors.join() !== '[hidden]' && /^display:\s*none$/.test(r.body))
    .flatMap(r => r.selectors.filter(s => /\[hidden\]$/.test(s)).map(s => show(r, s, 'the global [hidden] rule already does this')));
  assert.deepEqual(again, [], `redundant rules:\n${again.join('\n')}`);
});
