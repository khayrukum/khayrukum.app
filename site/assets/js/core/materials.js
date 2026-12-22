// Materials (MAT-01…05): everything «الاستماع والتكرار» can play by range — a Quran recitation, a poem (متن), and
// whatever is added later. The page knows nothing about verses or abyat: it talks to one adapter per material.
//
// A material comes from data: every collection of data/audio/index.json whose `type` has an adapter here is one.
// Adding a recitation or a poem of a known type needs no code; a new type needs one file in materials/ and a line below.
//
// The adapter contract (what `create(info, col, reciter)` returns) is in docs/MATERIALS.md.
import { audioIndex, collection, enabled } from './audio-cache.js';
import * as quran from './materials/quran.js';
import * as poem from './materials/poem.js';

const TYPES = { quran, poem };

/** [{ id, title, type, reciter, m, read? }] in the order of the data; `m` is null while the material has no audio in this build (`read` then gives its text, when its type can). */
export async function loadMaterials() {
  const out = [];
  // a build without audio has no audio data at all (AUD-40)
  if (await enabled()) {
    const idx = await audioIndex();
    for (const c of idx.collections) {
      if (!TYPES[c.type]) continue;
      const reciter = idx.reciters.find(r => r.id === c.reciter) || null;
      const col = await collection(c.id).catch(() => null);
      let m = null;
      if (col && col.items?.length) { try { m = await TYPES[c.type].create(c, col, reciter); } catch (e) { console.error(e); } }
      out.push({ id: c.id, title: c.title, type: c.type, reciter, short: c.short, m });
    }
    // AUD-51: with two recitations of the Quran, each chip says whose it is
    const qs = out.filter(x => x.type === 'quran' && x.m);
    if (qs.length > 1) for (const x of qs) { const who = x.short || x.reciter?.short; if (who) { x.m.title = `${x.m.title} – ${who}`; x.who = who; } }   // (`short` of a collection: a second edition of one reciter, AUD-52)
  }
  // MAT-06: what has no recitation in this build can still be read
  for (const t of Object.values(TYPES)) await t.readable?.(out);
  return out;
}
