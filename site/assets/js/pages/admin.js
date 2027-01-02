// «مراجعة المالك» (ADM-01…07): the owner's own page — what is still unsure, a way to check each item, and his
// verdicts copied as one text. Not linked from the hub; a password keeps it from the group (it is not a secret store).
import { S } from '../core/strings.ar.js';
import { AD } from '../core/strings.admin.ar.js';
import { esc, n } from '../core/fmt.js';
import { getJson, config, url } from '../core/base.js';
import { loadQuran, loadMeta, loadPoem, loadPoems, loadPoemMakharij } from '../core/load.js';
import { M as MT } from '../core/strings.matn.ar.js';
import { noted } from '../core/matn-logic.js';
import { loadCorpus } from '../core/content.js';
import { collection, enabled } from '../core/audio-cache.js';
import { inlineHtml, promptHtml, answerLines } from '../core/render.js';
import * as audio from '../core/audio.js';
import * as store from '../core/store.js';
import * as ui from '../core/ui.js';
import * as platform from '../core/platform.js';
import * as diag from '../core/diag.js';

const KEY = 'admin:review', OPEN = 'admin:open';
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const sha = async t => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)));
const clock = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
const sign = v => (v > 0 ? '+' : '') + v.toFixed(1);                  // in the copied text
const shown = v => (v > 0 ? '+' : v < 0 ? '−' : '') + n(Math.abs(v));   // on the page

(async () => {
  await ui.initPage({ notes: [] });
  const main = ui.$('#main'), cfg = await config();
  // ADM-01: the password is checked against its hash in config.json; a device that entered it once stays in
  if (cfg.admin?.hash && (await store.get(OPEN)) !== cfg.admin.hash) {
    main.innerHTML = `<form class="panel stack" id="gate"><p>${esc(AD.gate)}</p><input type="password" id="pw" autocomplete="current-password" aria-label="${esc(AD.pass)}"><button class="btn primary">${esc(AD.enter)}</button><p class="muted small" id="gateMsg" role="status"></p></form>`;
    await new Promise(done => { ui.$('#gate').onsubmit = async e => { e.preventDefault(); if ((await sha(ui.$('#pw').value)) === cfg.admin.hash) { await store.set(OPEN, cfg.admin.hash); done(); } else ui.$('#gateMsg').textContent = AD.wrong; }; });
  }
  // OFF-05d: the list is not precached (it is the owner's, not a reader's) — kept once read; never read and no network: said plainly
  const got = await Promise.all([getJson('data/review.json'), loadMeta(), loadPoems(), store.get(KEY), enabled()]).catch(() => null);
  if (!got) { main.innerHTML = `<p class="banner warn" role="alert" id="admOff">${esc(AD.offline)}</p><p><a class="btn" href="">${esc(S.retry)}</a></p>`; return; }
  const [R, meta, list, st0, on] = got;
  // MAT-08: every poem of the list — the sharh of those that have one, and (LIC-34) the abyat of a text to check first.
  // The Tuhfa's items keep the ids they had («sharh N»): the owner's marks on this device are kept under them.
  const texts0 = Object.fromEntries(await Promise.all(list.map(pm => loadPoem(pm.id).then(T => [pm.id, T], () => [pm.id, null]))));
  const withSharh = list.filter(pm => pm.sharh && texts0[pm.id]), firsts = (R.poems || []).map(x => ({ ...x, pm: list.find(pm => pm.id === x.id), T: texts0[x.id] })).filter(x => x.pm && x.T);
  const sid = (pm, b) => (pm.id === 'tuhfa' ? `sharh ${b}` : `sharh ${pm.id} ${b}`), mlink = (pm, b) => url((pm.id === 'tuhfa' ? 'matn/?b=' : `matn/?m=${pm.id}&b=`) + b);
  const st = st0 || {};                                   // id → { v, off?, note? }
  const col = on ? await collection(R.collection).catch(() => null) : null;
  const save = () => store.set(KEY, st);
  const sname = s => meta.suras[s - 1].name;
  const label = k => (k.startsWith('bas') ? `${AD.basmala}${AD.sep}${sname(+k.slice(3))}` : k.includes(':') ? AD.verse(sname(+k.split(':')[0]), n(+k.split(':')[1])) : k);
  const vid = v => `verse ${v[0]} ${v[1]}`;
  // ADM-09: the drawings of the makharij, one by one, each beside its bayt
  const figs = (await Promise.all(list.filter(pm => pm.makharij).map(pm => loadPoemMakharij(pm.id).then(d => ({ pm, groups: d.review === 'unreviewed' ? d.groups : [] }), () => null)))).filter(Boolean);
  const total = figs.reduce((k, x) => k + x.groups.length, 0) + R.verses.length + withSharh.reduce((k, pm) => k + Object.keys(texts0[pm.id].abyat).length, 0) + R.tips.length + firsts.reduce((k, x) => k + x.first.length, 0) + (R.exams || []).reduce((k, x) => k + x.tips.length, 0);

  const verdict = (id, opts) => `<div class="row" role="group">${opts.map(([v, t]) => `<button type="button" class="chip" data-v="${v}" aria-pressed="${st[id]?.v === v}">${esc(t)}</button>`).join('')}</div>
    <input type="text" data-note placeholder="${esc(AD.notePh)}" aria-label="${esc(AD.note)}" value="${esc(st[id]?.note || '')}">`;
  const verse = v => {
    const id = vid(v), off = st[id]?.off || 0;
    return `<article class="panel stack" data-id="${esc(id)}" data-k="v"><h3>${esc(label(v[1]))}</h3><p class="muted small">${esc(AD.part(v[0], clock(v[2])))}${AD.sep}${esc(AD.why[v[5]] || v[5])}</p>
      <p class="frag" data-txt></p>
      <div class="row"><button type="button" class="btn" data-play="b">${esc(AD.before)}</button><button type="button" class="btn primary" data-play="f">${esc(AD.from)}</button></div>
      <div class="row"><button type="button" class="btn small" data-nudge="-0.5" aria-label="${esc(AD.less)}">−${n(0.5)}</button><button type="button" class="btn small" data-nudge="-0.1" aria-label="${esc(AD.less)}">−${n(0.1)}</button><span class="muted small" data-off>${esc(AD.shift(shown(off)))}</span><button type="button" class="btn small" data-nudge="0.1" aria-label="${esc(AD.more)}">+${n(0.1)}</button><button type="button" class="btn small" data-nudge="0.5" aria-label="${esc(AD.more)}">+${n(0.5)}</button></div>
      ${verdict(id, [['ok', AD.ok], ['shift', AD.fixed], ['unsure', AD.unsure]])}</article>`;
  };
  const first = R.verses.filter(v => v[6]), rest = R.verses.filter(v => !v[6]);
  const corpus = await loadCorpus(['quran', ...list.map(pm => pm.id)]).catch(() => null);
  // EX-43: the tips of a poem's exam, ours and not reviewed — each with its question and its answer, and a way into the exam
  const xtips = (R.exams || []).map(x => ({ ...x, pm: list.find(pm => pm.id === x.id) })).filter(x => x.pm);
  const exams = {}; for (const id of [...R.tips, ...xtips.flatMap(x => x.tips)]) { const e = id.split('/')[0]; exams[e] ||= await getJson(`data/exams/${e}.json`).catch(() => null); }
  const tip = id => {
    const q = exams[id.split('/')[0]]?.questions.find(x => x.id === id); if (!q || !corpus) return '';
    return `<article class="panel stack" data-id="tip ${esc(id)}"><p class="muted small">${esc(q.ask || '')}</p><div class="frag">${promptHtml(q.prompt, corpus)}</div>${answerLines(q.answer, corpus)}<p>${inlineHtml(q.tip, corpus)}</p><p class="muted small">${esc(S.srcLine)} ${esc(q.books.map(b => S.bookAt(S.books[b.book], n(b.page))).join(AD.sep))}</p>${verdict('tip ' + id, [['ok', AD.good], ['note', AD.hasNote]])}</article>`;
  };
  const xtip = id => {
    const q = exams[id.split('/')[0]]?.questions.find(x => x.id === id); if (!q || !corpus) return '';
    return `<article class="panel stack" data-id="tip ${esc(id)}"><a href="${url(`exam/?id=${id.split('/')[0]}#q=${encodeURIComponent(id)}`)}">${esc(q.ask || AD.tipQ)}</a><div class="frag">${promptHtml(q.prompt, corpus)}</div>${answerLines(q.answer, corpus)}<p data-tip>${inlineHtml(q.tip, corpus)}</p>${verdict('tip ' + id, [['ok', AD.good], ['note', AD.hasNote]])}</article>`;
  };
  const holdM = (await store.get('ui:hold').catch(() => null)) || 'silent2';
  main.innerHTML = `<p>${esc(AD.intro)}</p>
    <div class="row"><button type="button" class="btn primary" id="copy">${esc(AD.copy)}</button><span class="muted small" id="prog" role="status"></span></div>
    <section class="panel stack" id="diag"><h2>${esc(AD.logT)}</h2><p class="muted small">${esc(AD.log)}</p><textarea id="diagT" readonly rows="8" aria-label="${esc(AD.logT)}"></textarea><div class="row"><button type="button" class="btn primary" id="diagCopy">${esc(AD.logCopy)}</button><button type="button" class="btn" id="diagClear">${esc(AD.logClear)}</button></div></section>
    <section class="panel stack" id="hold"><h2>${esc(AD.holdT)}</h2><p class="muted small">${esc(AD.hold)}</p><div class="chips" role="group" aria-label="${esc(AD.holdT)}">${Object.entries(AD.holds).map(([k, t]) => `<button type="button" class="chip" data-hold="${k}" aria-pressed="${k === holdM}">${esc(t)}</button>`).join('')}</div></section>
    ${col ? `<section class="panel stack" id="cal"><h2>${esc(AD.calT)}</h2><p class="muted small">${esc(AD.cal)}</p><div class="row"><button type="button" class="btn small" data-cal="-0.05" aria-label="${esc(AD.calLess)}">−</button><span class="muted small" id="calV"></span><button type="button" class="btn small" data-cal="0.05" aria-label="${esc(AD.calMore)}">+</button><button type="button" class="btn primary" data-cal="0">${esc(AD.calTry)}</button></div></section>` : ''}
    <section class="stack"><h2>${esc(AD.secV)}</h2><p class="muted small">${esc(col ? AD.secVsub : AD.audioOff)}</p>${first.length ? `<h3>${esc(AD.first)}</h3>${first.map(verse).join('')}` : ''}
      <details id="more"${first.length ? '' : ' open'}><summary>${esc(AD.rest(n(rest.length)))}</summary><div class="stack" id="restBox">${first.length ? '' : rest.map(verse).join('')}</div></details></section>
    ${firsts.map(({ pm, T, first, notes }) => `<section class="stack" data-text="${esc(pm.id)}"><h2>${esc(AD.secM(pm.title))}</h2><p class="muted small">${esc(AD.secMsub)}</p>${first.map(b => { const ed = T.source?.edition?.second?.short || ''; return `<div class="panel stack" data-id="matn ${esc(pm.id)} ${b}"><a href="${mlink(pm, b)}">${esc(AD.bayt(n(+b)))}</a><p class="frag center">${esc(T.abyat[b][0])}${MT.star}${esc(T.abyat[b][1])}</p>${noted(T, b) ? `<p class="muted small">${esc(noted(T, b) === 'a' ? MT.added(ed) : T.variants[b].map(v => MT.variant(v.text, v.at, ed)).join(AD.sep))}</p>` : ''}${notes?.[b] ? `<p class="small" data-rn>${esc(notes[b])}</p>` : ''}${verdict(`matn ${pm.id} ${b}`, [['ok', AD.good], ['note', AD.hasNote]])}</div>`; }).join('')}</section>`).join('')}
    ${withSharh.map(pm => `<section class="stack"><h2>${esc(AD.secS(pm.short))}</h2><p class="muted small">${esc(AD.secSsub)}</p>${Object.keys(texts0[pm.id].abyat).map(b => `<div class="panel stack" data-id="${sid(pm, b)}"><a href="${mlink(pm, b)}">${esc(AD.bayt(n(+b)))}</a>${verdict(sid(pm, b), [['ok', AD.good], ['note', AD.hasNote]])}</div>`).join('')}</section>`).join('')}
    ${figs.map(({ pm, groups }) => `<section class="stack" data-figs="${esc(pm.id)}"><h2>${esc(AD.secF(pm.short))}</h2><p class="muted small">${esc(AD.secFsub)}</p>${groups.map(g => `<div class="panel stack" data-id="makhraj ${esc(pm.id)} ${esc(g.id)}"><a href="${mlink(pm, g.abyat[0])}">${esc(g.name + AD.sep + g.letters.map(l => l.ch).join(' '))}</a>${verdict(`makhraj ${pm.id} ${g.id}`, [['ok', AD.good], ['note', AD.hasNote]])}</div>`).join('')}</section>`).join('')}
    ${xtips.map(x => `<section class="stack" data-xtips="${esc(x.id)}"><h2>${esc(AD.secX(x.pm.title))}</h2><p class="muted small">${esc(AD.secXsub)}</p>${x.tips.map(xtip).join('')}</section>`).join('')}
    <section class="stack"><h2>${esc(AD.secT)}</h2><p class="muted small">${esc(AD.secTsub)}</p>${R.tips.map(tip).join('')}</section>`;
  ui.$('#more').addEventListener('toggle', () => { const b = ui.$('#restBox'); if (!b.innerHTML) { b.innerHTML = rest.map(verse).join(''); texts(b); } }, { once: true });

  // the words on each side of the start, from the site's own text
  const words = async (k, last) => { const [s, a] = k.startsWith('bas') ? [1, 1] : k.split(':').map(Number); if (!s || !a) return ''; const w = (await loadQuran(s)).ayat[a - 1].split(' '); return last ? AD.dots + ' ' + w.slice(-4).join(' ') : w.slice(0, 6).join(' ') + ' ' + AD.dots; };
  async function texts(root) {
    for (const el of ui.$$('[data-k="v"]', root)) {
      const v = R.verses.find(x => vid(x) === el.dataset.id); if (!v) continue;
      const [a, b] = await Promise.all([v[4] ? words(v[4], true).catch(() => '') : '', words(v[1]).catch(() => '')]);
      ui.$('[data-txt]', el).innerHTML = `${a ? `<span class="muted small">${esc(AD.prevEnd)}${AD.sep}</span>${esc(a)}<br>` : ''}<span class="muted small">${esc(AD.start)}${AD.sep}</span>${esc(b)}`;
    }
  }
  texts(main);
  // REC-20: the device's log, read after what waits is written
  const logLines = async () => { await diag.flush(); return (await store.get(diag.K)) || []; };
  const logShow = async () => { const t = ui.$('#diagT'); t.value = (await logLines()).join('\n'); t.scrollTop = t.scrollHeight; };
  logShow();
  const prog = () => { ui.$('#prog').textContent = AD.done(n(Object.values(st).filter(x => x.v).length), n(total)); };
  prog();

  // ADM-08: the device's own tail (AUD-47), found on a verse whose start is measured: Al-An'am 96 after a 1.2 s pause
  let tail = (await store.get('ui:tail')) || 0; audio.setTail(tail);
  const calShow = () => { const c = ui.$('#calV'); if (c) c.textContent = AD.calVal(n(tail)); }; calShow();
  const calAt = () => { const v = col?.segments?.m16?.verses.find(x => x[0] === '6:96'); return v ? { it: col.items.find(i => i.id === 'part:m16'), t: v[2] } : null; };
  main.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.cal != null) {
      tail = Math.round(Math.max(0, Math.min(1, tail + +b.dataset.cal)) * 100) / 100; audio.setTail(tail); store.set('ui:tail', tail); calShow();
      const c = calAt(); if (c?.it) audio.play({ key: 'adm:cal', it: c.it, start: c.t - 6, end: c.t, title: AD.calT });
      return;
    }
    if (b.id === 'diagCopy') { const l = await logLines(); if (!l.length) return ui.toast(AD.logNone); ui.toast((await platform.copyText(l.join('\n'))) ? AD.logCopied(n(l.length)) : AD.logCopyNo); return logShow(); }
    // AUD-53: the way a locked phone is kept sounding during a turn of «الترديد», read by the listening page
    if (b.dataset.hold) { for (const o of ui.$$('[data-hold]')) o.setAttribute('aria-pressed', String(o === b)); diag.log('keep mode', b.dataset.hold); return store.set('ui:hold', b.dataset.hold); }
    if (b.id === 'diagClear') { ui.$('#diagT').value = ''; ui.toast(AD.logCleared); await diag.flush(); await store.del(diag.K); return; }
    if (b.id === 'copy') {
      const lines = (tail ? [`tail ${tail}`] : []).concat(Object.entries(st).filter(([, x]) => x.v || x.note).map(([id, x]) => `${id}: ${x.v || 'note'}${x.v === 'shift' ? ' ' + sign(x.off || 0) : ''}${x.note ? ' «' + x.note + '»' : ''}`));
      if (!lines.length) { ui.toast(AD.none); return; }
      const text = lines.join('\n');
      try { await navigator.clipboard.writeText(text); } catch { const t = document.createElement('textarea'); t.value = text; document.body.append(t); t.select(); document.execCommand('copy'); t.remove(); }
      ui.toast(AD.copied(n(lines.length))); return;
    }
    const el = b.closest('[data-id]'); if (!el) return; const id = el.dataset.id, x = (st[id] ||= {});
    if (b.dataset.v) { x.v = x.v === b.dataset.v ? null : b.dataset.v; for (const o of ui.$$('[data-v]', el)) o.setAttribute('aria-pressed', String(o.dataset.v === x.v)); save(); prog(); return; }
    const v = R.verses.find(q => vid(q) === id); if (!v) return;
    if (b.dataset.nudge) { x.off = Math.round(((x.off || 0) + +b.dataset.nudge) * 10) / 10; ui.$('[data-off]', el).textContent = AD.shift(shown(x.off)); save(); }
    // ADM-03: «ما قبلها» ends exactly at the start being checked, «من بدايتها» begins exactly there (8 s and 12 s:
    // the owner could not decide Al-Anfal 53 from 4 s and 6 s, «الجزء المسموع صغير»)
    if ((b.dataset.play || b.dataset.nudge) && col) {
      const it = col.items.find(i => i.id === 'part:' + v[0]), t = v[2] + (x.off || 0), before = b.dataset.play === 'b';
      if (it) audio.play({ key: 'adm:' + id + ':' + (before ? 'b' : 'f'), it, start: Math.max(0, before ? t - 8 : t), end: before ? t : t + 12, title: label(v[1]) });
    }
  });
  main.addEventListener('change', e => { const i = e.target.closest('[data-note]'); if (!i) return; const el = i.closest('[data-id]'); (st[el.dataset.id] ||= {}).note = i.value.trim(); save(); });
})();
