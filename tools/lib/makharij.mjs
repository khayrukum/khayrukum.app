// DATA-70: what must hold in a poem's makharij.json beyond its schema. Returns the list of what is wrong.
// d: the file; T: the poem's abyat.json. Used by tools/validate-data.mjs and tests/unit/makharij.test.mjs.
const HAMS = '\u0641\u062d\u062b\u0647\u0634\u062e\u0635\u0633\u0643\u062a', SHIDDA = '\u0623\u062c\u062f\u0642\u0637\u0628\u0643\u062a\u0621';   // bayt 21
const ALPHABET = '\u0627\u0628\u062a\u062b\u062c\u062d\u062e\u062f\u0630\u0631\u0632\u0633\u0634\u0635\u0636\u0637\u0638\u0639\u063a\u0641\u0642\u0643\u0644\u0645\u0646\u0647\u0648\u064a\u0621';

export function checkMakharij(d, T) {
  const e = [], seen = new Set(), rest = d.shapes.rest, [W, H] = d.view;
  const inside = (x, y) => x >= 0 && x <= W && y >= 0 && y <= H;
  if (!rest) return ['no shape `rest`'];
  if (/<(?!\/?(g|path|rect|circle|text|defs|clipPath)\b)|\son\w+=|href|style=/i.test(d.art)) e.push('art: only shapes and words, no script, link or style');
  for (const k of 'tg vl lu ll lt gl jw air rg rw side s1 s2 lb tl'.split(' ')) if (!d.art.includes(`data-e="${k}"`)) e.push(`art: no part ${k}`);
  for (const [k, s] of Object.entries(d.shapes)) {
    if (s.length !== rest.length) e.push(`shape ${k}: ${s.length} points, rest has ${rest.length}`);
    if (s.some(p => p.length !== 2 || !p.every(Number.isFinite) || !inside(...p))) e.push(`shape ${k}: a point is outside the drawing`);
  }
  const ch = T.chapters.find(c => d.groups[0].abyat[0] >= c.from && d.groups[0].abyat[0] <= c.to);
  for (const g of d.groups) {
    if (seen.has(g.id)) e.push(`group ${g.id} is there twice`); seen.add(g.id);
    if (g.abyat.some(b => !ch || b < ch.from || b > ch.to)) e.push(`group ${g.id}: a bayt outside the chapter of the makharij`);
    if (g.src.some(([, u]) => !/^https:\/\/shamela\.ws\/book\/\d+\/\d+$/.test(u))) e.push(`group ${g.id}: a source that is not a Shamela page`);
    if (g.where.length > 90) e.push(`group ${g.id}: \`where\` is longer than 90 characters`);
    for (const t of [g.name, g.where, ...g.letters.flatMap(l => [l.ch, l.name])]) if (/[A-Za-z0-9]|\s{2}|^\s|\s$/.test(t)) e.push(`group ${g.id}: \u00ab${t}\u00bb`);
    for (const l of g.letters) {
      const at = `${g.id} ${l.ch}`;
      if (l.shape && !d.shapes[l.shape]) e.push(`${at}: no shape ${l.shape}`);
      if (l.ring && !inside(l.ring[0], l.ring[1])) e.push(`${at}: the ring is outside the drawing`);
      if (!l.ring && !l.side && !l.jawf) e.push(`${at}: nothing marks its makhraj`);
      if (l.ch.length > 1) continue;   // (the ghunna is a sound, not a letter)
      if (l.hams !== HAMS.includes(l.ch)) e.push(`${at}: hams is ${l.hams}, against bayt 21`);
      if (!!l.stop !== SHIDDA.includes(l.ch)) e.push(`${at}: shidda is ${!!l.stop}, against bayt 21`);
    }
  }
  const has = d.groups.flatMap(g => g.letters.map(l => l.ch));
  for (const c of ALPHABET) if (!has.includes(c)) e.push(`no letter ${c}`);
  if (ch) for (let b = ch.from + 1; b <= ch.to; b++) if (!d.groups.some(g => g.abyat.includes(b))) e.push(`bayt ${b} has no makhraj`);
  return e;
}
