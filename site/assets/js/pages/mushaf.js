// «المصحف» (MSH-01…12): the Madinah mushaf page by page in the print's own page fonts, two facing pages.
import { S } from '../core/strings.ar.js';
import { MU } from '../core/strings.mushaf.ar.js';
import { H } from '../core/strings.hifz.ar.js';
import { esc, n, num } from '../core/fmt.js';
import { getJson, config, url, href } from '../core/base.js';
import { loadMeta, loadWordParts, loadWords, loadTafsir } from '../core/load.js';
import * as store from '../core/store.js';
import * as ui from '../core/ui.js';
import { immBars, swipeHint, sign, word } from '../core/imm.js';
import * as platform from '../core/platform.js';
import * as audio from '../core/audio.js';
import { session } from '../core/audio-session.js';
import { quranCollection } from '../core/audio-cache.js';
import * as R from '../core/range-logic.js';
import { strength, today, rollDay, grade as planGrade, plan as planToday } from '../core/hifz-logic.js';
import { loadQuran } from '../core/load.js';
import * as rec from '../core/recite.js';
import { SREC } from '../core/strings.rec.ar.js';
import { makeIndex, session as freeSession, verses as freeVerses } from '../core/free-logic.js';
import { gradeOfPage } from '../core/recite-page.js';
import { planGrade as planEvent, makeSnap, newSession } from '../core/grading.js';
import { goRow, aboutLink } from '../core/go.js';
import { NP, chunkOf, juzOfPage, pageOfJuz, spreadOf, hizbOf, suraOfPage } from '../core/mushaf-logic.js';

// read before the address is made canonical (IA-01)
const QUERY = new URLSearchParams(location.search);
const KEY = 'ui:mushaf', WIDE = '(min-width:47.5em),(min-aspect-ratio:11/10)', SQUAT = '(min-aspect-ratio:11/10) and (max-height:31.24em)', AUTO = SQUAT + ' and (pointer:coarse)', SIDE = '(min-aspect-ratio:8/5) and (max-height:31.24em)';

(async () => {
  await ui.initPage({ notes: ['quran'], keep: ['p'] });
  const main = ui.$('#main');
  const cfg = await config();
  if (!cfg.mushaf?.enabled) { main.innerHTML = `<p class="panel">${esc(MU.off)}</p>`; return; }
  const [meta, idx, plan, saved] = await Promise.all([loadMeta(), getJson('data/mushaf/index.json'), store.get('plan:hifz'), store.get(KEY)]);
  const st = { p: 1, imm: false, ...(saved || {}) };
  const hp = +QUERY.get('p'); if (hp >= 1 && hp <= NP) st.p = hp;
  if (!(st.p >= 1 && st.p <= NP)) st.p = 1;
  const T = today(), wide = () => matchMedia(WIDE).matches;
  // MSH-21 (owner 2026-12-26, 19:24: «هو فعلا خارج ملء الشاشة مش يوزر فريندلي اوي»): a phone held sideways is always in
  // the layout of «ملء الشاشة». The layout follows the phone; `st.imm` stays what the reader chose upright.
  const auto = () => matchMedia(AUTO).matches, full = () => st.imm || auto();
  const sname = s => meta.suras[s - 1].name;
  const RUB = {}; for (const [p, li, r] of idx.rub) RUB[p + ':' + li] = r;
  let sel = null, now = null, nowW = -1, nowT = false, lines = {}, turn = 0, free = null;

  main.innerHTML = `<div class="row mu-nav"><select id="muSu" aria-label="${esc(MU.sura)}">${meta.suras.map(s => `<option value="${s.n}">${esc(MU.suOpt(n(s.n), s.name))}</option>`).join('')}</select><select id="muJz" aria-label="${esc(MU.juzSel)}">${Array.from({ length: 30 }, (_, i) => `<option value="${i + 1}">${esc(MU.juz(n(i + 1)))}</option>`).join('')}</select><input id="muPg" type="text" inputmode="numeric" maxlength="3" aria-label="${esc(MU.pageSel)}"></div>
    <p class="muted small center" id="muLoad" role="status" hidden>${esc(MU.loading)}</p>
    <div class="mt-sp mu" id="muSp"></div>
    <div id="muTaf" class="mu-taf" role="region" aria-label="${esc(MU.tafTitle)}" hidden></div>
    <nav id="muGo"></nav>
    <div class="row mt-nav"><a class="btn quiet" id="muHome" href="${href('')}" hidden></a><button type="button" class="btn quiet" id="muPrev"></button><span class="muted" id="muFrS" role="status"></span><span class="muted" id="muInfo" aria-live="polite"></span><div class="meter" id="muFrM" hidden><span id="muFrL"></span></div><button type="button" class="btn quiet small" id="muFree" hidden></button><button type="button" class="btn quiet" id="muPlay" hidden></button><button type="button" class="btn quiet" id="muFull"></button><button type="button" class="btn quiet" id="muNext"></button></div>`;
  const sp = ui.$('#muSp'), $su = ui.$('#muSu'), $jz = ui.$('#muJz'), $pg = ui.$('#muPg');
  // MSH-22 (owner 2026-12-26, 19:26: «و الزراير كبيرة و فوق و تحت»; 20:07: «ممكن بالايكونز برضه»): the controls are
  // signs, each with its name; the same sign means the same thing in the strip and beside the pages
  sign(ui.$('#muHome'), 'i-home', S.titles.hub); sign(ui.$('#muPrev'), 'i-back', MU.prev); sign(ui.$('#muNext'), 'i-fwd', MU.next); sign(ui.$('#muFree'), 'i-mic', MU.free);
  document.body.classList.toggle('mt-imm', full()); room();   // (the faces' place has its box before they come, NFR-FEEL-03)

  // MSH-07: the print's own font of a page and the lines of its 50 pages, each fetched once (the service worker keeps them)
  const fonts = {}, chunks = {};
  const face = (name, file) => new FontFace(name, `url(${url('assets/mushaf/' + file)})`).load().then(f => { document.fonts.add(f); });
  const font = p => (fonts[p] ||= face('qpc' + p, `p${String(p).padStart(3, '0')}.woff2`).catch(e => { delete fonts[p]; throw e; }));
  const linesOf = p => { const { file, i } = chunkOf(p); return (chunks[file] ||= getJson(file).catch(e => { delete chunks[file]; throw e; })).then(c => c[i]); };
  const fixed = Promise.all([face('qpcB', 'bsml.ttf'), face('surahs', 'surahs.ttf')]).catch(() => {});
  const ready = p => Promise.all([font(p), linesOf(p)]).then(([, l]) => l);

  // MSH-10 (owner 2026-12-26, 23:11: «يحتاج اليك دي مقسومة اتنين .. خليها ايكونات احسن بدل الكلام»): the mark of the
  // map's legend («خطة الحفظ», PLN-14), full, half or low — never words that break; its name is said and shown on hover
  const badge = p => {
    const x = plan?.pages?.[p]; if (!x || x.t === 'new') return '';
    const k = x.t === 'near' ? 'near' : strength(x, T), t = esc(x.t === 'near' ? H.track.near : H.strNow[k]);
    return `<span class="mu-pl hz-${k}" role="img" aria-label="${t}" title="${t}"></span>`;
  };
  const rubName = r => { const [h, q] = hizbOf(r); return MU.rubName(q, n(h)); };
  const rub = r => { const [h, q] = hizbOf(r); return `<span class="mu-r" title="${esc(rubName(r))}"><b>${MU.star}</b><span>${esc(q ? MU.rubShort[q] : MU.hizb)}</span><i>${esc(q ? MU.hizb + ' ' : '')}${n(h)}</i></span>`; };
  // MSH-14: a word's number in its verse; an item of the print that stands for two words (four in the whole print) covers both
  let count = {};
  const heard = (i, c) => i <= nowW && nowW < i + c;
  // FRE-03: the mark of a word in «التسميع الحر» (an item of two words takes the worse of the two)
  // FRE-08: the words of the page before the place where the reader began are shown (b), not judged
  const fmark = (k, i, c) => { if (!free.S) return ''; const g0 = free.vg.get(k) + i - 1; let m = ''; for (let j = 0; j < c; j++) { const x = free.S.marks.get(g0 + j); if (x && (!m || 'onwm'.indexOf(x) > 'onwm'.indexOf(m))) m = x; } return m || (free.from?.some(([a, b]) => g0 >= a && g0 < b) ? 'b' : ''); };
  const fcls = (k, i, c) => { const m = fmark(k, i, c); return m ? ' f' + m : ''; };
  function line(l, p, li) {
    if (l === 0) return `<div class="mu-l mu-b">\uFB51\uFB52\uFB53</div>`;
    if (typeof l === 'number') return `<div class="mu-h"><span>${esc(MU.ayas(n(meta.suras[l - 1].ayas)))}</span><b>${esc(MU.names[l] || sname(l))}</b><span>${esc(MU.order(n(l)))}</span></div>`;
    const r = RUB[p + ':' + li];
    return `<div class="mu-l${p <= 2 ? ' c' : ''}">${r ? rub(r) : ''}${l.map(([s, a, g, c = 1]) => { const k = s + ':' + a, i = (count[k] || 0) + 1; count[k] = i + c - 1; return `<span class="w${sel === k ? ' on' : ''}${now === k ? (nowT ? '' : ' hr') + (heard(i, c) ? ' hw' : '') : ''}${free ? fcls(k, i, c) : ''}" data-v="${k}" data-i="${i}"${c > 1 ? ` data-n="${c}"` : ''}>${g}</span>`; }).join(' ')}</div>`;
  }
  function page(p, alt) {
    const L = lines[p], right = p % 2 === 1, [s0, a0] = meta.pages[p - 1];
    count = {}; // MSH-14: a word's number in its verse (every page of this print ends with a verse)
    return `<section class="mt-pg ${right ? 'r' : 'l'}${alt ? ' alt' : ''}" data-p="${p}" aria-label="${esc(MU.page(n(p)) + MU.sep + (right ? MU.right : MU.left) + MU.sep + MU.verseShort(sname(s0), n(a0)) + (L || []).map((l, li) => RUB[p + ':' + li]).filter(Boolean).map(r => MU.sep + rubName(r)).join(''))}">
      <div class="ph"><span>${esc(sname(L ? suraOfPage(L) : s0))}</span><span>${esc(MU.juz(n(juzOfPage(meta, p))))}</span></div>
      <div class="mu-ln" data-f="qpc${p}" aria-hidden="${!!L}">${L ? L.map((l, li) => line(l, p, li)).join('') : `<p class="muted small center">${esc(MU.noFont)} <button type="button" class="btn small" data-retry>${esc(MU.retry)}</button></p>`}</div>
      <div class="muted small center">${n(p)} ${badge(p)}</div></section>`;
  }
  // MSH-21 (owner 2026-12-26, 18:25: «انا عايز اشوف المصحف كله في الشاشة», 18:27: «بالعرض يبان الصفحتين كلهم»):
  // in a view wider than tall and too short for a page (a phone held sideways) the two faces are shown whole, fitted
  // to the height between the phone's own margins and centred; fit() then sizes the type. In «ملء الشاشة» that is
  // the screen (always, on a phone: `full()`); in a short wide window with a mouse, outside «ملء الشاشة», the faces
  // have that height too, centred in it, and their place is kept before they come (NFR-FEEL-03).
  // Set here, not in the stylesheet (it is at its budget); cleared upright and on a taller view.
  function room() {
    const q = matchMedia(SQUAT).matches, f = full(), h = '(100dvh - var(--st) - var(--sb))', s = sp.style;
    s.blockSize = q && !f ? `calc${h}` : ''; s.alignItems = q && !f ? 'center' : ''; s.paddingLeft = q && f ? 'var(--sl)' : ''; s.paddingRight = q && f ? 'var(--sr)' : '';
    // MSH-21 (owner 2026-12-26, 23:13: «كمان الفراغ الكبير حوالين الصفحتين ده ممكن يقل ولا بلاش؟»): the paper's margins and
    // the head and foot rows are as small as still reads, so the frame has the height; the foot is one line (both
    // frames end alike); the side margins leave the frame's outer rules and the rub' note whole
    for (const pg of ui.$$('.mt-pg', sp)) {
      const right = pg.classList.contains('r'), [hd, fr, ft] = pg.children, v = x => (q ? x : '');
      pg.style.maxInlineSize = v(`calc(${h}*.64)`);
      pg.style.padding = v(right ? '2px 2.7rem 2px 9px' : '2px 9px 2px 2.7rem');
      hd.style.lineHeight = v('1.35'); hd.style.marginBlockEnd = v('15px');
      fr.style.marginBlockEnd = v('9px'); fr.style.paddingInline = v('4px');
      ft.style.lineHeight = v('1.25'); ft.style.whiteSpace = v('nowrap');
      for (const r of ui.$$('.mu-r', fr)) r.style[right ? 'insetInlineEnd' : 'insetInlineStart'] = v('calc(100% + .5rem + 7px)');
    }
  }
  // one type size for the spread: the widest line of either page fits its frame
  function fit() {
    room();
    const pages = ui.$$('.mt-pg', sp).filter(x => getComputedStyle(x).display !== 'none'); if (!pages.length) return;
    for (const pg of pages) { pg.style.setProperty('--pw', pg.getBoundingClientRect().width + 'px'); const f = ui.$('.mu-ln', pg); f.style.setProperty('--pf', f.dataset.f); }
    const box = ui.$('.mu-ln', pages[0]), rg = document.createRange(); let size = Math.min(box.clientHeight / 15 / 1.25, 64);
    sp.classList.add('meas');
    // measured by where the words are (not `scrollWidth`, which need not count what passes an RTL box on the left),
    // and again at the size found, until it holds (type need not widen in step with its size); all before a frame is drawn
    for (let i = 0; i < 4; i++) {
      sp.style.setProperty('--qf', size + 'px');
      let worst = 0; for (const ln of ui.$$('.mu-l', sp)) { if (!ln.offsetParent) continue; rg.selectNodeContents(ln); worst = Math.max(worst, rg.getBoundingClientRect().width / (ln.getBoundingClientRect().width || 1)); }
      if (worst <= 0.985) break;
      size = size / worst * 0.975;
    }
    sp.style.setProperty('--qf', size + 'px'); sp.classList.remove('meas');
  }
  // MSH-21: fitted again whenever what it was measured with changes — a font that arrived after (the words' own, the
  // spaces', the head's), or the faces' box (the browser's bar came or went)
  // (all that asks in one frame is answered by one fit, at the next)
  let due = 0; const refit = () => { due ||= requestAnimationFrame(() => { due = 0; if (ui.$('.mu-l', sp)) fit(); }); };
  document.fonts.addEventListener?.('loadingdone', refit);
  let box = ''; if (window.ResizeObserver) new ResizeObserver(([e]) => { const b = `${e.contentRect.width}x${e.contentRect.height}`; if (b !== box) { box = b; refit(); } }).observe(sp);
  // MSH-22: the words between the buttons are never cut — what would not fit in the two lines there (a narrow phone
  // with every button, a long sura name) is said short: the verse without its page, which the face itself shows
  // (beside the pages the chip has its own padding under the words: two lines there are whole)
  const put = (whole, short) => { const $i = ui.$('#muInfo'); $i.textContent = whole; if ($i.scrollHeight > $i.clientHeight + 1 + parseFloat(getComputedStyle($i).paddingBottom)) $i.textContent = short; };
  const named = (v, p) => { const [s, a] = v.split(':'); put(MU.verse(sname(s), n(a), n(p)), MU.verseShort(sname(s), n(a))); };
  const paged = () => { const [r, l] = spreadOf(st.p), w = wide(); ui.$('#muInfo').textContent = w && l ? MU.two(n(r), n(l)) : MU.oneShort(n(w ? r : st.p)); };
  const $taf = ui.$('#muTaf');
  const shownOn = () => ui.$$('.w.on', sp).find(x => x.offsetParent); // on a face that is shown (a narrow screen shows one of the two)
  const head = () => { const p = st.p; $su.value = lines[p] ? suraOfPage(lines[p]) : meta.pages[p - 1][0]; $jz.value = juzOfPage(meta, p); $pg.value = n(p); };
  // what the line between the page buttons says, and which of the two buttons has somewhere to go
  function foot() {
    const on = shownOn(), [r, l] = spreadOf(st.p), w = wide();
    if (sel && on) named(sel, on.closest('.mt-pg').dataset.p); else paged();
    ui.$('#muPrev').disabled = (w ? r : st.p) <= 1; ui.$('#muNext').disabled = (w ? l || r : st.p) >= NP;
  }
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
    head();
    // MSH-15: a sheet whose verse is not on the pages shown is closed; with no sheet the room under the page goes
    if (sel && !$taf.hidden && !shownOn()) pick(null); if ($taf.hidden) document.body.classList.remove('mu-open');
    foot(); links();
  }
  // HUB-13: hear these pages, be tested on them. MSH-20 (owner 2026-12-24, with pictures: «C الاتنين»): the row ends
  // with «عن السورة» — the sura of the marked verse while it is on a face that is shown (a verse marked on a page
  // since turned away from does not count: reviewer 2026-12-24), else the first sura of what is shown (of the right
  // face when two are: the row's other links cover both) — and the tapped verse's sheet has it too
  function links() {
    const [r, l] = spreadOf(st.p), w = wide(), a = w ? r : st.p, on = ui.$$('.w.on', sp).find(x => x.offsetParent), s = on ? +on.dataset.v.split(':')[0] : lines[a] ? suraOfPage(lines[a]) : meta.pages[a - 1][0];
    ui.$('#muGo').outerHTML = goRow(a, w ? l || r : st.p, 'mushaf', s, sname(s)).replace('<nav ', '<nav id="muGo" ');
  }
  const save = () => store.set(KEY, { p: st.p, imm: st.imm });
  const go = p => { ui.$('.swh')?.remove(); if (!free) ui.$('#muFrS').textContent = ''; /* a failure said is over with the page */ st.p = Math.max(1, Math.min(NP, p)); save(); return render(); };
  const step = d => go(wide() ? spreadOf(st.p)[0] + 2 * d : st.p + d);
  ui.$('#muNext').onclick = () => step(1); ui.$('#muPrev').onclick = () => step(-1);
  $su.onchange = () => go(idx.sura[$su.value - 1]);
  $jz.onchange = () => go(pageOfJuz(idx, +$jz.value));
  $pg.onchange = () => { const v = num($pg.value); if (v >= 1 && v <= NP) go(v); else $pg.value = n(st.p); };
  // MSH-08: a tap on a word marks its verse on both pages and names it
  sp.addEventListener('click', e => {
    if (e.target.closest('[data-retry]')) { render(); return; }
    const w = e.target.closest('.w'); if (!w || free) return; // FRE-03: no word is picked (nor its tafsir read) in «التسميع الحر»
    pick(sel === w.dataset.v && !$taf.hidden ? null : w.dataset.v, w); // a verse marked by the hand-over opens at its first tap
  });
  // MSH-15: the marked verse's tafsir (التفسير الميسر, as imported) in a sheet at the foot of the screen; the page
  // gets room under it, so the verse tapped is never left behind the sheet
  // one of the two faces shown becomes the reader's page (nothing is drawn again)
  const own = p => { st.p = p; for (const g of ui.$$('.mt-pg', sp)) g.classList.toggle('alt', +g.dataset.p !== p); head(); };
  function pick(v, w) {
    sel = v; for (const x of ui.$$('.w', sp)) x.classList.toggle('on', x.dataset.v === sel);
    // MSH-21: the face tapped is the reader's page, so the phone turned upright shows the verse he marked
    const tp = sel && +w.closest('.mt-pg').dataset.p;
    if (tp && tp !== st.p) { own(tp); save(); }
    const [s, a] = (sel || '').split(':');
    if (sel) named(sel, w.closest('.mt-pg').dataset.p); else paged(); links();
    // the room under the page goes with the sheet (owner 2026-12-12: no empty room left under the page)
    $taf.hidden = !sel; document.body.classList.toggle('mu-open', !!sel); if (!sel) return;
    const draw = (text, cls = '', again) => { if (sel !== v) return; $taf.innerHTML = `<div class="row"><b>${esc(MU.tafOf(sname(s), n(a)))}</b><button type="button" class="btn" id="muTafX" aria-label="${esc(MU.tafClose)}">${MU.x}</button></div><p class="${cls}" aria-live="polite">${esc(text)}</p>${again ? `<button type="button" class="btn" id="muTafR">${esc(MU.retry)}</button>` : ''}<p class="muted small">${esc(MU.tafBy)}</p><div class="row">${aboutLink(s, sname(s))}</div>`; };
    draw(MU.tafLoading, 'muted');
    loadTafsir(+s).then(t => draw(t.ayat[a - 1] || MU.tafNone, t.ayat[a - 1] ? '' : 'muted'), () => draw(MU.tafFail, 'muted', true));
    $taf.scrollTop = 0; w.scrollIntoView({ block: 'nearest', behavior: ui.glide() });
  }
  $taf.addEventListener('click', e => { if (e.target.closest('#muTafX')) pick(null); else if (e.target.closest('#muTafR')) { const w = ui.$('.w.on', sp); if (w) pick(sel, w); } });
  let x0 = null, y0 = 0;
  sp.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
  sp.addEventListener('touchend', e => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null; if (Math.abs(dx) > 50 && Math.abs(dx) > 1.5 * Math.abs(dy)) step(dx > 0 ? 1 : -1); }, { passive: true });
  addEventListener('keydown', e => { if (e.key === 'Escape' && sel) { pick(null); return; } if (e.target.closest('select,input')) return; if (e.key === 'ArrowLeft') step(1); else if (e.key === 'ArrowRight') step(-1); });
  // MSH-09: «ملء الشاشة» is the whole screen, as «وضع العرض»
  let wasFull = false;
  // MSH-21: the layout of «ملء الشاشة» is on when the reader chose it or the phone lies sideways. Sideways the button
  // is not shown (there is nothing to go back to); the history entry (MSH-18) belongs to his choice alone, so turning
  // the phone adds none, and «رجوع» while sideways leaves the page (with his choice kept for the next visit).
  let was = auto(), sided = false, upY = 0;
  // MSH-22 (owner 2026-12-26, 20:05, on the picture of proposal C: «ج حلوة بالعرض»): in the layout of «ملء الشاشة», in a
  // view with room beside the two faces (a phone held sideways), the controls are round buttons at the sides and
  // nothing lies over the pages (the stylesheet, by the same media query). Here: the way to the hub joins them (it
  // is the header's link, which this layout does not show), the keyboard's order follows the places — the right
  // side from the top, then the left — and a sheet stands between the two sides, so that it covers no button.
  const bars = () => {
    const sd = full() && matchMedia(SIDE).matches;
    if (sd === sided) return; sided = sd;
    ui.$('#muHome').hidden = !sd; if (sd) ui.$('.swh')?.remove();
    // (a control moved in the document loses the focus: the one the keyboard was on has it again, NFR-A11Y)
    const nav = ui.$('.mt-nav'), at = document.activeElement;
    nav.append(...(sd ? 'Home Full Prev FrS Info FrM Free Next Play' : 'Home Prev FrS Info FrM Free Play Full Next').split(' ').map(x => ui.$('#mu' + x)));
    if (nav.contains(at) && !at.hidden) at.focus({ preventScroll: true });
    // (a long message — a refused microphone, with what the browser said — stays under the page button above it and is scrolled)
    const m = ui.$('#muFrS').style; m.maxBlockSize = sd ? 'calc(50dvh - 2.25rem - max(.75rem,var(--sb)))' : ''; m.overflowY = sd ? 'auto' : '';
    const t = $taf.style, v = sd ? '.9rem' : '';
    t.insetInline = sd ? 'calc(50vw - 64dvh + .7rem + max(var(--sl),var(--sr)))' : ''; t.paddingInline = v; t.paddingBlockEnd = sd ? 'calc(.6rem + var(--sb))' : ''; t.borderInline = sd ? 'var(--l1)' : '';
  };
  const lay = () => {
    const f = full(), $f = ui.$('#muFull'); document.body.classList.toggle('mt-imm', f); $f.hidden = auto(); sign($f, st.imm ? 'i-shrink' : 'i-full', st.imm ? MU.exit : MU.full); room(); bars();
    immBars(f, ui.$('.mt-nav'), () => { if (auto()) history.back(); else { imm(false); platform.exitFullscreen(); } }, st.imm);
  };
  const imm = on => { st.imm = on; lay(); save(); return render(); };
  ui.$('#muFull').onclick = () => { const on = !st.imm; imm(on); if (on) platform.enterFullscreen(document.documentElement); else platform.exitFullscreen(); };
  for (const ev of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(ev, () => { if (!platform.fullscreenElement() && st.imm && wasFull) imm(false); wasFull = !!platform.fullscreenElement(); });
  // the phone turned: the layout first (in the frame of the turn itself), then the type; the page, the marked verse,
  // an open sheet and «التسميع الحر» stay as they are — nothing is drawn again and nothing is saved
  // MSH-21 (reviewer 2026-12-26): upright again, the one face shown is the one whose verse is being recited; and the
  // ordinary page is where the reader had scrolled it to before the turn (the layout in between has nothing to scroll)
  addEventListener('scroll', () => { if (!full() && !document.body.classList.contains('mt-imm')) upY = scrollY; }, { passive: true });
  const turned = () => {
    const back = auto() !== was && was && !st.imm;
    if (auto() !== was) { was = !was; lay(); } else bars();
    const hp = now && !wide() && +ui.$(`.w[data-v="${now}"]`, sp)?.closest('.mt-pg').dataset.p; if (hp && hp !== st.p) own(hp);
    fit(); foot(); links(); if (back) scrollTo({ top: upY, behavior: 'instant' });
    if (!$taf.hidden) shownOn()?.scrollIntoView({ block: 'nearest' });
  };
  matchMedia(SQUAT).addEventListener?.('change', turned);
  let rt = 0; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(turned, 120); });
  // saved first: a tab closed in between still has its link; dropped before full screen adds its entry (MSH-18)
  if (hp >= 1 && hp <= NP) await Promise.resolve(save()).then(() => ui.dropParam('p'), () => {});
  lay(); await render();
  swipeHint(ui.$('.mt-nav'), MU.swipe);

  // «التسميع الحر» (FRE-01…06; owner 2026-12-10: «تفتح المصحف فاضي و تسمع اللي بيسمع و تروح للموضع الصح و تكمل و
  // تظهر الايات اللي اتصححت بالنتيجة»). The page's words are hidden; what is recited is found in the Quran from the
  // words heard (core/free-logic.js), the page is turned to it, and each word appears with its mark as it is judged.
  (async () => {
    if (!await rec.available().catch(() => null)) return;
    const $btn = ui.$('#muFree'), $s = ui.$('#muFrS'), $m = ui.$('#muFrM'), F = MU.fr, body = document.body;
    const pgOf = v => { let p = 1; meta.pages.forEach((x, i) => { if (x[0] < v[0] || (x[0] === v[0] && x[1] <= v[1])) p = i + 1; }); return p; };
    const say = t => { $s.textContent = t; };   // (never `hidden`: a status that is in the page before it speaks is announced, NFR-A11Y)
    let idx = null;
    // the words of the whole Quran, fetched when the page opens so that the first recitation can be offline (FRE-01)
    // (fetched at open; the index is built at the first recitation, not at every opening of the page)
    const data = () => (idx ? Promise.resolve() : getJson('data/quran/find.json').then(j => { idx ||= makeIndex(j); }));
    getJson('data/quran/find.json').catch(() => {});
    $btn.hidden = false; foot(); // (the words between the buttons have less room now, MSH-22)
    const paint = () => { for (const x of ui.$$('.w', sp)) { const m = fmark(x.dataset.v, +x.dataset.i, +x.dataset.n || 1); x.className = x.className.replace(/ f[onwmb]\b/, '') + (m ? ' f' + m : ''); } };
    const shown = p => { const [r, l] = spreadOf(st.p); return wide() ? p === r || p === l : p === st.p; };
    const show = async g => { const [s, a] = idx.vs[idx.vOf(g)], p = pgOf([s, a]); if (shown(p)) paint(); else await go(p); return [s, a, p]; };
    async function start() {
      audio.stop(); pick(null);
      free = { on: true, S: null, vg: new Map(), R: null }; body.classList.add('mu-free'); body.classList.remove('mu-at');
      word($btn, F.stop); $btn.classList.add('mic', 'on'); ui.$('#muFrL').style.inlineSize = '0'; $m.hidden = false; say(F.opening); render();
      // the words of the whole Quran to find the place in (kept by the service worker once read), and the model
      const me = free, pending = rec.record([], null, text => piece(me, text));
      me.ready = Promise.all([data(), rec.prepare((a, b) => { if (free === me && me.on && b && !rec.isReady()) say(F.model(n(Math.min(99, Math.floor(100 * a / b))))); })]); me.ready.catch(() => {});
      const ready = me.ready;
      try { me.R = await pending; } catch (e) { if (free === me) stop(e?.message === 'mic' ? SREC.micSlow : (e?.name === 'NotAllowedError' ? SREC.noMic : SREC.micFail) + rec.why(e)); return; }
      if (free !== me) { me.R.cancel(); return; }
      platform.keepAwake(true); say(F.listen);
      const tick = () => { if (free !== me || !me.on) return; ui.$('#muFrL').style.inlineSize = Math.round(100 * Math.min(1, me.R.level() * 2)) + '%'; requestAnimationFrame(tick); }; tick();
      try { await ready; } catch { if (free === me) stop(F.noData); return; }
      if (free !== me) return;
      me.S = freeSession(idx); for (const [s, a, g] of idx.vs) me.vg.set(s + ':' + a, g); if (me.on) say(F.listen);
      for (const t of me.early || []) piece(me, t);
    }
    // a piece as it was heard: before the index is there it waits; then the place, the page, the marks
    async function piece(me, text) {
      if (free !== me) return; if (!me.S) { (me.early ||= []).push(text); return; }
      const r = me.S.feed(text);
      if (!r) { if (me.S.pos < 0) say(me.S.heard > 25 ? F.lost : F.seeking); return; }
      // FRE-08 (owner 2026-12-20: «اول ما تتعرف على اول اية تظهر كل اللي قبلها»): where the reader began (and where he
      // moved to), the words of that page before it are shown
      if (!me.from || r.moved) { const v = idx.vs[idx.vOf(r.at)], pg = meta.pages[pgOf(v) - 1], a0 = me.vg.get(pg[0] + ':' + pg[1]); if (a0 < r.at) (me.from ||= []).push([a0, r.at]); else me.from ||= []; }
      body.classList.add('mu-at'); const [s, a, p] = await show(Math.max(r.from, r.to - 1));
      if (free === me && me.on) say(F.at(sname(s), n(a), n(p)));
    }
    // ends it without a result: the reader's stop before anything was found, or a failure (said in the status line)
    function stop(msg) {
      platform.keepAwake(false); const me = free; free = null; me?.R?.cancel?.();
      body.classList.remove('mu-free', 'mu-at'); $taf.setAttribute('aria-label', MU.tafTitle); sign($btn, 'i-mic', MU.free); $btn.classList.remove('mic', 'on'); $btn.disabled = false; $m.hidden = true; say(msg || ''); render();
    }
    async function finish() {
      const me = free; me.on = false; $btn.disabled = true; $m.hidden = true; say(F.checking); platform.keepAwake(false);
      await me.ready?.catch(() => {});
      // what is left to hear: with a place known, a minute at most — then the result of what was judged (FRE-06)
      let tm; const left = me.R.stop().then(() => null, e => e), late = new Promise(ok => { tm = setTimeout(() => ok('late'), 6e4); });
      const e = await Promise.race([left, late]); clearTimeout(tm); if (e === 'late') me.R.cancel();
      if (free !== me) return;
      if (!me.S || me.S.pos < 0) { stop(e?.message === 'silence' ? SREC.noSound : e?.message === 'quiet' ? SREC.quiet(n(Math.round(100 * e.level))) : e && e !== 'late' ? SREC.failed : F.none); return; }
      $btn.disabled = false; $btn.classList.remove('mic', 'on'); sign($btn, 'i-mic', SREC.again);
      me.S.close(); const vs = freeVerses(idx, me.S.marks); me.vs = vs; paint(); say('');
      const pages = await keep(vs); if (free !== me) return;
      result(me, vs, pages);
    }
    // FRE-05: for every verse recited whole the grade of «أكمل بعد الآية» of the verse before it (QZ-04) — also the
    // first verse of a stretch (owner 2026-12-12); a verse skipped has no grade, the Quran's first verse has no verse
    // before it; and a page of the plan every verse of which was recited is reviewed by voice
    async function keep(vs) {
      const T = today(), pagesDone = [], sess = newSession(), done = new Map(vs.filter(v => !v.skipped).map(v => [v.v, v]));
      try {
        const g = (await store.get('quiz:g')) || {}, [all, dev, K] = await Promise.all([store.events(), store.device(), getJson('data/quran/next-prompts.json').then(j => j.k).catch(() => null)]), ev = [], now = Date.now();
        for (const v of done.values()) {
          // (a verse whose end is never asked — 29 of them, QZ-04 — has no «أكمل بعد الآية» to grade)
          if (v.v < 1) continue; const [ps, pa] = idx.vs[v.v - 1]; if (K && !K[ps]?.[pa - 1]) continue;
          g[ps + ':' + pa] = v.grade;
          const q = await loadQuran(v.s).catch(() => null);
          ev.push(...planEvent(all, { session: sess, qid: `q/${ps}:${pa}/next`, g: v.grade, tool: 'exam', src: 'quran', type: 'next', dev: dev.id, snap: makeSnap({ ask: F.ask, prompt: '', answerRefs: [v.s + ':' + v.a], answer: q?.ayat?.[v.a - 1] || '', unit: S.units.quran }) }, now, store.uuid));
        }
        if (ev.length) { await store.set('quiz:g', g); await store.putEvents(ev); }
        const by = new Map(); for (const v of done.values()) { const p = pgOf([v.s, v.a]); by.set(p, (by.get(p) || []).concat(v)); }
        const hz = await store.get('plan:hifz'); let changed = false, pl = null;
        for (const [p, l] of by) {
          const first = meta.pages[p - 1], nx = meta.pages[p], n0 = idx.vs.findIndex(v => v[0] === first[0] && v[1] === first[1]), n1 = (nx ? idx.vs.findIndex(v => v[0] === nx[0] && v[1] === nx[1]) : idx.vs.length) - 1;
          if (l.length !== n1 - n0 + 1) continue;
          // the page's own rule (PLN-21), not a verse's; the page stays in the list it was given in today
          const pg = gradeOfPage(l.map(v => v.marks).join('')); pagesDone.push([p, pg, !!hz?.pages?.[p]]);
          if (hz?.pages?.[p]) {
            // the list the page is in today, read before any grade: a page due today must stay in its list (PLN-07)
            if (!pl) { rollDay(hz, T); pl = planToday(hz, T); }
            planGrade(hz, p, pg, 'voice', hz.day.k[p] || (pl.morning?.includes(p) ? 'morning' : pl.near?.includes(p) ? 'near' : pl.far?.includes(p) ? 'far' : 'other'), T); changed = true;
          }
        }
        if (changed) { hz.at = Date.now(); await store.set('plan:hifz', hz); }
      } catch { say(F.notKept); }
      return pagesDone;
    }
    function result(me, vs, pages) {
      const gr = vs.filter(v => !v.skipped), k = g => gr.filter(v => v.grade === g).length, inPlan = pages.filter(x => x[2]), sk = vs.length - gr.length;
      sel = null; $taf.hidden = false; $taf.setAttribute('aria-label', F.title); body.classList.add('mu-open');
      $taf.innerHTML = `<div class="row"><b>${esc(F.title)}</b><button type="button" class="btn" id="muFrX">${esc(F.done)}</button></div>
        <p>${esc(gr.length ? F.sum(n(gr.length), n(k('ok')), n(k('mid')), n(k('bad'))) : F.noVerse)}${sk ? ' ' + esc(F.skipped(n(sk))) : ''}</p>
        ${inPlan.length ? `<p class="muted small">${esc(F.plan(inPlan.map(x => F.planPage(n(x[0]), H.grades[x[1]])).join('، ')))}</p>` : ''}
        <p class="muted small">${esc(F.note)}</p>
        <div class="mu-frv">${vs.map(v => `<button type="button" class="btn small g ${v.grade || 'skip'}" data-fv="${v.s}:${v.a}">${esc(F.verse(sname(v.s), n(v.a), v.skipped ? F.skip : S.grades[v.grade]))}</button>`).join('')}</div>`;
      $taf.scrollTop = 0;
    }
    $taf.addEventListener('click', e => {
      const b = e.target.closest('[data-fv]'); if (b && free) { const [s, a] = b.dataset.fv.split(':').map(Number); go(pgOf([s, a])); return; }
      if (e.target.closest('#muFrX')) { $taf.hidden = true; body.classList.remove('mu-open'); $taf.setAttribute('aria-label', MU.tafTitle); stop(''); }
    });
    $btn.onclick = () => { if (!free) start(); else if (free.on) { if (free.R) finish(); else stop(''); } else { $taf.hidden = true; body.classList.remove('mu-open'); $taf.setAttribute('aria-label', MU.tafTitle); free = null; start(); } };
    // leaving the page ends it (the microphone is closed, the mushaf is as it was if the page comes back)
    addEventListener('pagehide', () => { if (free) { $taf.hidden = true; body.classList.remove('mu-open'); stop(''); } });
  })();

  // MSH-13: the recitation on the page. One tap plays the range handed over by the listening page (?from&to&at&loop,
  // from the verse it was at), else the shown face or faces, from the marked verse if one is marked. The verse being
  // heard is tinted and its page is turned to.
  const col = await quranCollection(new URLSearchParams(location.search).get('r')).catch(() => null); if (!col) return;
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
  // (the range handed over by the listening page, still to be heard: the sign filled)
  const btn = () => { const s = audio.state(), on = mine(s) && s.playing, g = !!given && !on; sign($play, on ? 'i-pause' : 'i-play', on ? MU.pause : given ? MU.resume : MU.play); $play.classList.toggle('primary', g); $play.classList.toggle('quiet', !g); };
  $play.hidden = false; btn(); foot();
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
    if (!(id in wd)) { wd[id] = null; loadWords(id).then(w => { wd[id] = w; }, () => { wd[id] = false; setTimeout(() => { delete wd[id]; }, 15e3); }); } // offline: asked again later, not at every tick
    const ev = wd[id]?.[k]; let w = -1; if (!ev) return w;
    for (let i = 0; i < ev.length && (i ? ev[i] - 0.05 <= t : ev[i] + 0.05 < t); i += 2) w = ev[i + 1];
    return w;
  };
  const mark = () => { for (const x of ui.$$('.w', sp)) { const on = x.dataset.v === now; x.classList.toggle('hr', on && !nowT); x.classList.toggle('hw', on && heard(+x.dataset.i, +x.dataset.n || 1)); } };
  const follow = s => {
    btn(); if (!mine(s)) { if (now) { now = null; nowW = -1; mark(); } return; }
    const e = R.entryAt(clips[s.idx], s.abs); if (!e?.sura) { if (nowW !== -1) { nowW = -1; mark(); } return; } // a basmala: no word of the verse before stays marked
    const k = e.sura + ':' + e.aya, w = wordAt(clips[s.idx], k, s.abs), pid = clips[s.idx].part.id, t = timed.has(pid) && wd[pid] !== false && (wd[pid] == null || !!wd[pid][k]); // no tint while the word times are coming: it would flash
    // MSH-14a: a verse that has word times is marked by its word alone, as «وضع العرض» (no tint under the verse)
    if (k === now && w === nowW && t === nowT) return; nowT = t;
    const moved = k !== now; now = k; nowW = w; const p = pageOf([e.sura, e.aya]), [r, l] = spreadOf(st.p);
    if (moved && (wide() ? p !== r && p !== l : p !== st.p)) go(p); else mark();
    if (moved && !sel) ui.$('#muInfo').textContent = MU.nowT(label(e));
  };
  audio.on('time', follow); audio.on('change', follow);
})();
