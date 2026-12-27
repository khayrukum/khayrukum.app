// The loaders of the site's data files, each read once (DATA-1x/2x). A page that only reads texts (listening, the
// mushaf, a matn) takes them from here and does not carry the exam code of content.js (MAT-08).
import { getJson } from './base.js';

const memo = new Map();
const once = (k, f) => { if (!memo.has(k)) memo.set(k, f().catch(e => { memo.delete(k); throw e; })); return memo.get(k); };

export const loadIndex = () => once('index', () => getJson('data/exams/index.json'));
export const loadRoundTypes = () => once('rt', () => getJson('data/round-types.json'));
// MAT-08, DATA-67: a poem is data. `data/poems.json` lists the poems in hub order ({ id, group, title, short, by, exam,
// sharh }); the text of poem <id> is data/<id>/abyat.json and our explanation of its abyat data/<id>/sharh.json
// (STG-35, examples referenced in the Tanzil text). The Tuhfa is the poem `tuhfa`.
const poemsFile = () => once('pm', () => getJson('data/poems.json'));
export const loadPoems = () => poemsFile().then(j => j.poems);
// HUB-16: the hub sections the poems stand in ({ id, title }, in hub order); a poem names its own in `group`
export const loadPoemGroups = () => poemsFile().then(j => j.groups || []);
export const loadPoem = (id = 'tuhfa') => once('poem:' + id, () => getJson(`data/${id}/abyat.json`));
export const loadPoemSharh = (id = 'tuhfa') => once('sharh:' + id, () => getJson(`data/${id}/sharh.json`));
// DATA-70: the drawings of the makharij in a poem's sharh (`makharij: true` in poems.json); kept once read, as that sharh
export const loadPoemMakharij = id => once('makharij:' + id, () => getJson(`data/${id}/makharij.json`));
export const loadQuran = (sura = 2) => once('q' + sura, () => getJson(`data/quran/${String(sura).padStart(3, '0')}.json`));
// TAF-01; absent for a sura not imported yet
export const loadTafsir = sura => once('taf' + sura, () => getJson(`data/tafsir/muyassar/${String(sura).padStart(3, '0')}.json`));
// STG-34: measured word times of a recitation part; `loadWordParts` says which parts have them
export const loadWordParts = () => once('wdi', () => getJson('data/audio/words.json').then(j => j.parts, () => []));
export const loadWords = part => once('wd' + part, () => getJson(`data/audio/words/${part}.json`).then(j => j.words));
// RNG-40: the reciter's measured silences of a part ([] when not measured), from the same file
export const loadPauses = part => once('pz' + part, () => getJson(`data/audio/words/${part}.json`).then(j => j.pauses || [], () => []));
export const loadMeta = () => once('meta', () => getJson('data/quran/meta.json'));
// DATA-64 / QZ-19: the suras that have outlines, and the outlines of one sura
export const loadOutlineIndex = () => once('oi', () => getJson('data/outlines/index.json'));
export const loadOutline = s => once('o' + s, () => getJson(`data/outlines/${String(s).padStart(3, '0')}.json`));
