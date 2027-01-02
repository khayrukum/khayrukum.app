// Independent Tanzil parser and reference resolver used by the test agent's integrity tests.
// Deliberately shares no code with site/assets/js/core/refs.js or tools/.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const TANZIL = process.env.TANZIL_FILE || join(ROOT, 'data/source/quran-uthmani.txt');
export const read = p => JSON.parse(readFileSync(join(ROOT, p), 'utf8'));

// ---------- independent Tanzil parser ----------
export function loadTanzil(file = TANZIL) {
  const verses = new Map(); let count = 0; let basmala = null;
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    if (!line || line.startsWith('#')) continue;
    const i = line.indexOf('|'), j = line.indexOf('|', i + 1);
    const s = +line.slice(0, i), a = +line.slice(i + 1, j); let text = line.slice(j + 1).replace(/\r$/, '');
    if (s === 1 && a === 1) basmala = text;
    // "Text with aya numbers" download: the basmala is prefixed to verse 1 of every sura except 1 and 9.
    // (95:1 and 97:1 write its first letter with the shadda of idgham)
    if (a === 1 && s !== 1 && s !== 9 && basmala) { const w = text.split(' '); w[0] = w[0].replace(/\u0651/g, ''); if (w.join(' ').startsWith(basmala + ' ')) text = text.split(' ').slice(basmala.split(' ').length).join(' '); }
    verses.set(s + ':' + a, text); count++;
  }
  return { verses, count, basmala };
}

// ---------- independent reference resolver (DATA-01), offset based ----------
const isMark = cp => (cp >= 0x06D6 && cp <= 0x06ED);
const markOnly = tok => [...tok].every(ch => isMark(ch.codePointAt(0)));
/** word spans [start,end) of a stored text; Quran: tokens made only of U+06D6–U+06ED are not words. */
function wordSpans(text, quran) {
  const out = []; const re = /[^ ]+/g; let m;
  while ((m = re.exec(text))) if (!quran || !markOnly(m[0])) out.push([m.index, m.index + m[0].length]);
  return out;
}
function pick(text, sel, quran) {
  if (sel == null) return text;
  const w = wordSpans(text, quran); let a, b, m;
  if ((m = /^(\d+)-(\d+)$/.exec(sel))) { a = +m[1]; b = +m[2]; }
  else if ((m = /^-(\d+)$/.exec(sel))) { a = w.length - +m[1] + 1; b = w.length; }
  else if ((m = /^(\d+)-$/.exec(sel))) { a = +m[1]; b = w.length; }
  else if ((m = /^(\d+)$/.exec(sel))) { a = b = +m[1]; }
  else throw new Error('selector ' + sel);
  if (!(a >= 1 && b <= w.length && a <= b)) throw new Error(`words ${a}-${b} out of 1-${w.length}`);
  return text.slice(w[a - 1][0], w[b - 1][1]); // exact substring of the stored text, by offsets
}
// the abyat of a poem other than the Tuhfa, read from its own site file (DATA-67: `m:<poem>:N…`)
const poemTexts = new Map();
export function poemAbyat(id) {
  if (!poemTexts.has(id)) { let a = null; try { a = read(`site/data/${id}/abyat.json`).abyat; } catch { /* no such poem */ } poemTexts.set(id, a); }
  return poemTexts.get(id);
}
/** The whole stored text a part's key names: a hemistich ('t:5:1', 'm:<poem>:5:1') or a Tanzil verse ('2:5'). */
export function sourceOf(key, tz, abyat, poems = poemAbyat) {
  const m = /^(?:t|m:([a-z0-9-]+)):(\d+):([12])$/.exec(key);
  return m ? (m[1] ? poems(m[1]) : abyat)?.[m[2]]?.[m[3] - 1] : tz.verses.get(key);
}
/**
 * → [{key:'2:5'|'t:5:1'|'m:<poem>:5:1', text}]. `abyat` is the Tuhfa's (a ref `t:N`); `poems(id)` gives the abyat of
 * another poem (a ref `m:<id>:N`), by default from site/data/<id>/abyat.json.
 */
export function resolve(ref, tz, abyat, poems = poemAbyat) {
  let m;
  if ((m = /^(t|m:([a-z0-9-]+)):(\d+)(?::([12]))?(?::([0-9-]+))?$/.exec(ref))) {
    const text = m[2] ? poems(m[2]) : abyat; if (!text) throw new Error('no poem ' + ref);
    const b = text[m[3]], k = `${m[1]}:${m[3]}`; if (!b) throw new Error('no bayt ' + ref);
    if (!m[4]) { if (m[5]) throw new Error('words without a hemistich ' + ref); return [{ key: `${k}:1`, text: b[0] }, { key: `${k}:2`, text: b[1] }]; }
    return [{ key: `${k}:${m[4]}`, text: pick(b[m[4] - 1], m[5], false) }];
  }
  if ((m = /^(\d+):(\d+)-(\d+)$/.exec(ref))) {
    const out = []; for (let a = +m[2]; a <= +m[3]; a++) { const v = tz.verses.get(m[1] + ':' + a); if (v == null) throw new Error('no verse ' + ref); out.push({ key: m[1] + ':' + a, text: v }); }
    return out;
  }
  if ((m = /^(\d+):(\d+)(?::([0-9-]+))?$/.exec(ref))) {
    const v = tz.verses.get(m[1] + ':' + m[2]); if (v == null) throw new Error('no verse ' + ref);
    return [{ key: m[1] + ':' + m[2], text: pick(v, m[3], true) }];
  }
  throw new Error('bad ref ' + ref);
}

// ---------- collect every reference in site/data ----------
const REF_RE = /^(?:\d+:\d+(?:-\d+)?(?::[0-9-]+)?|(?:t|m:[a-z0-9-]+):\d+(?::[12])?(?::[0-9-]+)?)$/;
export function collectRefs(node, file, path = '', out = []) {
  if (typeof node === 'string') {
    // [[q:2:5:1-2|2:6]], [[t:5:1|6:2]], [[m:<poem>:5:1|6:2]]: the parts after the first are of the same text
    for (const m of node.matchAll(/\[\[(q|t|m:[a-z0-9-]+):([^\]]+)\]\]/g)) for (const r of m[2].split('|')) out.push({ file, path: path + ' (inline)', ref: m[1] !== 'q' && !/^(t|m):/.test(r) ? m[1] + ':' + r : r });
    const key = path.split('.').pop().replace(/\[\d+\]$/, '');
    if (['ref', 'refs', 'chainFrom', 'chainTo', 'range'].includes(key) && REF_RE.test(node)) out.push({ file, path, ref: node });
  } else if (Array.isArray(node)) node.forEach((x, i) => collectRefs(x, file, `${path}[${i}]`, out));
  else if (node && typeof node === 'object') for (const [k, v] of Object.entries(node)) {
    if (k === 'override' && v && typeof v === 'object') { for (const kk of Object.keys(v)) out.push({ file, path: path + '.override', ref: `${kk}:1-${v[kk]}` }); continue; }
    collectRefs(v, file, path ? path + '.' + k : k, out);
  }
  return out;
}
function walk(dir, acc = []) { for (const f of readdirSync(dir)) { const p = join(dir, f); statSync(p).isDirectory() ? walk(p, acc) : p.endsWith('.json') && acc.push(p); } return acc; }
export function allDataRefs() {
  const out = [];
  for (const p of walk(join(ROOT, 'site/data'))) {
    if (/site\/data\/quran\/(002|meta|source)\.json$/.test(p) || /site\/data\/[a-z0-9-]+\/abyat\.json$/.test(p)) continue;
    collectRefs(JSON.parse(readFileSync(p, 'utf8')), p.slice(ROOT.length + 1), '', out);
  }
  return out;
}

