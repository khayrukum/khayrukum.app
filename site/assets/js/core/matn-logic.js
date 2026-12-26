// «متن تحفة الأطفال» (MTN-02): the poem in fixed pages, so that a bayt always stands in the same place of the same face.
export const ROWS = 13;
/** LIC-34: a bayt with a line under it — one that is not in the text of the edition followed (`added`), or one where the
 *  second edition has another word (`variants`). → 'a' | 'v' | '' */
export const noted = (T, b) => (T.added?.[b] ? 'a' : T.variants?.[b] ? 'v' : '');
/** The rows a bayt takes on its page: itself, and a row for each line under it (one per other word; one for an added bayt). */
export const rowsOf = (T, b) => 1 + (T.added?.[b] ? 1 : T.variants?.[b]?.length || 0);
/** Rows are ['t'] (the title, two rows high), ['h', chapter] and ['b', bayt] (with a row for each line under it, `rowsOf`); a
 *  chapter title never ends a page. */
export function paginate(T, rows = ROWS) {
  // (MTN-11: the last page does not hold one or two abyat alone — it takes abyat from the end of the page before it until
  // it has three, and with them the first bayt of their chapter and its title when those were next)
  const pages = fill(T, rows), last = pages.at(-1), prev = pages.at(-2), n = () => last.filter(r => r[0] === 'b').length;
  const head = r => r[0] === 'h' || (r[0] === 'b' && T.chapters.some(c => c.from === r[1]));
  if (prev) while (prev.length > 1 && last.length < 6 && (n() < 3 || head(prev.at(-1)))) last.unshift(prev.pop());
  return pages;
}
function fill(T, rows) {
  const all = [['t']];
  for (const c of T.chapters) { all.push(['h', c.n]); for (let b = c.from; b <= c.to; b++) all.push(['b', b]); }
  const pages = []; let cur = [], used = 0;
  for (const r of all) {
    const need = r[0] === 't' ? 2 : r[0] === 'b' ? rowsOf(T, r[1]) : 1;
    // (a chapter title goes over with its first bayt, however many rows that bayt takes)
    if (used + need > rows || (r[0] === 'h' && used + 1 + rowsOf(T, T.chapters[r[1] - 1].from) > rows)) { pages.push(cur); cur = []; used = 0; }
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
