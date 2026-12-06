// «المصحف» (MSH): where things are in the 604 pages of the Madinah mushaf (the newer print, `meta.json` pages).
export const NP = 604, CHUNK = 50;
/** The data file a page's lines are in (data/mushaf/lNN.json holds 50 pages) and its place in it. */
export const chunkOf = p => ({ file: `data/mushaf/l${String(Math.ceil(p / CHUNK)).padStart(2, '0')}.json`, i: (p - 1) % CHUNK });
const key = ([s, a]) => s * 1000 + a;
/** The juz' named at the head of a page: the one its last verse is in (page 121 opens juz' 7 at its fifth verse). */
export function juzOfPage(meta, p) {
  const v = p < NP ? key(meta.pages[p]) : Infinity; let r = 0;
  for (const x of meta.rubs) if (key([x.sura, x.aya]) < v) r = x.n;
  return Math.max(1, Math.ceil(r / 8));
}
/** The first page of a juz': the page its first rub' is on (idx.rub rows are [page, line, rub']). */
export const pageOfJuz = (idx, j) => idx.rub.find(x => x[2] === (j - 1) * 8 + 1)[0];
/** The spread a page is in: the odd page on the right, as the print is bound. */
export const spreadOf = p => { const r = p % 2 ? p : p - 1; return [r, r + 1 <= NP ? r + 1 : 0]; };
/** A rub' number as [hizb, quarter 0–3]. */
export const hizbOf = r => [Math.ceil(r / 4), (r - 1) % 4];
/** The first sura that has a word on the page (the page head names it). */
export const suraOfPage = lines => { for (const l of lines) if (Array.isArray(l) && l.length) return l[0][0]; return 1; };
