// VIS-03 (owner 2026-12-23, the design of docs/design/2026-12-23-visual-review.md): the hub and the player draw the
// icons of assets/icons/ui.svg (the designer's set, docs/design/icons.svg) instead of letters in boxes and system
// glyphs; every icon a page asks for is in the file, the file is the designer's, and it is precached (offline).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const rd = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const ids = src => [...src.matchAll(/<symbol id="([^"]+)"/g)].map(m => m[1]);
const ui = rd('site/assets/icons/ui.svg');
const js = fs.readdirSync(path.join(ROOT, 'site/assets/js/pages')).map(f => rd('site/assets/js/pages/' + f)).join('\n') + rd('site/assets/js/core/ui.js');

test('VIS-03: ui.svg holds the symbols drawn for the app, as in docs/design/icons.svg', () => {
  const want = ['i-mushaf', 'i-listen', 'i-test', 'i-plan', 'i-review', 'i-random', 'i-matn', 'i-history', 'i-continue', 'i-settings', 'i-chev', 'i-play', 'i-pause', 'i-next', 'i-prev', 'i-repeat', 'i-echo', 'i-star'];
  assert.deepEqual(ids(ui).sort(), want.sort());
  const design = rd('docs/design/icons.svg');
  for (const id of want) {
    const sym = s => s.match(new RegExp(`<symbol id="${id}"[\\s\\S]*?</symbol>`))[0];
    assert.equal(sym(ui), sym(design), `${id} is the designer's drawing`);
  }
  assert.match(ui, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg">/, 'a file that <use href> can read from');
  assert.doesNotMatch(ui, /<script|on\w+=/i);
});

test('VIS-03: every icon the pages draw is in ui.svg; the letter tiles and their strings are gone', () => {
  const used = new Set([...js.matchAll(/icon\('(i-[a-z]+)'/g), ...js.matchAll(/tile\('(i-[a-z]+)'/g), ...js.matchAll(/'(i-[a-z]+)'/g)].map(m => m[1]));
  for (const id of ['i-play', 'i-pause']) used.add(id); // the player swaps these by name ('i-' + state)
  assert.ok(used.size >= 12, `${used.size} icons used`);
  for (const id of used) assert.ok(ids(ui).includes(id), `${id} is drawn by a page but not in ui.svg`);
  const hub = rd('site/assets/js/pages/hub.js'), sh = rd('site/assets/js/core/strings.hub.ar.js'), css = rd('site/assets/css/app.css');
  assert.doesNotMatch(hub, /class="num|class="arrow/);
  assert.doesNotMatch(sh, /\b(mushafIcon|matnIcon|tuhfaIcon|quizIcon)\b/);
  assert.doesNotMatch(css, /\.num\b|\.hub-head/);
  // no text triangle left in the hub's «تابِع», in the player's button or its first line (F5)
  assert.doesNotMatch(sh + rd('site/assets/js/core/strings.range.ar.js'), /▶|⏸/);
});

test('VIS-03/VIS-04: the icon file and the lattice are precached (they are .svg, which the build lists)', () => {
  const build = rd('tools/build.mjs');
  assert.match(build, /const PRE = rel => \/\\\.\(html\|css\|js\|json\|webmanifest\|png\|svg\|woff2\)\$\//);
  assert.ok(fs.existsSync(path.join(ROOT, 'site/assets/icons/girih.svg')));
  assert.match(rd('site/assets/css/app.css'), /url\(\.\.\/icons\/girih\.svg\)/);
});
