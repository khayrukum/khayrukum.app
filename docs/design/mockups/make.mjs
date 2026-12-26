#!/usr/bin/env node
// Builds the design mockups (docs/design/mockups/*.html) from src/: inlines proposal.css and ../icons.svg, and fills
// the Quran placeholders from the site's Tanzil files with the site's own resolver (core/refs.js) — no Quran word is
// typed in the mockups (CLAUDE.md rule 4).   usage: node docs/design/mockups/make.mjs
//   {{v:S:A}}        the whole verse and its number «﴿A﴾»
//   {{w:S:A:SEL}}    words of a verse, SEL as in the reference grammar ("1-4", "5-", "-3")
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { selectWords, parseWords } from '../../../site/assets/js/core/refs.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../../..');
const sura = s => JSON.parse(fs.readFileSync(path.join(root, `site/data/quran/${String(s).padStart(3, '0')}.json`), 'utf8'));
const ar = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
const css = fs.readFileSync(path.join(here, 'src/proposal.css'), 'utf8')
  .replace('--radius: 0.9rem;', `--radius: 0.9rem;\n  --girih: url("data:image/svg+xml,${encodeURIComponent(fs.readFileSync(path.join(here, 'src/girih.svg'), 'utf8').trim())}");`);
const icons = fs.readFileSync(path.join(here, '../icons.svg'), 'utf8');

for (const f of fs.readdirSync(path.join(here, 'src')).filter(f => f.endsWith('.html'))) {
  let h = fs.readFileSync(path.join(here, 'src', f), 'utf8').replace('<!--CSS-->', css).replace('<!--ICONS-->', icons);
  h = h.replace(/\{\{v:(\d+):(\d+)\}\}/g, (_, s, a) => `${sura(s).ayat[a - 1]} <span class="n">﴿${ar(a)}﴾</span>`);
  h = h.replace(/\{\{w:(\d+):(\d+):([\d-]+)\}\}/g, (_, s, a, sel) => selectWords(sura(s).ayat[a - 1], parseWords(sel), 'q'));
  if (/\{\{/.test(h)) throw new Error(`${f}: placeholder left`);
  fs.writeFileSync(path.join(here, f), h);
  console.log('wrote', f, (h.length / 1024).toFixed(1), 'KB');
}
