// MSH-21, MTN-13, NFR-FEEL-11: the media queries of the two faces are written once, in core/imm.js, for both pages
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

test('MTN-13: matn.js and mushaf.js define none of WIDE, SQUAT, AUTO and SIDE; they take them from core/imm.js', () => {
  for (const name of ['matn', 'mushaf']) {
    const s = fs.readFileSync(new URL(`../../site/assets/js/pages/${name}.js`, import.meta.url), 'utf8');
    assert.ok(!/(min-aspect-ratio|min-width):/.test(s.replace(/\/\/.*$/gm, '')), name + ': no media query of its own');
    for (const k of ['WIDE', 'SQUAT', 'AUTO', 'SIDE']) assert.ok(!new RegExp(`\\b${k}\\s*=`).test(s), `${name}: ${k}`);
  }
});
