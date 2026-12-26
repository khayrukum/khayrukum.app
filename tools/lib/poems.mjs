// MAT-08, DATA-67: where the files of a poem are. A poem <id> is data:
//   data/source/poems/<id>/poem.json   { id, title, short, author, by, edition, chapters:[{ n, name, short, from, to }], review }
//   data/source/poems/<id>/matn.json   { "1": ["صدر", "عجز"], … }   the edition's reading, never edited by a tool
//   data/source/poems/<id>/sharh.json  { by, review, abyat:{ N:{ m, ex:[[verse, words, note]], src:[[title, url]] } } }
//   site/data/<id>/abyat.json, site/data/<id>/sharh.json            written by import-poem.mjs, import-poem-sharh.mjs
//   site/data/poems.json                                            one line per poem, in hub order
// The Tuhfa came first: its text and its sharh stay where they were and its site files keep their first shape, so no
// saved address, cache entry or test changes (LEGACY).
import path from 'node:path';
import { ROOT, readJson } from './util.mjs';

export const LEGACY = { tuhfa: { matn: 'data/source/tuhfa-tashkeel.json', sharh: 'data/source/tuhfa-sharh.json' } };
// a poem's id is the name of its folder under site/data/: none of the folders that are there for something else
export const RESERVED = ['audio', 'exams', 'mushaf', 'outlines', 'plan', 'quran', 'tafsir', 'poems'];
export const ID = /^[a-z][a-z0-9-]*$/;

/** The files of poem `id` under `root` (the repository, or a folder laid out like it — the tests' fixture). */
export function poemFiles(id, root = ROOT) {
  if (!ID.test(id) || RESERVED.includes(id)) throw new Error(`"${id}" is not a poem id (a-z, 0-9, -; not ${RESERVED.join(', ')})`);
  const old = LEGACY[id], src = `data/source/poems/${id}`;
  const rel = { meta: `${src}/poem.json`, matn: old?.matn || `${src}/matn.json`, sharh: old?.sharh || `${src}/sharh.json`, abyat: `site/data/${id}/abyat.json`, sharhOut: `site/data/${id}/sharh.json` };
  return { id, legacy: !!old, rel, ...Object.fromEntries(Object.entries(rel).map(([k, v]) => [k, path.join(root, v)])) };
}
/** The poems of site/data/poems.json under `root`, in hub order. */
export const listPoems = (root = ROOT) => readJson(path.join(root, 'site/data/poems.json')).poems;
/** Arguments shared by the two importers: `<id>` or `--all`, `--check`, `--root <dir>`. */
export function poemArgs(argv = process.argv.slice(2)) {
  const i = argv.indexOf('--root'), root = i >= 0 ? path.resolve(argv[i + 1]) : ROOT;
  const rest = argv.filter((a, k) => !a.startsWith('--') && (i < 0 || k !== i + 1));
  return { root, check: argv.includes('--check'), all: argv.includes('--all'), ids: rest };
}
