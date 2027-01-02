// NFR-A11Y-03: text colour pairs from the theme tokens reach 4.5:1 in both themes (axe runs in CI too).
// VIS-01 (2026-12-23): the «ورق المصحف» tokens — paper (--pa) under Quran text, edges of fields and controls
// (--line-strong, 3:1, WCAG 1.4.11), and the hub's plate (--band) with the colours drawn on it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const css = fs.readFileSync(new URL('../../site/assets/css/app.css', import.meta.url), 'utf8');
const block = sel => { const i = css.indexOf(sel); return css.slice(i, css.indexOf('}', i)); };
const long = h => (h.length === 4 ? '#' + [...h.slice(1)].map(c => c + c).join('') : h);   // #fff as #ffffff
const tokens = s => Object.fromEntries([...s.matchAll(/--([a-z-]+):\s*(#[0-9a-f]{6}|#[0-9a-f]{3})\b/g)].map(m => [m[1], long(m[2])]));
const lum = hex => { const c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const PAIRS = [['ink', 'bg'], ['ink', 'surface'], ['muted', 'bg'], ['muted', 'surface'], ['accent', 'bg'], ['accent', 'surface'], ['accent-ink', 'accent'], ['gold', 'gold-soft'], ['gold', 'surface'], ['warn', 'warn-soft'], ['bad', 'bad-soft'], ['mid', 'mid-soft'], ['accent', 'accent-soft'], ['ink', 'gold-soft'],
  ['ink', 'pa'], ['accent', 'pa'], ['gold', 'pa'], ['muted', 'gold-soft'], ['accent', 'gold-soft'], ['ok', 'surface'], ['mid', 'surface'], ['bad', 'surface']];
const EDGES = [['line-strong', 'surface'], ['line-strong', 'bg']];
// the plate's own colours (app.css .plate): title, hadith, lines, «رواه البخاري»
const PLATE = ['#fbf5e6', '#e4c06c', '#cfd8d2', '#cbbf9f'];

for (const [name, sel] of [['light', ':root {'], ['dark', ':root[data-theme=dark] {']]) {
  test(`contrast ≥ 4.5:1 (${name})`, () => {
    const t = tokens(block(sel));
    for (const [f, b] of PAIRS) assert.ok(ratio(t[f], t[b]) >= 4.5, `${name}: ${f} on ${b} = ${ratio(t[f], t[b]).toFixed(2)}`);
    for (const [f, b] of EDGES) assert.ok(ratio(t[f], t[b]) >= 3, `${name}: ${f} on ${b} = ${ratio(t[f], t[b]).toFixed(2)}`);
    for (const c of PLATE) assert.ok(ratio(c, t.band) >= 4.5, `${name}: ${c} on the plate ${t.band} = ${ratio(c, t.band).toFixed(2)}`);
  });
}

test('VIS-01: the token values of the design (docs/design/2026-12-23-visual-review.md), the gold leaf never as text', () => {
  const l = tokens(block(':root {')), d = tokens(block(':root[data-theme=dark] {'));
  assert.deepEqual([l.bg, l.surface, l.accent, l.leaf, l.band, l['line-strong']], ['#f7f3ea', '#fffdf8', '#16594c', '#b8924a', '#0f3f37', '#8f8670']);
  assert.deepEqual([d.bg, d.surface, d.accent, d.band, d['line-strong']], ['#0d1513', '#15201d', '#6cbfa9', '#0a2621', '#6f7d76']);
  // the dark block of the system preference and the one of the toggle are the same
  const m = tokens(block(':root:not([data-theme=light]) {')); for (const k of Object.keys(d)) assert.equal(m[k], d[k], k);
  for (const r of css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/(?:^|[;{\s])color\s*:\s*var\(--leaf\)/g)) assert.fail(`--leaf used as a text colour: ${r[0]}`);
});
