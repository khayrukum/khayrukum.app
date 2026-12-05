#!/usr/bin/env node
// Fetches the audio files of the published collections into the audio folder before a build (AUD-41, LIC-23).
//
//   node tools/audio/fetch-audio.mjs [--audio-dir local-audio] [--id minshawi]
//
// A collection is fetched when permission.json allows it (a grant, or the owner's decision) and
// data/source/recitation/hosting.json (or AUDIO_BASE_<ID>) says where its files are. Each file is checked against
// the sha256 of the manifest; a file already there with the right hash is kept. Nothing is ever written to Git.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, SITE, readJson, tryJson, sha256, ok, warn, fail } from '../lib/util.mjs';

const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d; };
const audioDir = path.resolve(ROOT, opt('--audio-dir', 'local-audio'));
const only = opt('--id', null);
const hosting = tryJson(path.join(ROOT, 'data/source/recitation/hosting.json')) || {};
const perm = readJson(path.join(SITE, 'data/audio/permission.json'));
const aidx = readJson(path.join(SITE, 'data/audio/index.json'));

let failed = false;
for (const c of aidx.collections) {
  if (only && c.id !== only) continue;
  const p = perm.collections?.[c.id];
  if (!(p && (p.status === 'owner-decision' || (p.status === 'granted' && p.granted)))) { warn(`«${c.id}»: not published (permission.json: ${p?.status || 'none'}); nothing fetched`); continue; }
  const base = process.env['AUDIO_BASE_' + c.id.toUpperCase().replace(/[^A-Z0-9]/g, '_')] || hosting[c.id]?.base;
  if (!base) { warn(`«${c.id}»: no host recorded in hosting.json; nothing fetched`); continue; }
  const man = readJson(path.join(SITE, 'data/audio', c.manifest));
  let got = 0, kept = 0;
  for (const it of man.items) {
    const rel = it.src.replace(/^audio\//, ''); const dest = path.join(audioDir, rel);
    if (fs.existsSync(dest) && (!it.sha256 || sha256(fs.readFileSync(dest)) === it.sha256)) { kept++; continue; }
    const url = base.replace(/\/?$/, '/') + path.basename(rel);
    let buf = null;
    for (let attempt = 1; attempt <= 3 && !buf; attempt++) {
      try {
        const r = await fetch(url, { redirect: 'follow' });
        if (!r.ok) throw new Error('HTTP ' + r.status);
        const b = Buffer.from(await r.arrayBuffer());
        if (it.sha256 && sha256(b) !== it.sha256) throw new Error('sha256 differs from the manifest');
        buf = b;
      } catch (e) { if (attempt === 3) { fail(`${url}: ${e.message}`); failed = true; } else await new Promise(z => setTimeout(z, 2000 * attempt)); }
    }
    if (!buf) continue;
    fs.mkdirSync(path.dirname(dest), { recursive: true }); fs.writeFileSync(dest, buf); got++;
  }
  ok(`«${c.id}»: ${got} file(s) fetched, ${kept} already there, of ${man.items.length}`);
}
if (failed) process.exit(1);
