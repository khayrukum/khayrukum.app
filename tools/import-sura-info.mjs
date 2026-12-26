#!/usr/bin/env node
// «من مقاصد السورة» of «المختصر في تفسير القرآن الكريم» (مركز تفسير للدراسات القرآنية, as published on QuranEnc.com) and
// al-Biqa'i's sentence, for all 114 suras, in one file the site precaches (DATA-65, CNT-05, CNT-04, LIC-33, OFF-33).
// Reads data/source/mokhtasar/aims.json (its sha256 and version pinned in tools/lib/sura-info.mjs) and
// data/source/outlines/aims-biqai.json, checks them (114 in order, each line shipped byte for byte, no Quran bracket and
// no four Quran words in a row) and writes site/data/sura-info.json. Nothing is written when any check fails.
//
//   node tools/import-sura-info.mjs [--check] [--src <aims.json>] [--out <sura-info.json>]
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, SITE, readJson, ok, fail } from './lib/util.mjs';
import { build, fmt, PIN } from './lib/sura-info.mjs';

const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const check = process.argv.includes('--check');
const SRC = arg('--src') || path.join(ROOT, PIN.file), OUT = arg('--out') || path.join(SITE, 'data/sura-info.json');
const { errors, out } = build(fs.readFileSync(SRC), readJson(path.join(ROOT, 'data/source/outlines/aims-biqai.json')));
errors.forEach(m => fail(m));
if (!out) process.exit(1);
const text = fmt(out);
if (check) {
  if (!fs.existsSync(OUT) || fs.readFileSync(OUT, 'utf8') !== text) { fail(`${path.relative(ROOT, OUT)} is not what tools/import-sura-info.mjs writes`); process.exit(1); }
} else fs.writeFileSync(OUT, text);
ok(`sura-info: ${out.suras.length} aims of «${out.mokhtasar.work}» (${out.mokhtasar.source}, ${out.mokhtasar.version}), ${out.suras.filter(s => s.biqai).length} of al-Biqa'i ${check ? 'match the sources' : 'written'}; no Quran words in a line of «المختصر»`);
