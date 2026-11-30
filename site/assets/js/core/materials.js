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

/** [{ id, title, type, reciter, m }] in the order of the data; `m` is null while the material has no audio in this build. */
export async function loadMaterials() {
  if (!(await enabled())) return []; // a build without audio has no audio data at all (AUD-40)
  const idx = await audioIndex(); const out = [];
  for (const c of idx.collections) {
    if (!TYPES[c.type]) continue;
    const reciter = idx.reciters.find(r => r.id === c.reciter) || null;
    const col = await collection(c.id).catch(() => null);
    let m = null;
    if (col && col.items?.length) { try { m = await TYPES[c.type].create(c, col, reciter); } catch (e) { console.error(e); } }
    out.push({ id: c.id, title: c.title, type: c.type, reciter, m });
  }
  return out;
}
