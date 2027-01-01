// REC-29: how large the models' memory has grown. ONNX Runtime makes one WebAssembly memory for its sessions; it never
// shrinks, so its size is the most it has needed. Imported before the runtime.
const all = [], Real = WebAssembly.Memory;
WebAssembly.Memory = class extends Real { constructor(d) { super(d); all.push(this); } };
export const heap = () => all.reduce((n, m) => n + m.buffer.byteLength, 0);
/** A moment on a clock that the page and its workers share (ms). */
export const clock = () => performance.timeOrigin + performance.now();
/** A file of this site, whole. → its bytes; `got` gathers the sizes */
export async function file(url, got) {
  const r = await fetch(url); if (!r.ok) throw new Error(`${url}: ${r.status}`);
  const b = new Uint8Array(await r.arrayBuffer()); if (got) got.bytes += b.length; return b;
}
