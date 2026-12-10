// «المصحف» (MSH-01…12): the Madinah mushaf page by page in the print's own page fonts, two facing pages.
import { S } from '../core/strings.ar.js';
import { MU } from '../core/strings.mushaf.ar.js';
import { H } from '../core/strings.hifz.ar.js';
import { esc, n } from '../core/fmt.js';
import { getJson, config, url } from '../core/base.js';
import { loadMeta, loadWordParts, loadWords, loadTafsir } from '../core/content.js';
import * as store from '../core/store.js';
import * as ui from '../core/ui.js';
import * as platform from '../core/platform.js';
import * as audio from '../core/audio.js';
import { session } from '../core/audio-session.js';
import { collectionsOfType } from '../core/audio-cache.js';
import * as R from '../core/range-logic.js';
import { strength, today } from '../core/hifz-logic.js';
import { NP, chunkOf, juzOfPage, pageOfJuz, spreadOf, hizbOf, suraOfPage } from '../core/mushaf-logic.js';

// read before the address is made canonical (IA-01)
const QUERY = new URLSearchParams(location.search);
const KEY = 'ui:mushaf', WIDE = '(min-width:47.5em),(min-aspect-ratio:11/10)';

(async () => {
  await ui.initPage({ notes: ['quran'], keep: ['p'] });
  const main = ui.$('#main'); ui.$('#app').classList.add('mt-wide');
  const cfg = await config();
  if (!cfg.mushaf?.enabled) { main.innerHTML = `<p class="panel">${esc(MU.off)}</p>`; return; }
  const [meta, idx, plan, saved] = await Promise.all([loadMeta(), getJson('data/mushaf/index.json'), store.get('plan:hifz'), store.get(KEY)]);
  const st = { p: 1, imm: false, ...(saved || {}) };
  const hp = +QUERY.get('p'); if (hp >= 1 && hp <= NP) st.p = hp;
  if (!(st.p >= 1 && st.p <= NP)) st.p = 1;
  const T = today(), wide = () => matchMedia(WIDE).matches;
  const sname = s => meta.suras[s - 1].name;
  const RUB = {}; for (const [p, li, r] of idx.rub) RUB[p + ':' + li] = r;
  let sel = null, now = null, nowW = -1, lines = {}, turn = 0;

  main.innerHTML = `<div class="row mu-nav"><select id="muSu" aria-label="${esc(MU.sura)}">${meta.suras.map(s => `<option value="${s.n}">${esc(MU.suOpt(n(s.n), s.name))}</option>`).join('')}</select><select id="muJz" aria-label="${esc(MU.juzSel)}">${Array.from({ length: 30 }, (_, i) => `<option value="${i + 1}">${esc(MU.juz(n(i + 1)))}</option>`).join('')}</select><input id="muPg" type="number" inputmode="numeric" min="1" max="${NP}" aria-label="${esc(MU.pageSel)}"></div>
    <p class="muted small center" id="muLoad" role="status" hidden>${esc(MU.loading)}</p>
    <div class="mt-sp mu" id="muSp"></div>
    <div id="muTaf" class="mu-taf" hidden></div>
    <div class="row mt-nav"><button type="button" class="btn" id="muPrev" aria-label="${esc(MU.prev)}">${MU.back}</button><span class="muted small" id="muInfo" aria-live="polite"></span><button type="button" class="btn" id="muPlay" hidden></button><button type="button" class="btn" id="muFull">${esc(MU.full)}</button><button type="button" class="btn primary" id="muNext" aria-label="${esc(MU.next)}">${MU.fwd}</button></div>`;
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
  // MSH-14: a word's number in its verse; an item of the print that stands for two words (four in the whole print) covers both
  let count = {};
  const heard = (i, c) => i <= nowW && nowW < i + c;
  function line(l, p, li) {
    if (l === 0) return `<div class="mu-l mu-b">\uFB51\uFB52\uFB53</div>`;
    if (typeof l === 'number') return `<div class="mu-h"><span>${esc(MU.ayas(n(meta.suras[l - 1].ayas)))}</span><b>${esc(MU.names[l] || sname(l))}</b><span>${esc(MU.order(n(l)))}</span></div>`;
    const r = RUB[p + ':' + li];
    return `<div class="mu-l${p <= 2 ? ' c' : ''}">${r ? rub(r) : ''}${l.map(([s, a, g, c = 1]) => { const k = s + ':' + a, i = (count[k] || 0) + 1; count[k] = i + c - 1; return `<span class="w${sel === k ? ' on' : ''}${now === k ? ' hr' + (heard(i, c) ? ' hw' : '') : ''}" data-v="${k}" data-i="${i}"${c > 1 ? ` data-n="${c}"` : ''}>${g}</span>`; }).join(' ')}</div>`;
  }
  function page(p, alt) {
    const L = lines[p], right = p % 2 === 1, [s0, a0] = meta.pages[p - 1];
    count = {}; // MSH-14: a word's number in its verse (every page of this print ends with a verse)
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
    pick(sel === w.dataset.v ? null : w.dataset.v, w);
  });
  // MSH-15: the marked verse's tafsir (التفسير الميسر, as imported) in a sheet at the foot of the screen; the page
  // gets room under it, so the verse tapped is never left behind the sheet
  const $taf = ui.$('#muTaf');
  function pick(v, w) {
    sel = v; for (const x of ui.$$('.w', sp)) x.classList.toggle('on', x.dataset.v === sel);
    const [s, a] = (sel || '').split(':');
    ui.$('#muInfo').textContent = sel ? MU.verse(sname(s), n(a), n(w.closest('.mt-pg').dataset.p)) : info();
    $taf.hidden = !sel; document.body.classList.toggle('mu-open', !!sel); if (!sel) return;
    const draw = (text, cls = '') => { if (sel !== v) return; $taf.innerHTML = `<div class="row"><b>${esc(MU.tafOf(sname(s), n(a)))}</b><button type="button" class="btn small" id="muTafX" aria-label="${esc(MU.tafClose)}">${MU.x}</button></div><p class="${cls}">${esc(text)}</p><p class="muted small">${esc(MU.tafBy)}</p>`; };
    draw(MU.tafLoading, 'muted');
    loadTafsir(+s).then(t => draw(t.ayat[a - 1] || MU.tafNone, t.ayat[a - 1] ? '' : 'muted'), () => draw(MU.tafFail, 'muted'));
    $taf.scrollTop = 0; w.scrollIntoView({ block: 'nearest', behavior: ui.glide() });
  }
  $taf.addEventListener('click', e => { if (e.target.closest('#muTafX')) pick(null); });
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

  // MSH-13: the recitation on the page. One tap plays the range handed over by the listening page (?from&to&at&loop,
  // from the verse it was at), else the shown face or faces, from the marked verse if one is marked. The verse being
  // heard is tinted and its page is turned to.
  const col = (await collectionsOfType('quran').catch(() => []))[0]; if (!col) return;
  const ridx = R.buildIndex(col), $play = ui.$('#muPlay'), Q = QUERY;
  const vk = k => { const m = /^(\d+):(\d+)$/.exec(k || ''); return m && meta.suras[+m[1] - 1]?.ayas >= +m[2] && +m[2] >= 1 ? [+m[1], +m[2]] : null; };
  let given = vk(Q.get('from')) && vk(Q.get('to')) ? { from: vk(Q.get('from')), to: vk(Q.get('to')), at: vk(Q.get('at')), loop: Q.get('loop') === '1' } : null;
  const cmp = (a, b) => a[0] - b[0] || a[1] - b[1];
  const pageOf = v => { let p = 1; meta.pages.forEach((x, i) => { if (cmp(x, v) <= 0) p = i + 1; }); return p; };
  const lastOf = p => { if (p >= NP) return [114, meta.suras[113].ayas]; const [s, a] = meta.pages[p]; return a > 1 ? [s, a - 1] : [s - 1, meta.suras[s - 2].ayas]; };
  const label = e => MU.verse(sname(e.sura), n(e.aya), n(pageOf([e.sura, e.aya])));
  let clips = [], items = [];
  const mine = s => !!s.item && items.includes(s.item);
  audio.useSession(session); store.get('ui:tail').then(v => audio.setTail(v)).catch(() => {});
  const btn = () => { const s = audio.state(), on = mine(s) && s.playing; $play.textContent = on ? MU.pauseT : given ? MU.resumeT : MU.playT; $play.setAttribute('aria-label', on ? MU.pause : MU.play); $play.classList.toggle('primary', !!given && !on); };
  $play.hidden = false; btn();
  if (given?.at) { sel = given.at.join(':'); go(pageOf(given.at)); }
  function start() {
    let from, to, at, loop = false;
    if (given) ({ from, to, at, loop } = given);
    else {
      const [r, l] = spreadOf(st.p), faces = wide() ? [r, l || r] : [st.p, st.p], sv = vk(sel);
      from = meta.pages[faces[0] - 1]; to = lastOf(faces[1]);
      at = sv && cmp(sv, from) >= 0 && cmp(sv, to) <= 0 ? sv : from;
    }
    given = null;
    clips = R.buildClips(meta, ridx, from, to);
    if (!clips.length) { ui.toast(MU.noRec); btn(); return; }
    items = clips.map((c, i) => ({ key: 'mushaf:' + i, it: c.part.it, start: c.start, end: c.end, title: label(c.first), artist: MU.artist, album: MU.album }));
    let i = 0, t = 0;
    if (at) clips.forEach((c, k) => { const e = c.entries.find(x => x.sura === at[0] && x.aya === at[1]); if (e) { i = k; t = Math.max(0, e.s - 0.1 - c.start); } });
    audio.setLoop(loop); audio.playSequence(items, { start: i, from: t });
  }
  $play.onclick = () => { const s = audio.state(); if (mine(s)) audio.toggle(); else start(); };
  // MSH-14: the word being heard, from the measured word times of the part (STG-34), as in «وضع العرض»: the last
  // word whose time has come; none before the verse's first word sounds
  const timed = new Set(await loadWordParts().catch(() => [])), wd = {};
  const wordAt = (c, k, t) => {
    const id = c.part.id; if (!timed.has(id)) return -1;
    if (!(id in wd)) { wd[id] = null; loadWords(id).then(w => { wd[id] = w; }, () => { setTimeout(() => { delete wd[id]; }, 15e3); }); } // offline: asked again later, not at every tick
    const ev = wd[id]?.[k]; let w = -1; if (!ev) return w;
    for (let i = 0; i < ev.length && (i ? ev[i] - 0.05 <= t : ev[i] + 0.05 < t); i += 2) w = ev[i + 1];
    return w;
  };
  const mark = () => { for (const x of ui.$$('.w', sp)) { const on = x.dataset.v === now; x.classList.toggle('hr', on); x.classList.toggle('hw', on && heard(+x.dataset.i, +x.dataset.n || 1)); } };
  const follow = s => {
    btn(); if (!mine(s)) { if (now) { now = null; nowW = -1; mark(); } return; }
    const e = R.entryAt(clips[s.idx], s.abs); if (!e?.sura) { if (nowW !== -1) { nowW = -1; mark(); } return; } // a basmala: no word of the verse before stays marked
    const k = e.sura + ':' + e.aya, w = wordAt(clips[s.idx], k, s.abs);
    if (k === now && w === nowW) return;
    const moved = k !== now; now = k; nowW = w; const p = pageOf([e.sura, e.aya]), [r, l] = spreadOf(st.p);
    if (moved && (wide() ? p !== r && p !== l : p !== st.p)) go(p); else mark();
    if (moved && !sel) ui.$('#muInfo').textContent = MU.nowT(label(e));
  };
  audio.on('time', follow); audio.on('change', follow);
})();
