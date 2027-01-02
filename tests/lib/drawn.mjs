// NFR-TYP-09: a test that compares what a page draws with the Tanzil text reads it back through this — a «hafs» build
// draws `toHafs` of the source (DATA-69), which `fromHafs` takes back exactly; any other build draws the source itself.
import fs from 'node:fs';
import path from 'node:path';
import { toHafs, fromHafs } from '../../site/assets/js/core/refs.js';

/** → text => the Tanzil characters of a drawn text, for the build (or copy of site/) in `dist`. */
export function sourceOf(dist) {
  const q = JSON.parse(fs.readFileSync(path.join(dist, 'config.json'), 'utf8')).quranFont;
  return (q?.trial || q) === 'hafs' ? fromHafs : t => t;
}
/** → text => what that build draws for a Tanzil text (for a comparison made inside the page). */
export const drawnAs = dist => (sourceOf(dist) === fromHafs ? toHafs : t => t);
