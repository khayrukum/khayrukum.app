// TST-143: where the ink of Quran text falls, measured on the pixels. An element is copied, as it is set on its page
// (classes, computed font, width, line height), onto a white sheet; its lines are drawn alternately (1, 3, 5… then
// 2, 4, 6…), and the two pictures are compared: a dark pixel in both is ink two lines share.
export const SCALE = 3;

/** In the page: copy element `i` of `sel` onto the sheet, words marked by the parity of their line. → geometry or null. */
function stage([sel, i]) {
  document.getElementById('khInk')?.remove(); document.getElementById('khInkCss')?.remove();
  const src = document.querySelectorAll(sel)[i];
  if (!src || !src.textContent.trim()) return null;
  const cs = getComputedStyle(src), css = document.createElement('style'); css.id = 'khInkCss';
  css.textContent = `#app,.stage,.banner{visibility:hidden!important}
    #khInk{position:absolute;inset-block-start:0;inset-inline-start:0;z-index:99999;background:#fff;padding:80px 12px;direction:rtl;visibility:visible!important}
    #khInk *{color:#000!important;background:transparent!important;border-color:transparent!important;box-shadow:none!important;outline:0!important;text-shadow:none!important;transition:none!important;animation:none!important;text-decoration:none!important;opacity:1!important}
    #khInk.even .kh1,#khInk.odd .kh0{visibility:hidden!important}`;
  document.head.appendChild(css);
  const host = document.createElement('div'); host.id = 'khInk';
  const el = src.cloneNode(true); el.removeAttribute('id');
  // the classes a rule needs from above the element
  const up = src.closest('.st-ex') && !src.classList.contains('st-ex') ? 'st-ex' : '';
  const wrap = document.createElement('div'); wrap.className = up; wrap.style.cssText = 'margin:0;padding:0';
  for (const k of ['font-family', 'font-size', 'font-weight', 'line-height', 'text-align']) el.style.setProperty(k, cs.getPropertyValue(k), 'important');
  const width = src.getBoundingClientRect().width;
  el.style.width = cs.display === 'inline' ? (src.closest('p,li,div')?.getBoundingClientRect().width || width) + 'px' : width + 'px';
  el.style.display = cs.display === 'inline' ? 'block' : cs.display;
  el.style.boxSizing = 'border-box'; el.style.opacity = '1';
  wrap.appendChild(el); host.appendChild(wrap); document.body.appendChild(host);
  const texts = [], walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  for (let t; (t = walk.nextNode());) texts.push(t);
  const words = [];
  for (const t of texts) {
    const f = document.createDocumentFragment();
    for (const part of t.data.split(/( +)/)) {
      if (!part.trim()) { f.appendChild(document.createTextNode(part)); continue; }
      const s = document.createElement('span'); s.textContent = part; f.appendChild(s); words.push(s);
    }
    t.replaceWith(f);
  }
  const lh = parseFloat(getComputedStyle(el).lineHeight) || parseFloat(cs.fontSize) * 1.6;
  let line = -1, last = -1e9;
  for (const w of words) {
    const r = w.getClientRects()[0]; if (!r) continue;
    const mid = r.top + r.height / 2;
    if (mid - last > lh * 0.55) { line++; last = mid; }
    w.classList.add('kh' + (line % 2));
  }
  const h = host.getBoundingClientRect(), e = el.getBoundingClientRect();
  return { lines: line + 1, lineHeight: lh, size: parseFloat(cs.fontSize), family: cs.fontFamily, clip: { x: h.left + scrollX, y: h.top + scrollY, width: h.width, height: h.height }, top: e.top - h.top, bottom: e.bottom - h.top };
}

/** In a blank page: two pictures → shared dark pixels, the least upright gap between them, and the ink's first and last row. */
async function compare([a, b]) {
  const read = async s => {
    const img = await createImageBitmap(await (await fetch('data:image/png;base64,' + s)).blob());
    const c = new OffscreenCanvas(img.width, img.height), g = c.getContext('2d'); g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, img.width, img.height).data, ink = new Uint8Array(img.width * img.height);
    for (let i = 0; i < ink.length; i++) ink[i] = d[i * 4] + d[i * 4 + 1] + d[i * 4 + 2] < 480 ? 1 : 0;
    return { ink, w: img.width, h: img.height };
  };
  const A = await read(a), B = await read(b);
  let shared = 0, gap = 1e9, first = 1e9, last = -1;
  for (let x = 0; x < A.w; x++) {
    let ya = -1e9, yb = -1e9;
    for (let y = 0; y < A.h; y++) {
      const i = y * A.w + x, p = A.ink[i], q = B.ink[i];
      if (p || q) { first = Math.min(first, y); last = Math.max(last, y); }
      if (p && q) shared++;
      if (p) { gap = Math.min(gap, y - yb); ya = y; }
      if (q) { gap = Math.min(gap, y - ya); yb = y; }
    }
  }
  return { shared, gap, first, last: last + 1 };
}

/** → { lines, shared (device px), gap (device px, null for one line), over / under: ink above / below the element's box (CSS px), past: the same, signed }. */
export async function inkOf(p, lab, sel, i = 0) {
  const g = await p.evaluate(stage, [sel, i]);
  if (!g) return null;
  const shot = async parity => {
    await p.evaluate(c => { document.getElementById('khInk').className = c; }, parity);
    return (await p.screenshot({ clip: g.clip, fullPage: true, animations: 'disabled' })).toString('base64');
  };
  const r = await lab.evaluate(compare, [await shot('even'), await shot('odd')]);
  await p.evaluate(() => { document.getElementById('khInk').remove(); document.getElementById('khInkCss').remove(); });
  return {
    lines: g.lines, lineHeight: g.lineHeight, size: g.size, family: g.family, shared: r.shared, gap: g.lines > 1 ? r.gap : null,
    over: +Math.max(0, g.top - r.first / SCALE).toFixed(1), under: +Math.max(0, r.last / SCALE - g.bottom).toFixed(1),
    // the same, signed: below zero the ink stops that far inside the box
    past: { top: g.top - r.first / SCALE, bottom: r.last / SCALE - g.bottom }, empty: r.last === 0
  };
}
