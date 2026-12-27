// MTN-14, CNT-07: the makhraj of a letter as a moving side view of the mouth (ours, a schematic drawing). The poses are
// data (data/<poem>/makharij.json, DATA-70), and so is the still part of the picture (`art`); nothing here names a letter. No voicing is drawn: the dots are the breath,
// many with a letter of hams and few with one of jahr, as the sharh of bayt 21 says.
import { esc } from './fmt.js';

const NS = 'http://www.w3.org/2000/svg', D = 5200, NB = 16;
const f = x => x.toFixed(1), mix = (a, b, m) => a + (b - a) * m;
const ease = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
// the roof of the mouth: its height at x (the velum's part as it stands when raised)
const ROOF = [[96, 134], [104, 122], [112, 113], [122, 106], [135, 99], [150, 93], [180, 85.5], [215, 84], [245, 90], [275, 98], [300, 106], [326, 112]];
const roof = x => { let i = 1; while (i < ROOF.length - 1 && ROOF[i][0] < x) i++; const [a, b] = [ROOF[i - 1], ROOF[i]]; return mix(a[1], b[1], Math.max(0, Math.min(1, (x - a[0]) / (b[0] - a[0])))); };
const smooth = p => { const n = p.length; let d = `M${f(p[0][0])} ${f(p[0][1])}`; for (let i = 0; i < n; i++) { const a = p[(i + n - 1) % n], b = p[i], c = p[(i + 1) % n], e = p[(i + 2) % n]; d += 'C' + [b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (e[0] - b[0]) / 6, c[1] - (e[1] - b[1]) / 6, c[0], c[1]].map(f).join(' '); } return d + 'Z'; };
const VUP = [265, 72, 295, 84, 327, 92, 327, 112, 300, 108, 275, 98, 240, 88], VDN = [262, 74, 290, 92, 299, 148, 288, 160, 276, 126, 260, 100, 240, 88];

export function mount(box, { art, shapes, groups, t, still, h }) {
  // several makharij: one picks the makhraj, then its letters (bayt 9); a bayt's own letters stand in one row
  const all = groups.length > 6, flat = gs => gs.flatMap(g => g.letters.map(l => ({ ...l, where: g.where })));
  let letters = flat(all ? [groups[0]] : groups), L = letters[0], at = 0, last = 0, raf = 0, want = !still, seen = true;
  const chips = () => letters.map((l, i) => `<button type="button" class="chip" data-i="${i}" aria-label="${esc(l.name)}" aria-pressed="${i === 0}">${esc(l.ch)}</button>`).join('');
  // the controls stand under the drawing, or beside it where there is room (a phone held sideways)
  box.innerHTML = `<div data-s="display:flex;flex-wrap:wrap;gap:.6rem"><svg viewBox="0 0 380 384" role="img" data-e="svg" data-s="block-size:${h};max-inline-size:100%;margin-inline:auto;direction:ltr">${art}</svg><div class="stack" data-s="flex:1 1 15rem;min-inline-size:0">${all ? `<select aria-label="${esc(t.group)}" data-e="gr">${groups.map((g, i) => `<option value="${i}">${esc(g.name)}</option>`).join('')}</select>` : ''}<div class="row" data-s="flex-wrap:nowrap"><button type="button" class="btn small" data-e="pp" data-s="flex:none;min-block-size:2.75rem;min-inline-size:4.25rem;padding-inline:.4rem"></button><div class="chips scroll" role="group" aria-label="${esc(t.letters)}" data-e="ch" data-s="min-inline-size:0">${chips()}</div></div><p class="small" data-e="cap" aria-live="polite" data-s="margin:0;min-block-size:5.4em;line-height:1.8"></p></div></div><p class="muted small" data-s="margin:0">${esc(t.ours)}</p>`;
  const el = {}; for (const x of box.querySelectorAll('[data-e]')) el[x.dataset.e] = x;
  for (const x of box.querySelectorAll('[data-s]')) x.style.cssText = x.dataset.s;   // (the site's policy lets no style attribute through)
  for (let i = 0; i < NB; i++) { const c = document.createElementNS(NS, 'circle'); c.setAttribute('r', 3); el.air.append(c); }
  const pose = () => ({ lip: [0, 0, 0, 0], jaw: 0, n: 0, ring: [], ...L, air: L.hams ? NB : 6, t: shapes[L.shape || 'rest'] });
  let g = pose();
  function draw() {
    const u = (at % D) / D, stop = g.stop, m = ease((u - .06) / .2) * (1 - ease((u - (stop ? .6 : .82)) / (stop ? .1 : .14)));
    const hold = ease((u - .2) / .06) * (1 - ease((u - .84) / .06)), lit = ease((u - .16) / .06) * (1 - ease((u - (stop ? .62 : .84)) / .06));
    const p = shapes.rest.map((r, i) => [mix(r[0], g.t[i][0], m), mix(r[1], g.t[i][1], m)]);
    if (g.trill) { const z = Math.max(0, Math.sin(at / 70)) * 5 * lit; p[0][1] += z; p[1][1] += z; }
    el.tg.setAttribute('d', smooth(p));
    const v = VUP.map((x, i) => mix(x, VDN[i], g.n * m)).map(f);
    el.vl.setAttribute('d', `M236 66C${v.slice(0, 6).join(' ')}L${v.slice(6, 8).join(' ')}C${v.slice(8).join(' ')}L236 88Z`);
    const [ux, uy, lx, ly] = g.lip.map(x => x * m);
    el.lu.setAttribute('transform', `translate(${f(ux)} ${f(uy)})`); el.ll.setAttribute('transform', `translate(${f(lx)} ${f(ly)})`); el.lt.setAttribute('transform', `translate(0 ${f(g.jaw * m)})`);
    // the two folds of the larynx: they only close (hamza) or stay apart; no voicing is claimed
    const o = mix(9, g.glot ?? 9, m); el.gl.setAttribute('visibility', g.glot == null ? 'hidden' : 'visible'); [...el.gl.children].forEach((x, i) => x.setAttribute('d', i ? `M321 322L${f(304 + o)} 318` : `M287 322L${f(304 - o)} 318`));
    // the breath's way: up the throat, then between the tongue and the roof (or behind the velum, through the nose)
    const a = [[304, 352], [304, 318], [(p[8][0] + 326) / 2 + 6, 286], [(p[7][0] + 326) / 2, p[7][1]]];
    let cut = 1;
    if (g.n) a.push([314, 150], [308, 92], [270, 68], [200, 56], [130, 72], [90, 98], [72, 106], [54, 122], [14, 134]);
    else {
      a.push([(p[6][0] + 316) / 2, (p[6][1] + 124) / 2]);
      for (let i = 5; i > 0; i--) a.push([p[i][0], (p[i][1] + roof(p[i][0])) / 2]);
      const y = 176 + (g.exit || 0) * m; a.push([88, y], [64, y + 1], [42, y + 2], [12, y + 3]);
    }
    const s = [0]; for (let i = 1; i < a.length; i++) s.push(s[i - 1] + Math.hypot(a[i][0] - a[i - 1][0], a[i][1] - a[i - 1][1]));
    const len = s.at(-1);
    if (stop && u < .6) { let d = 1e9; a.forEach((q, i) => { const e = Math.hypot(q[0] - g.ring[0], q[1] - g.ring[1]); if (e < d) { d = e; cut = (s[i] - 8) / len; } }); }
    [...el.air.children].forEach((c, i) => {
      let k = (i / g.air + at / 2600) % 1; const on = i < g.air && k < cut;
      const q = k * len; let j = 1; while (s[j] < q) j++; const w = (q - s[j - 1]) / (s[j] - s[j - 1]);
      c.setAttribute('cx', f(mix(a[j - 1][0], a[j][0], w))); c.setAttribute('cy', f(mix(a[j - 1][1], a[j][1], w))); c.setAttribute('opacity', on ? f(hold) : 0);
    });
    for (const [c, d] of [[el.rg, 0], [el.rw, 2]]) { c.setAttribute('cx', g.ring[0] || 190); c.setAttribute('cy', g.ring[1] || 190); c.setAttribute('r', f((g.ring[2] || 13) + d + Math.sin(at / 220))); c.setAttribute('opacity', g.ring.length ? f(lit) : 0); }
    el.jw.setAttribute('opacity', g.jawf ? f(lit) : 0);
    el.side.setAttribute('visibility', g.side ? 'visible' : 'hidden');
    if (g.side) { el.s1.setAttribute('d', g.side[0]); el.s2.setAttribute('d', g.side[1]); const c = Math.floor(at / D) % 2; el.s1.setAttribute('opacity', g.one && !c ? 0 : f(lit)); el.s2.setAttribute('opacity', g.one && c ? 0 : f(lit));   // `one`: either edge in turn, the left (below) first
      }
  }
  const HOLD = D * .45;   // the still picture: the letter's pose
  const tick = now => { at += Math.min(50, now - last); last = now; draw(); raf = requestAnimationFrame(tick); };
  const run = () => { const on = want && seen && !document.hidden; if (on && !raf) { last = performance.now(); raf = requestAnimationFrame(tick); } else if (!on && raf) { cancelAnimationFrame(raf); raf = 0; } };
  const say = () => { el.cap.textContent = t.cap(L); el.svg.setAttribute('aria-label', t.alt(L.name)); };
  const show = i => {
    L = letters[i]; g = pose(); at = want ? 0 : HOLD; draw(); say();
    [...el.ch.children].forEach((c, k) => c.setAttribute('aria-pressed', k === i));
  };
  const play = on => { if (on && at === HOLD) at = 0; want = on;   // (from the still picture the movement begins at once)
    el.pp.textContent = on ? t.pause : t.play; run(); };
  el.pp.onclick = () => play(!want);
  el.ch.onclick = e => { const c = e.target.closest('[data-i]'); if (c) show(+c.dataset.i); };
  if (el.gr) el.gr.onchange = () => { letters = flat([groups[+el.gr.value]]); el.ch.innerHTML = chips(); show(0); };
  // it rests while it is not seen: the page hidden, or the drawing scrolled away
  const io = new IntersectionObserver(x => { seen = x.at(-1).isIntersecting; run(); }); io.observe(el.svg);
  document.addEventListener('visibilitychange', run);
  // the labels keep a readable size on the screen; where the drawing is too small for them they are left out
  const ro = new ResizeObserver(() => { const k = el.svg.getBoundingClientRect().height / 384; for (const x of [el.lb, el.tl]) { x.setAttribute('font-size', f(12 / (k || 1))); x.setAttribute('display', k < .5 ? 'none' : 'inline'); } }); ro.observe(el.svg);
  show(0); play(want);
  return () => { want = false; run(); io.disconnect(); ro.disconnect(); document.removeEventListener('visibilitychange', run); };
}
