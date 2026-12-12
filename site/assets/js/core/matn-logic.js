// «متن تحفة الأطفال» (MTN-02): the poem in fixed pages, so that a bayt always stands in the same place of the same face.
export const ROWS = 13;
/** Rows are ['t'] (the title, two rows high), ['h', chapter] and ['b', bayt]; a chapter title never ends a page. */
export function paginate(T, rows = ROWS) {
  const all = [['t']];
  for (const c of T.chapters) { all.push(['h', c.n]); for (let b = c.from; b <= c.to; b++) all.push(['b', b]); }
  const pages = []; let cur = [], used = 0;
  for (const r of all) {
    const need = r[0] === 't' ? 2 : 1;
    if (used + need > rows || (r[0] === 'h' && used + 2 > rows)) { pages.push(cur); cur = []; used = 0; }
    cur.push(r); used += need;
  }
  pages.push(cur); return pages;
}
export const pageOfBayt = (pages, b) => pages.findIndex(pg => pg.some(r => r[0] === 'b' && r[1] === b)) + 1;
/** The size (in px) at which all but the few longest hemistichs fill half a row of width w; `ems` are their widths in em. */
export function typeSize(ems, w, over = 3.6, max = 26) {
  const s = [...ems].sort((a, b) => b - a), ref = s[Math.min(8, s.length - 1)];
  const size = Math.min(max, w / (2 * ref * 1.03 + over));
  return { size, half: (w / size - over) / 2 };
}
