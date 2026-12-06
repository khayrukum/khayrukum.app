// «المصحف» (MSH-01…12): the Madinah mushaf page by page in the print's own page fonts, two facing pages.
import { S } from '../core/strings.ar.js';
import { MU } from '../core/strings.mushaf.ar.js';
import { H } from '../core/strings.hifz.ar.js';
import { esc, n } from '../core/fmt.js';
import { getJson, config, url } from '../core/base.js';
import { loadMeta } from '../core/content.js';
import * as store from '../core/store.js';
import * as ui from '../core/ui.js';
import * as platform from '../core/platform.js';
import { strength, today } from '../core/hifz-logic.js';
import { NP, chunkOf, juzOfPage, pageOfJuz, spreadOf, hizbOf, suraOfPage } from '../core/mushaf-logic.js';

const KEY = 'ui:mushaf', WIDE = '(min-width:47.5em),(min-aspect-ratio:11/10)';

(async () => {
  await ui.initPage({ notes: ['quran'], keep: ['p'] });
  const main = ui.$('#main'); ui.$('#app').classList.add('mt-wide');
  const cfg = await config();
  if (!cfg.mushaf?.enabled) { main.innerHTML = `<p class="panel">${esc(MU.off)}</p>`; return; }
  const [meta, idx, plan, saved] = await Promise.all([loadMeta(), getJson('data/mushaf/index.json'), store.get('plan:hifz'), store.get(KEY)]);
  const st = { p: 1, imm: false, ...(saved || {}) };
  const hp = +new URLSearchParams(location.search).get('p'); if (hp >= 1 && hp <= NP) st.p = hp;
  if (!(st.p >= 1 && st.p <= NP)) st.p = 1;
  const T = today(), wide = () => matchMedia(WIDE).matches;
  const sname = s => meta.suras[s - 1].name;
  const RUB = {}; for (const [p, li, r] of idx.rub) RUB[p + ':' + li] = r;
  let sel = null, lines = {}, turn = 0;

  main.innerHTML = `<div class="row mu-nav"><select id="muSu" aria-label="${esc(MU.sura)}">${meta.suras.map(s => `<option value="${s.n}">${esc(MU.suOpt(n(s.n), s.name))}</option>`).join('')}</select><select id="muJz" aria-label="${esc(MU.juzSel)}">${Array.from({ length: 30 }, (_, i) => `<option value="${i + 1}">${esc(MU.juz(n(i + 1)))}</option>`).join('')}</select><input id="muPg" type="number" inputmode="numeric" min="1" max="${NP}" aria-label="${esc(MU.pageSel)}"></div>
    <p class="muted small center" id="muLoad" role="status" hidden>${esc(MU.loading)}</p>
    <div class="mt-sp mu" id="muSp"></div>
    <div class="row mt-nav"><button type="button" class="btn" id="muPrev" aria-label="${esc(MU.prev)}">${MU.back}</button><span class="muted small" id="muInfo" aria-live="polite"></span><button type="button" class="btn" id="muFull">${esc(MU.full)}</button><button type="button" class="btn primary" id="muNext" aria-label="${esc(MU.next)}">${MU.fwd}</button></div>`;
  const sp = ui.$('#muSp'), $su = ui.$('#muSu'), $jz = ui.$('#muJz'), $pg = ui.$('#muPg');

  // MSH-07: the print's own font of a page and the lines of its 50 pages, each fetched once (the service worker keeps them)
  const fonts = {}, chunks = {};
  const face = (name, file) => new FontFace(name, `url(${url('assets/mushaf/' + file)})`).load().then(f => { document.fonts.add(f); });
  const font = p => (fonts[p] ||= face('qpc' + p, `p${String(p).padStart(3, '0')}.woff2`).catch(e => { delete fonts[p]; throw e; }));
  const linesOf = p => { const { file, i } = chunkOf(p); return (chunks[file] ||= getJson(file).catch(e => { delete chunks[file]; throw e; })).then(c => c[i]); };
  const fixed = Promise.all([face('qpcB', 'bsml.ttf'), face('surahs', 'surahs.ttf')]).catch(() => {});
  const ready = p => Promise.all([font(p), linesOf(p)]).then(([, l]) => l);

  const badge = p => {
    const x = plan?.pages?.[p]; if (!x || x.t === 'new') return '';
    const k = x.t === 'near' ? 'mid' : strength(x, T);
    return `<span class="mu-pl hz-${k}">${esc(x.t === 'near' ? H.track.near : H.strNow[k])}</span>`;
  };
  const rub = r => { const [h, q] = hizbOf(r); return `<span class="mu-r"><b>${MU.star}</b>${q ? esc(MU.rubShort[q]) + '<br>' : ''}${esc(MU.hizb)}<i>${n(h)}</i></span>`; };
  function line(l, p, li) {
    if (l === 0) return `<div class="mu-l mu-b">\uFB51\uFB52\uFB53</div>`;
    if (typeof l === 'number') return `<div class="mu-h"><span>${esc(MU.ayas(n(meta.suras[l - 1].ayas)))}</span><b>${esc(MU.names[l] || sname(l))}</b><span>${esc(MU.order(n(l)))}</span></div>`;
    const r = RUB[p + ':' + li];
    return `<div class="mu-l${p <= 2 ? ' c' : ''}">${r ? rub(r) : ''}${l.map(([s, a, g]) => `<span class="w${sel === s + ':' + a ? ' on' : ''}" data-v="${s}:${a}">${g}</span>`).join(' ')}</div>`;
  }
  function page(p, alt) {
    const L = lines[p], right = p % 2 === 1, [s0, a0] = meta.pages[p - 1];
    return `<section class="mt-pg ${right ? 'r' : 'l'}${alt ? ' alt' : ''}" data-p="${p}" aria-label="${esc(MU.page(n(p)) + MU.sep + MU.verse(sname(s0), n(a0), n(p)))}">
      <div class="ph"><span>${esc(sname(L ? suraOfPage(L) : s0))}</span><span>${esc(MU.juz(n(juzOfPage(meta, p))))}</span></div>
      <div class="mu-ln" data-f="qpc${p}" aria-hidden="${!!L}">${L ? L.map((l, li) => line(l, p, li)).join('') : `<p class="muted small center">${esc(MU.noFont)} <button type="button" class="btn small" data-retry>${esc(MU.retry)}</button></p>`}</div>
      <div class="muted small center">${esc(right ? MU.right : MU.left)}${MU.sep}${n(p)} ${badge(p)}</div></section>`;
  }
  // one type size for the spread: the widest line of either page fits its frame
  function fit() {
    const pages = ui.$$('.mt-pg', sp).filter(x => getComputedStyle(x).display !== 'none'); if (!pages.length) return;
    for (const pg of pages) { pg.style.setProperty('--pw', pg.getBoundingClientRect().width + 'px'); const f = ui.$('.mu-ln', pg); f.style.setProperty('--pf', f.dataset.f); }
    const box = ui.$('.mu-ln', pages[0]); let size = Math.min(box.clientHeight / 15 / 1.25, 64);
    sp.style.setProperty('--qf', size + 'px'); sp.classList.add('meas');
    let worst = 0; for (const ln of ui.$$('.mu-l', sp)) { if (!ln.offsetParent) continue; worst = Math.max(worst, ln.scrollWidth / (ln.clientWidth || 1)); }
    sp.classList.remove('meas');
    if (worst > 0.985) size = size / worst * 0.975;
    sp.style.setProperty('--qf', size + 'px');
  }
  const info = () => { const [r, l] = spreadOf(st.p), w = wide(); return w ? (l ? MU.two(n(r), n(l)) : MU.one(n(r), MU.right)) : MU.one(n(st.p), st.p % 2 ? MU.right : MU.left); };
  async function render() {
    const p = st.p, [r, l] = spreadOf(p), my = ++turn, ld = ui.$('#muLoad');
    const tm = setTimeout(() => { ld.hidden = false; }, 250), got = {};
    await Promise.all([fixed, ...[r, l].filter(Boolean).map(x => ready(x).then(L => { got[x] = L; }, () => {}))]);
    clearTimeout(tm); ld.hidden = true; if (my !== turn) return;
    lines = got;
    // the faces before and after, ready before they are turned to
    for (const x of [r - 2, r - 1, l + 1, l + 2]) if (x >= 1 && x <= NP) ready(x).catch(() => {});
    sp.innerHTML = page(r, p !== r) + (l ? page(l, p !== l) : '');
    fit();
    $su.value = lines[p] ? suraOfPage(lines[p]) : meta.pages[p - 1][0]; $jz.value = juzOfPage(meta, p); $pg.value = p;
    ui.$('#muInfo').textContent = info();
    const w = wide(); ui.$('#muPrev').disabled = (w ? r : p) <= 1; ui.$('#muNext').disabled = (w ? l || r : p) >= NP;
  }
  const save = () => store.set(KEY, { p: st.p, imm: st.imm });
  const go = p => { st.p = Math.max(1, Math.min(NP, p)); save(); return render(); };
  const step = d => go(wide() ? spreadOf(st.p)[0] + 2 * d : st.p + d);
  ui.$('#muNext').onclick = () => step(1); ui.$('#muPrev').onclick = () => step(-1);
  $su.onchange = () => go(idx.sura[$su.value - 1]);
  $jz.onchange = () => go(pageOfJuz(idx, +$jz.value));
  $pg.onchange = () => { const v = Math.round(+$pg.value); if (v >= 1 && v <= NP) go(v); else $pg.value = st.p; };
  // MSH-08: a tap on a word marks its verse on both pages and names it
  sp.addEventListener('click', e => {
    if (e.target.closest('[data-retry]')) { render(); return; }
    const w = e.target.closest('.w'); if (!w) return;
    sel = sel === w.dataset.v ? null : w.dataset.v;
    for (const x of ui.$$('.w', sp)) x.classList.toggle('on', x.dataset.v === sel);
    const [s, a] = (sel || '').split(':');
    ui.$('#muInfo').textContent = sel ? MU.verse(sname(s), n(a), n(w.closest('.mt-pg').dataset.p)) : info();
  });
  let x0 = null, y0 = 0;
  sp.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
  sp.addEventListener('touchend', e => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null; if (Math.abs(dx) > 50 && Math.abs(dx) > 1.5 * Math.abs(dy)) step(dx > 0 ? 1 : -1); }, { passive: true });
  addEventListener('keydown', e => { if (e.target.closest('select,input')) return; if (e.key === 'ArrowLeft') step(1); else if (e.key === 'ArrowRight') step(-1); });
  // MSH-09: «ملء الشاشة» is the whole screen, as «وضع العرض»
  let wasFull = false;
  const imm = on => { st.imm = on; document.body.classList.toggle('mt-imm', on); ui.$('#muFull').textContent = on ? MU.exit : MU.full; save(); return render(); };
  ui.$('#muFull').onclick = () => { const on = !st.imm; imm(on); if (on) platform.enterFullscreen(document.documentElement); else platform.exitFullscreen(); };
  for (const ev of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(ev, () => { if (!platform.fullscreenElement() && st.imm && wasFull) imm(false); wasFull = !!platform.fullscreenElement(); });
  let rt = 0; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { fit(); ui.$('#muInfo').textContent = info(); }, 120); });
  await (st.imm ? imm(true) : render());
})();
