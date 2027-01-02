// «المصحف» (MSH-07): fetch the KFGQPC page fonts (QPC v2, one font per page, 96 MB) named in tools/mushaf/qpc2.json
// from the pinned commit of github.com/zonetecde/mushaf-layout into a folder outside Git. A file already there with
// the right sha256 is kept; a fetched file with another sha256 fails the run.
//   node tools/mushaf/fetch-fonts.mjs [--dir local-mushaf] [--from <checkout of the repository>]
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const opt = (k, d) => { const i = process.argv.indexOf(k); return i >= 0 ? process.argv[i + 1] : d; };
const dir = path.resolve(ROOT, opt('--dir', 'local-mushaf')), from = opt('--from', null);
const Q = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/mushaf/qpc2.json'), 'utf8'));
const sha = b => crypto.createHash('sha256').update(b).digest('hex');
fs.mkdirSync(dir, { recursive: true });
const todo = Object.entries(Q.files).filter(([f, [, sum]]) => { const p = path.join(dir, f); return !(fs.existsSync(p) && sha(fs.readFileSync(p)) === sum); });
let done = 0, failed = 0;
async function one([f, [src, sum]]) {
  for (let i = 0; i < 4; i++) {
    try {
      const buf = from ? fs.readFileSync(path.join(from, src)) : Buffer.from(await (await fetch(`https://raw.githubusercontent.com/${Q.repo}/${Q.commit}/${src}`)).arrayBuffer());
      if (sha(buf) !== sum) throw new Error('sha256 differs');
      fs.writeFileSync(path.join(dir, f), buf); done++; return;
    } catch (e) { if (i === 3) { failed++; console.error(`${f}: ${e.message}`); } else await new Promise(r => setTimeout(r, 1500 * (i + 1))); }
  }
}
const queue = [...todo];
await Promise.all(Array.from({ length: 8 }, async () => { while (queue.length) await one(queue.shift()); }));
console.log(`page fonts: ${Object.keys(Q.files).length - todo.length} kept, ${done} fetched, ${failed} failed → ${path.relative(ROOT, dir)}`);
process.exit(failed ? 1 : 0);
