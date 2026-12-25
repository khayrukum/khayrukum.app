// OFF-05c: what a build with every recitation and the speech model adds to the precache, worked out from the
// repository alone (no audio file is needed) — tools/build.mjs fails any build whose list, with these, would pass
// 2.0 MB, so the trial build cannot be the first to find out. tests/unit/precache.test.mjs holds it against a build.
import path from 'node:path';
import { SITE, readJson } from './util.mjs';

/** data/asr.json when the model is in the build: { model, bytes } — a little more than it has ever been. */
export const ASR_JSON = 96;
/** The files under data/audio/ that such a build precaches, each with the size the build gives it (JSON without
 *  spaces): the index, the permission record, the list of word-time parts, and the manifest of every collection not
 *  marked `precache: false` (AUD-51). */
export function audioPrecache(site = SITE) {
  const idx = readJson(path.join(site, 'data/audio/index.json'));
  return ['index.json', 'permission.json', 'words.json', ...idx.collections.filter(c => c.precache !== false).map(c => c.manifest)]
    .map(f => ({ url: 'data/audio/' + f, bytes: Buffer.byteLength(JSON.stringify(readJson(path.join(site, 'data/audio', f)))) }));
}
/** The precache total of the full build, from the entries of any build of the same tree. */
export function fullPrecache(entries, site = SITE) {
  const A = audioPrecache(site), has = u => entries.find(e => e.url === u)?.bytes || 0;
  return entries.reduce((a, e) => a + e.bytes, 0) - A.reduce((a, x) => a + has(x.url), 0) + A.reduce((a, x) => a + x.bytes, 0) - has('data/asr.json') + ASR_JSON;
}
/** OFF-05, OFF-05c: the limit of the precache, and the check every build makes of the full build's list: `full` bytes,
 *  `free` bytes (negative when over) and `ok`. tools/build.mjs fails on `!ok`; tests/unit/precache.test.mjs runs it. */
export const LIMIT = 2 * 1048576;
export function guard(entries, site = SITE) { const full = fullPrecache(entries, site); return { full, free: LIMIT - full, ok: full <= LIMIT }; }
