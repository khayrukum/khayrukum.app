// REC-14 (handover 2026-12-08, task 3): recordings from outside the reciters' parts for tools/asr/bench.py --clips —
// the group's own voices once they are collected with their consent (tasks 1 and 2), or any set whose text is known.
// A folder holds the audio files and clips.json (schemas/asr-clips.schema.json): every clip names its text by a
// reference of the site's grammar («2:255», «2:1-3», «2:27:5-9», «t:12», «t:12:2»), never by typed text (LIC-01); the
// expected words come from the site's own Tanzil and Tuhfa files through core/refs.js, as the pages read them.
//   node tools/asr/clips.mjs <dir> [--no-files]   → JSON on stdout: { set, items: [{ file, reader, ref, case, k, expected }] }
// k is the 0-based index of the word a recorded mistake is on (clips.json gives it 1-based, as `word`). `word` counts
// inside the reference: for «2:255:3-9», word 1 is the verse's third word; for «t:12», word 5 is the first of the second
// hemistich when the first has four.
// No name in a folder: readers are numbers (r12), a file name starts with its reader's number (r12-2-255.m4a), and the
// set's name and note are printed with the results. Members' recordings are measured only with their consent to what a
// run makes public (docs/RECITATION.md, «What becomes public»).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { resolveRef, tokens, isMarkToken } from '../../site/assets/js/core/refs.js';
import { validate } from '../../site/assets/js/core/schema.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const read = f => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));

/** The site's own text, as core/refs.js resolves it: { verse(sura, aya), bayt(n) }. */
export function siteCorpus() {
  const suras = new Map(); let abyat = null;
  return {
    verse(s, a) {
      if (!suras.has(s)) { const f = `site/data/quran/${String(s).padStart(3, '0')}.json`; suras.set(s, fs.existsSync(path.join(ROOT, f)) ? read(f).ayat : []); }
      return suras.get(s)[a - 1];
    },
    bayt(n) { abyat ||= read('site/data/tuhfa/abyat.json').abyat; return abyat[String(n)]; }
  };
}

/** The words a reader says for a reference, counted as the site counts them (DATA-01): pause marks are not words in
 *  the Quran; a bayt is its two hemistichs in order. The same words tools/asr/bench.py builds for its own clips. */
export function wordsOf(ref, corpus = siteCorpus()) {
  const r = resolveRef(ref, corpus);
  return r.parts.flatMap(p => tokens(p.text).filter(t => r.kind !== 'q' || !isMarkToken(t)));
}

/** clips.json of a folder → { set, items } with the expected words; throws with every problem found at once. */
export function readClips(dir, { files = true, corpus = siteCorpus() } = {}) {
  const man = JSON.parse(fs.readFileSync(path.join(dir, 'clips.json'), 'utf8'));
  const errs = validate(read('schemas/asr-clips.schema.json'), man).map(e => 'clips.json ' + e);
  if (errs.length) throw new Error(errs.join('\n'));
  const seen = new Set(), items = [];
  man.items.forEach((it, i) => {
    const at = `items[${i}]`; // no file name in the public log: it may carry what it must not
    if (seen.has(it.file)) errs.push(`${at}: the file is listed twice`); seen.add(it.file);
    if (!it.file.startsWith(it.reader + '-')) errs.push(`${at}: the file name starts with its reader's number («${it.reader}-…»)`);
    if (files && !fs.existsSync(path.join(dir, it.file))) errs.push(`${at}: no such file in ${dir}`);
    let expected;
    try { expected = wordsOf(it.ref, corpus); } catch (e) { errs.push(`${at}: ${e.message}`); return; }
    if (!expected.length) { errs.push(`${at}: «${it.ref}» has no words`); return; }
    const mistake = it.case === 'del' || it.case === 'sub';
    if (mistake !== (it.word != null)) errs.push(`${at}: ${mistake ? `a «${it.case}» clip names the word it is on (word)` : 'only a «del» or «sub» clip names a word'}`);
    if (it.word != null && it.word > expected.length) errs.push(`${at}: word ${it.word} of ${expected.length}`);
    items.push({ file: it.file, reader: it.reader, ref: it.ref, case: it.case, k: it.word != null ? it.word - 1 : null, expected });
  });
  if (errs.length) throw new Error(errs.join('\n'));
  return { set: man.set, items };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const dir = process.argv.slice(2).find(a => !a.startsWith('--'));
  if (!dir) { console.error('usage: node tools/asr/clips.mjs <dir> [--no-files]'); process.exit(2); }
  try { process.stdout.write(JSON.stringify(readClips(dir, { files: !process.argv.includes('--no-files') }))); }
  catch (e) { console.error(e.message); process.exit(1); }
}
