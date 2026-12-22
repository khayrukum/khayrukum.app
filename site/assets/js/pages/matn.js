// «متن تحفة الأطفال» (MTN-01…08): the whole poem as a plain book in fixed pages, with the explanation of a bayt.
import { S } from '../core/strings.ar.js';
import { M } from '../core/strings.matn.ar.js';
import { SR } from '../core/strings.range.ar.js';
import { esc, n } from '../core/fmt.js';
import { loadTuhfa, loadTuhfaSharh, loadMeta } from '../core/content.js';
import * as store from '../core/store.js';
import * as ui from '../core/ui.js';
import { immBars, swipeHint } from '../core/imm.js';
import * as platform from '../core/platform.js';
import { paginate, pageOfBayt, typeSize } from '../core/matn-logic.js';
import { go as to } from '../core/go.js';

const KEY = 'ui:matn', WIDE = '(min-width:47.5em),(min-aspect-ratio:11/10)';
const P = SR.poem || SR;

(async () => {
  await ui.initPage({ notes: ['tuhfa'], keep: ['b'] });
  const main = ui.$('#main');
  const T = await loadTuhfa(), pages = paginate(T), NP = pages.length;
  const st = { p: 1, imm: false, ...((await store.get(KEY)) || {}) };
  let sel = null, sh = null, ems = null; let wasFull = false;
  const hb = +new URLSearchParams(location.search).get('b');
  if (T.abyat[hb]) { st.p = pageOfBayt(pages, hb); sel = hb; }
  if (!(st.p >= 1 && st.p <= NP)) st.p = 1;
  const wide = () => matchMedia(WIDE).matches;
  const chOf = p => { const r = pages[p - 1].find(x => x[0] === 'b'); return T.chapters.find(c => r[1] >= c.from && r[1] <= c.to); };
  const pending = b => T.review?.[b] && T.review[b] !== 'verified';

  main.innerHTML = `<div class="field"><select id="mtCh" aria-label="${esc(M.chapter)}">${T.chapters.map(c => `<option value="${c.n}">${esc(M.chOpt(n(c.n), c.name))}</option>`).join('')}</select></div>
    <div class="mt-sp" id="mtSp"></div>
    <div class="row mt-nav"><button type="button" class="btn" id="mtPrev" aria-label="${esc(M.prev)}">${M.back}</button><span class="muted small" id="mtInfo" aria-live="polite"></span><button type="button" class="btn" id="mtFull">${esc(M.full)}</button><button type="button" class="btn primary" id="mtNext" aria-label="${esc(M.next)}">${M.fwd}</button></div>
    <nav class="go row" aria-label="${esc(S.go.label)}"><a class="btn small" href="${to.tuhfa.test()}">${esc(M.goTest)}</a><a class="btn small" href="${to.tuhfa.listen()}" data-k="listen">${esc(M.goListen)}</a></nav>
    <div id="mtSh"></div>`;
  const sp = ui.$('#mtSp'), chs = ui.$('#mtCh');

  const row = r => {
    if (r[0] === 't') return `<div class="mt-t"><b>${esc(M.title)}</b><div class="muted small">${esc(M.by)}</div></div>`;
    if (r[0] === 'h') return `<h2 class="mt-h">${esc(T.chapters[r[1] - 1].name)}</h2>`;
    const b = r[1], x = T.abyat[b];
    return `<button type="button" class="mt-b" data-b="${b}" aria-pressed="${sel === b}"><span class="no">${n(b)}</span><span class="h">${esc(x[0])}</span><i aria-hidden="true"></i><span class="h">${esc(x[1])}</span></button>`;
  };
  const page = (p, alt) => `<section class="mt-pg${alt ? ' alt' : ''}" data-p="${p}" aria-label="${esc(M.page(n(p)))}"><div class="ph"><span>${esc(chOf(p).short || chOf(p).name)}</span><span>${esc(M.title)}</span></div><div class="rows">${pages[p - 1].map(row).join('')}</div><div class="muted small center">${esc(p % 2 ? M.right : M.left)}${M.sep}${n(p)}</div></section>`;

  function sharh() {
    const box = ui.$('#mtSh'); document.body.classList.toggle('mt-sh', !!sel);   // MSH-17: the bars stay while the sharh is open
    if (!sel) { box.innerHTML = ''; return; }
    const x = sh?.abyat?.[sel], b = T.abyat[sel];
    const ex = (x?.ex || []).map(({ ref, w, note }) => { const [s, a] = ref.split(':').map(Number); return `<li><span class="qf">${esc(w)}</span><span class="muted small">${esc(P.exWhere(sh.meta.suras[s - 1].name, n(a)))}${M.sep}${esc(note)}</span></li>`; }).join('');
    box.innerHTML = `<section class="panel" id="mtBox"><p class="frag center">${esc(b[0])}${M.star}${esc(b[1])}</p><p class="muted small">${esc(M.bayt(n(sel)))}${pending(sel) ? M.sep + esc(S.reviewNote) : ''}${x ? M.sep + esc(S.oursNote) : ''}</p>${x ? `<p>${esc(x.m)}</p>${x.src?.length ? `<p class="muted small">${esc(S.source)}: ${x.src.map(([t, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(t)}</a>`).join(M.sep)}</p>` : ''}${ex ? `<p class="st-exh">${esc(P.examples)}</p><ul class="st-ex">${ex}</ul>` : ''}` : ''}</section>`;
  }

  // MTN-04: one type size for the whole poem; the few longest hemistichs are set a little smaller, so that every
  // bayt keeps the same width
  function measure() {
    // once, in one layout (not once per hemistich), and again only when a font has come in: a page turn measures nothing
    const box = document.createElement('div'); box.style.cssText = 'position:absolute;inset:0 auto auto 0;visibility:hidden;white-space:nowrap;font:100px Amiri,serif';
    const ks = Object.keys(T.abyat); box.innerHTML = ks.map(k => `<span>${esc(T.abyat[k][0])}</span><span>${esc(T.abyat[k][1])}</span>`).join('');
    const xs = [...box.children]; for (const x of xs) x.style.display = 'inline-block'; // all written, then all read
    document.body.append(box); const w = xs.map(x => x.getBoundingClientRect().width / 100); box.remove();
    ems = {}; ks.forEach((k, i) => { ems[k] = [w[2 * i], w[2 * i + 1]]; }); ems.all = w;
  }
  function fit() {
    const rows = ui.$('.mt-pg:not(.alt) .rows', sp) || ui.$('.rows', sp); if (!rows) return;
    if (!ems) measure();
    const { size, half } = typeSize(ems.all, rows.clientWidth, 3.6, Math.min(34, rows.clientHeight / 13 / 2.05));
    sp.style.setProperty('--qf', size + 'px');
    for (const b of ui.$$('.mt-b', sp)) ui.$$('.h', b).forEach((h, i) => { const r = half / (ems[b.dataset.b][i] * 1.02); h.style.fontSize = r < 1 ? (r * 100).toFixed(1) + '%' : ''; });
  }
  function render() {
    const p = st.p, r = p % 2 ? p : p - 1, l = r + 1, w = wide();
    sp.innerHTML = page(r, p !== r) + (l <= NP ? page(l, p !== l) : '');
    fit(); sharh();
    chs.value = chOf(p).n;
    ui.$('#mtInfo').textContent = w ? (l <= NP ? M.two(n(r), n(l)) : M.one(n(r), M.right)) : M.one(n(p), p % 2 ? M.right : M.left);
    ui.$('#mtPrev').disabled = (w ? r : p) <= 1; ui.$('#mtNext').disabled = (w ? l : p) >= NP;
  }
  const save = () => store.set(KEY, { p: st.p, imm: st.imm });
  const go = p => { ui.$('.swh')?.remove(); st.p = Math.max(1, Math.min(NP, p)); render(); save(); };
  const step = d => go(wide() ? (st.p % 2 ? st.p : st.p - 1) + 2 * d : st.p + d);
  ui.$('#mtNext').onclick = () => step(1); ui.$('#mtPrev').onclick = () => step(-1);
  chs.onchange = () => go(pageOfBayt(pages, T.chapters[chs.value - 1].from));
  sp.addEventListener('click', e => {
    const b = e.target.closest('.mt-b'); if (!b) return;
    sel = sel === +b.dataset.b ? null : +b.dataset.b;
    for (const x of ui.$$('.mt-b', sp)) x.setAttribute('aria-pressed', +x.dataset.b === sel);
    sharh(); ui.$('#mtBox')?.scrollIntoView({ behavior: ui.glide(), block: 'nearest' });
  });
  let x0 = null, y0 = 0;
  sp.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
  sp.addEventListener('touchend', e => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null; if (Math.abs(dx) > 50 && Math.abs(dx) > 1.5 * Math.abs(dy)) step(dx > 0 ? 1 : -1); }, { passive: true });
  addEventListener('keydown', e => { if (e.target.closest('select,input')) return; if (e.key === 'ArrowLeft') step(1); else if (e.key === 'ArrowRight') step(-1); });
  // MTN-07: «ملء الشاشة» is the whole screen, as «وضع العرض»: only the pages and the page buttons, and the browser's
  // own full screen where it has one
  const imm = on => { st.imm = on; document.body.classList.toggle('mt-imm', on); immBars(on, ui.$('.mt-nav'), null, () => { imm(false); platform.exitFullscreen(); }); ui.$('#mtFull').textContent = on ? M.exit : M.full; render(); save(); };
  ui.$('#mtFull').onclick = () => { const on = !st.imm; imm(on); if (on) platform.enterFullscreen(document.documentElement); else platform.exitFullscreen(); };
  for (const ev of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(ev, () => { if (!platform.fullscreenElement() && st.imm && wasFull) imm(false); wasFull = !!platform.fullscreenElement(); });
  let rt = 0; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(render, 120); });
  if (T.abyat[hb]) await Promise.resolve(save()).then(() => ui.dropParam('b'), () => {});   // before full screen adds its entry (MSH-18)
  if (st.imm) imm(true); else render();
  swipeHint(ui.$('.mt-nav'), M.swipe);
  const refit = () => { ems = null; fit(); }; document.fonts?.ready.then(refit); document.fonts?.addEventListener?.('loadingdone', refit);
  Promise.all([loadTuhfaSharh(), loadMeta()]).then(([x, meta]) => { sh = { ...x, meta }; sharh(); }).catch(() => {});
})();
