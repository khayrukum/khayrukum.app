// «متن تحفة الأطفال» (MTN-01…08): the whole poem as a plain book in fixed pages, with the explanation of a bayt.
// MTN-10: the page of any poem of data/poems.json — «matn/?m=<id>»; without `m`, or with one it does not know, the Tuhfa.
import { S } from '../core/strings.ar.js';
import { M } from '../core/strings.matn.ar.js';
import { SR } from '../core/strings.range.ar.js';
import { esc, n } from '../core/fmt.js';
import { joinPauses } from '../core/refs.js';
import { loadPoems, loadPoem, loadPoemSharh, loadMeta } from '../core/load.js';
import { config } from '../core/base.js';
import { audioIndex } from '../core/audio-cache.js';
import * as store from '../core/store.js';
import * as ui from '../core/ui.js';
import { immBars, swipeHint, sign } from '../core/imm.js';
import * as platform from '../core/platform.js';
import { paginate, pageOfBayt, typeSize, noted } from '../core/matn-logic.js';
import { go as to } from '../core/go.js';

const WIDE = '(min-width:47.5em),(min-aspect-ratio:11/10)';
const P = SR.poem || SR;

(async () => {
  // a list or a text that did not arrive: the usual words and a way to try again, at the same address (NFR-FEEL: no dead end)
  const Q = new URLSearchParams(location.search), poems = await loadPoems().catch(() => null);
  const pm = poems?.find(x => x.id === Q.get('m')) || poems?.find(x => x.id === 'tuhfa');
  // the Tuhfa's address and its saved place are what they have always been; another poem has its own (MTN-10)
  const own = pm ? pm.id !== 'tuhfa' : Q.has('m'), KEY = own ? 'ui:matn:' + pm?.id : 'ui:matn';
  await ui.initPage({ notes: pm ? ['tuhfa'] : [], poem: pm?.short, keep: own ? ['m', 'b'] : ['b'] });
  const main = ui.$('#main'), T = pm && await loadPoem(pm.id).catch(() => null);
  if (!T) { main.innerHTML = `<p class="banner warn" role="alert">${esc(S.loadError)}</p><p><a class="btn" href="">${esc(S.retry)}</a></p>`; return; }
  const PT = M.titleOf(pm.title), pages = paginate(T), NP = pages.length;
  // HUB-16: «▶ الاستماع إلى …» only when this poem's recitation is in the build (the audio index names what it holds)
  const heard = !!(await config()).audio?.enabled && !!(await audioIndex().catch(() => null))?.collections.some(c => c.id === pm.id);
  document.title = PT; ui.$('#title').textContent = PT;
  const st = { p: 1, imm: false, ...((await store.get(KEY)) || {}) };
  let sel = null, sh = null, shFail = false, ems = null, picked = 0; let wasFull = false;
  const hb = +Q.get('b');
  if (T.abyat[hb]) { st.p = pageOfBayt(pages, hb); sel = hb; }
  if (!(st.p >= 1 && st.p <= NP)) st.p = 1;
  const wide = () => matchMedia(WIDE).matches;
  const chOf = p => { const r = pages[p - 1].find(x => x[0] === 'b'); return T.chapters.find(c => r[1] >= c.from && r[1] <= c.to); };
  const pending = b => T.review?.[b] && T.review[b] !== 'verified';

  // DATA-17: what is under review is said above the text, drawn with it (no tap needed, nothing moves): the whole poem,
  // or the abyat by number
  const pend = Object.keys(T.abyat).filter(pending).map(Number);
  // the numbers as runs («١–٥٧، ٥٩»); more than three runs: how many, so the line stays short. Classes that wrap.
  const runs = []; for (const b of pend) { const r = runs.at(-1); if (r && r[1] === b - 1) r[1] = b; else runs.push([b, b]); }
  const mark = pend.length ? `<p class="muted small center" id="mtRev">${esc(pend.length === Object.keys(T.abyat).length ? M.pendingAll : runs.length > 3 ? M.pendingCount(n(pend.length)) : M.pendingSome(runs.map(([a, b]) => n(a) + (b > a ? M.dash + n(b) : '')).join(M.listSep)))}</p>` : '';
  main.innerHTML = `<div class="field"><select id="mtCh" aria-label="${esc(M.chapter)}">${T.chapters.map(c => `<option value="${c.n}">${esc(M.chOpt(n(c.n), c.name))}</option>`).join('')}</select></div>${mark}
    <div class="mt-sp" id="mtSp"></div>
    <div class="row mt-nav"><button type="button" class="btn quiet" id="mtPrev"></button><span class="muted" id="mtInfo" aria-live="polite"></span><button type="button" class="btn quiet" id="mtFull"></button><button type="button" class="btn quiet" id="mtNext"></button></div>
    <nav class="go row" aria-label="${esc(S.go.label)}">${pm.exam ? `<a class="btn small" href="${to.poem(pm.id).test()}">${esc(M.goTest(pm.short))}</a>` : ''}${heard ? `<a class="btn small" href="${to.poem(pm.id).listen()}" data-k="listen">${esc(M.goListen(pm.short))}</a>` : ''}</nav>
    <div id="mtSh"></div>`;
  const sp = ui.$('#mtSp'), chs = ui.$('#mtCh');
  // MSH-22: the strip's controls are signs, the same as in «المصحف»; each has its name
  const full = () => sign(ui.$('#mtFull'), st.imm ? 'i-shrink' : 'i-full', st.imm ? M.exit : M.full);
  sign(ui.$('#mtPrev'), 'i-back', M.prev); sign(ui.$('#mtNext'), 'i-fwd', M.next); full();

  const row = r => {
    if (r[0] === 't') return `<div class="mt-t"><b>${esc(pm.title)}</b><div class="muted small">${esc(pm.by)}</div></div>`;
    if (r[0] === 'h') return `<h2 class="mt-h">${esc(T.chapters[r[1] - 1].name)}</h2>`;
    const b = r[1], x = T.abyat[b], k = noted(T, b), ed = T.source?.edition?.second?.short || '';
    // LIC-34: under the bayt, the other word of the second edition, or that the bayt is that edition's (existing classes)
    const line = (k === 'a' ? [M.added(ed)] : k ? T.variants[b].map(v => M.variant(v.text, v.at, ed)) : []).map(t => `<div class="muted center" data-nb="${b}">${esc(t)}</div>`).join('');
    return `<button type="button" class="mt-b" data-b="${b}" aria-pressed="${sel === b}"><span class="no">${n(b)}</span><span class="h">${esc(x[0])}</span><i aria-hidden="true"></i><span class="h">${esc(x[1])}</span></button>${line}`;
  };
  const page = (p, alt) => `<section class="mt-pg${alt ? ' alt' : ''}" data-p="${p}" aria-label="${esc(M.page(n(p)) + M.sep + (p % 2 ? M.right : M.left))}"><div class="ph"><span>${esc(chOf(p).short || chOf(p).name)}</span><span>${esc(pm.title)}</span></div><div class="rows">${pages[p - 1].map(row).join('')}</div><div class="muted small center">${n(p)}</div></section>`;

  function sharh() {
    const box = ui.$('#mtSh'); document.body.classList.toggle('mt-sh', !!sel);   // MSH-17: the bars stay while the sharh is open
    if (!sel) { box.innerHTML = ''; return; }
    const x = sh?.abyat?.[sel], b = T.abyat[sel];
    const ex = (x?.ex || []).map(({ ref, w, note }) => { const [s, a] = ref.split(':').map(Number); return `<li><span class="qf">${esc(joinPauses(w))}</span><span class="muted small">${esc(P.exWhere(sh.meta.suras[s - 1].name, n(a)))}${M.sep}${esc(note)}</span></li>`; }).join('');
    box.innerHTML = `<section class="panel" id="mtBox"><p class="frag center">${esc(b[0])}${M.star}${esc(b[1])}</p><p class="muted small">${esc(M.bayt(n(sel)))}${pending(sel) ? M.sep + esc(S.reviewNote) : ''}${x ? M.sep + esc(S.oursNote) : ''}</p>${x ? `<p>${esc(x.m)}</p>${x.src?.length ? `<p class="muted small">${esc(S.source)}: ${x.src.map(([t, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(t)}</a>`).join(M.sep)}</p>` : ''}${ex ? `<p class="st-exh">${esc(P.examples)}</p><ul class="st-ex">${ex}</ul>` : ''}` : shFail ? `<p class="muted" role="status" id="mtNoSh">${esc(M.sharhFail)}</p>` : ''}</section>`;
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
    for (const x of ui.$$('[data-nb]', sp)) x.style.fontSize = 'max(.8em, .7rem)';   // the line under a bayt: smaller than the poem, with it at every size
    for (const b of ui.$$('.mt-b', sp)) ui.$$('.h', b).forEach((h, i) => { const r = half / (ems[b.dataset.b][i] * 1.02); h.style.fontSize = r < 1 ? (r * 100).toFixed(1) + '%' : ''; });
  }
  function render() {
    const p = st.p, r = p % 2 ? p : p - 1, l = r + 1, w = wide();
    sp.innerHTML = page(r, p !== r) + (l <= NP ? page(l, p !== l) : '');
    fit(); sharh();
    // MTN-03: the chapter picked stays in the select while a page that holds its first bayt is shown (a chapter may
    // start in the middle of a page); after a page turn, the chapter of the page's first bayt
    const pc = picked && T.chapters[picked - 1], here = pc && [p, ...(w ? [r, l] : [])].some(k => pages[k - 1]?.some(x => x[0] === 'b' && x[1] === pc.from));
    if (!here) picked = 0;
    chs.value = here ? picked : chOf(p).n;
    ui.$('#mtInfo').textContent = w && l <= NP ? M.two(n(r), n(l)) : M.oneShort(n(w ? r : p));
    ui.$('#mtPrev').disabled = (w ? r : p) <= 1; ui.$('#mtNext').disabled = (w ? l : p) >= NP;
  }
  const save = () => store.set(KEY, { p: st.p, imm: st.imm });
  const go = p => { ui.$('.swh')?.remove(); st.p = Math.max(1, Math.min(NP, p)); render(); save(); };
  const step = d => go(wide() ? (st.p % 2 ? st.p : st.p - 1) + 2 * d : st.p + d);
  ui.$('#mtNext').onclick = () => step(1); ui.$('#mtPrev').onclick = () => step(-1);
  chs.onchange = () => { picked = +chs.value; go(pageOfBayt(pages, T.chapters[picked - 1].from)); };
  sp.addEventListener('click', e => {
    const b = e.target.closest('.mt-b'); if (!b) return;
    // OFF-05b: a box that says its sharh did not come stays open on a tap of its bayt, and the sharh is asked for again
    // (the tap is the retry its words promise); any other tap selects or closes as always
    const retry = shFail && sel === +b.dataset.b;
    if (!retry) sel = sel === +b.dataset.b ? null : +b.dataset.b;
    for (const x of ui.$$('.mt-b', sp)) x.setAttribute('aria-pressed', +x.dataset.b === sel);
    if (sel && shFail) getSharh();   // asked for again on a tap, once the network may be back
    sharh(); ui.$('#mtBox')?.scrollIntoView({ behavior: ui.glide(), block: 'nearest' });
  });
  let x0 = null, y0 = 0;
  sp.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
  sp.addEventListener('touchend', e => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null; if (Math.abs(dx) > 50 && Math.abs(dx) > 1.5 * Math.abs(dy)) step(dx > 0 ? 1 : -1); }, { passive: true });
  addEventListener('keydown', e => { if (e.target.closest('select,input')) return; if (e.key === 'ArrowLeft') step(1); else if (e.key === 'ArrowRight') step(-1); });
  // MTN-07: «ملء الشاشة» is the whole screen, as «وضع العرض»: only the pages and the page buttons, and the browser's
  // own full screen where it has one
  const imm = on => { st.imm = on; document.body.classList.toggle('mt-imm', on); immBars(on, ui.$('.mt-nav'), () => { imm(false); platform.exitFullscreen(); }); full(); render(); save(); };
  ui.$('#mtFull').onclick = () => { const on = !st.imm; imm(on); if (on) platform.enterFullscreen(document.documentElement); else platform.exitFullscreen(); };
  for (const ev of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(ev, () => { if (!platform.fullscreenElement() && st.imm && wasFull) imm(false); wasFull = !!platform.fullscreenElement(); });
  let rt = 0; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(render, 120); });
  if (T.abyat[hb]) await Promise.resolve(save()).then(() => ui.dropParam('b'), () => {});   // before full screen adds its entry (MSH-18)
  if (st.imm) imm(true); else render();
  swipeHint(ui.$('.mt-nav'), M.swipe);
  const refit = () => { ems = null; fit(); }; document.fonts?.ready.then(refit); document.fonts?.addEventListener?.('loadingdone', refit);
  // OFF-05b: read as the page opens, not on the first tap — a sharh outside the precache is then on the device for the
  // next visit offline. One that could not be read says so in the box of a tapped bayt, and is asked for again.
  function getSharh() { return Promise.all([loadPoemSharh(pm.id), loadMeta()]).then(([x, meta]) => { sh = { ...x, meta }; shFail = false; sharh(); }, () => { shFail = true; sharh(); }); }
  if (pm.sharh) { getSharh(); addEventListener('online', () => { if (shFail) getSharh(); }); }
})();
