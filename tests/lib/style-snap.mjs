#!/usr/bin/env node
// docs/plans/2026-12-29-cleanup.md, step 0 (named in TST-155's row): a picture of every computed style the site draws, to prove that a
// clean-up of the stylesheet, the packer or the build changes nothing a reader sees. A tool, not a test: no snapshot is
// committed; the baseline of the tree before the work is kept outside Git.
//
//   node tests/lib/style-snap.mjs <dist> <out.json.gz>            draw every state of <dist> and save it
//   node tests/lib/style-snap.mjs <dist> --against <base.json.gz> draw and compare (exit 1 on any difference)
//   node tests/lib/style-snap.mjs --compare <a.json.gz> <b.json.gz>
//   options: --quick (390 light and 1440 dark only)   --only <regexp of flow names>   --jobs <n> (default 3)
//            --fonts <dir> the page fonts of «المصحف» (default /tmp/kh/allfonts when there, else a stand-in)
//            --unused     list the selectors of the built stylesheet that no element of any state matched
//
// What is recorded: every element of <body> (with <html>), its ::before / ::after / ::placeholder when drawn, every
// computed property. To be stable: the clock and Math.random are fixed, the service worker is blocked, fonts are
// awaited, the DOM is left to be quiet, animations and transitions are taken to their end, the pointer is parked.
// The site is served from a copy of <dist> with the synthetic recitations of media-fixture.mjs, «المصحف» switched on
// and a stand-in for the speech worker, so that the players and the voice check are drawn too.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { createRequire } from 'node:module';
import { createServer } from '../../tools/serve.mjs';
import { makeSite, ROOT } from './media-fixture.mjs';
import { start as planStart, startNew, today } from '../../site/assets/js/core/hifz-logic.js';

const require = createRequire(import.meta.url);

// ---------- arguments ----------
const argv = process.argv.slice(2);
const take = (k, n = 0) => { const i = argv.indexOf(k); if (i < 0) return n ? null : false; const v = argv.splice(i, n + 1); return n ? v[1] : true; };
const QUICK = take('--quick'), UNUSED = take('--unused'), COMPARE = take('--compare');
const ONLY = take('--only', 1), JOBS = +(take('--jobs', 1) || 3), AGAINST = take('--against', 1);
const FONTS = take('--fonts', 1) || (fs.existsSync('/tmp/kh/allfonts/p001.woff2') ? '/tmp/kh/allfonts' : null);

const load = f => JSON.parse(zlib.gunzipSync(fs.readFileSync(f)).toString());

// ---------- compare ----------
function compare(a, b) {
  const out = new Map(); // difference → the states that show it
  const add = (d, state) => { if (!out.has(d)) out.set(d, []); out.get(d).push(state); };
  for (const k of ['fonts']) if (a.meta[k] !== b.meta[k]) console.log(`note: the two snapshots differ in «${k}»: ${a.meta[k]} / ${b.meta[k]}`);
  const styleOf = (snap, i) => { const [sig, vals] = snap.styles[i]; const names = snap.sigs[sig].split(','); const v = vals.split('\u001f'); return new Map(names.map((n, k) => [n, v[k]])); };
  for (const state of new Set([...Object.keys(a.states), ...Object.keys(b.states)])) {
    const x = a.states[state], y = b.states[state];
    if (x && !y && (b.meta.quick || b.meta.only)) continue; // a part of the states, against a full baseline
    if (!x || !y) { add(`the whole state is only in the ${x ? 'first' : 'second'}`, state); continue; }
    if (x.ariaDisabled !== y.ariaDisabled) add(`[aria-disabled] elements: ${x.ariaDisabled} → ${y.ariaDisabled}`, state);
    const ym = new Map(y.els.map(e => [e[0], e])), xm = new Set(x.els.map(e => e[0]));
    for (const [p, cls, i] of x.els) {
      const other = ym.get(p);
      if (!other) { add(`element only in the first: ${p}${cls}`, state); continue; }
      const s = a.styles[i], t = b.styles[other[2]];
      if (a.sigs[s[0]] === b.sigs[t[0]] && s[1] === t[1]) continue;
      const m = styleOf(a, i), n = styleOf(b, other[2]);
      for (const prop of new Set([...m.keys(), ...n.keys()])) if (m.get(prop) !== n.get(prop)) add(`${p}${cls}  ${prop}: ${m.get(prop)} → ${n.get(prop)}`, state);
    }
    for (const [p, cls] of y.els) if (!xm.has(p)) add(`element only in the second: ${p}${cls}`, state);
  }
  for (const [d, states] of out) console.log(`${d}\n    in ${states.length}: ${states.slice(0, 6).join(', ')}${states.length > 6 ? ', …' : ''}`);
  console.log(`${out.size} difference(s) over ${Object.keys(b.states).length} states`);
  return out.size;
}
if (COMPARE) process.exit(compare(load(argv[0]), load(argv[1])) ? 1 : 0);

const [DIST, OUT] = argv;
if (!DIST || !fs.existsSync(path.join(DIST, 'sw.js')) || (!OUT && !AGAINST)) { console.error('usage: style-snap.mjs <dist> <out.json.gz> | <dist> --against <base> | --compare <a> <b>'); process.exit(2); }

// ---------- the served copy ----------
const COPY = fs.mkdtempSync(path.join(os.tmpdir(), 'kh-snap-'));
const media = makeSite();
fs.cpSync(path.resolve(DIST), COPY, { recursive: true });
for (const d of ['data/audio', 'audio']) if (fs.existsSync(path.join(media.dir, d))) fs.cpSync(path.join(media.dir, d), path.join(COPY, d), { recursive: true });
media.cleanup();
{ const c = JSON.parse(fs.readFileSync(path.join(COPY, 'config.json'), 'utf8')); c.audio.enabled = true; c.mushaf = { enabled: true }; fs.writeFileSync(path.join(COPY, 'config.json'), JSON.stringify(c)); }
fs.writeFileSync(path.join(COPY, 'data/asr.json'), '{"model":"test","bytes":1000}');
fs.mkdirSync(path.join(COPY, 'assets/js/rec'), { recursive: true });
// the stand-in hears the first words of page 3 (2:6 …), from the Tanzil text of data/quran/find.json: never typed
const heard = JSON.parse(fs.readFileSync(path.join(ROOT, 'site/data/quran/find.json'), 'utf8')).suras[1].split('|').slice(5, 10).map((v, i) => {
  const w = v.split(' '); if (i === 1) w.splice(2, 1); if (i === 2) w[2] = w[0]; return w.join(' ');
});
fs.writeFileSync(path.join(COPY, 'assets/js/rec/worker.js'), `const P = ${JSON.stringify(heard)}; let id = 0, n = 0;
self.onmessage = ({ data: m }) => {
  if (m.type === 'load') self.postMessage({ type: 'ready' });
  else if (m.type === 'start') { id = m.id; n = 0; }
  else if (m.type === 'pcm') { n++; if (n % 6 === 0 && P[n / 6 - 1]) self.postMessage({ type: 'part', id, marks: '', known: [], text: P[n / 6 - 1] }); }
  else if (m.type === 'end') self.postMessage({ type: 'heard', id: m.id, text: '', marks: '', known: [], ms: 5 });
};`);
const stand = fs.readFileSync(path.join(ROOT, 'site/assets/fonts/amiri-400.woff2'));
const srv = createServer(COPY); await new Promise(r => srv.listen(0, r)); const BASE = `http://localhost:${srv.address().port}/`;

// ---------- seeds (the clock is fixed, so are the days) ----------
const NOW = new Date('2026-12-29T09:00:00Z'), LATER = new Date('2027-01-09T09:00:00Z'), T = today(NOW);
function hifz({ learning = false } = {}) {
  const s = planStart({ preset: 'normal', min: 40, nw: 2, sday: 6, partner: false, anchor: null, groups: [{ pair: 1, pages: Array.from({ length: 24 }, (_, i) => i + 2), str: 'weak' }, { pair: 1, pages: [50, 51], str: 'strong' }] }, T);
  for (const q of [50, 51]) Object.assign(s.pages[q], { t: 'near', S: 3, last: T - 10, learned: T - 30, n: 3, prov: false, hist: ['ok'] });
  s.gmis = [{ id: 'g1', text: 'x', done: false }];
  if (learning) { startNew(s, 6, T, false); s.curSteps = { s1: true }; }
  return s;
}

// ---------- in the page ----------
const PAGE = () => {
  let seed = 7; Math.random = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  let n = 0; if (crypto.randomUUID) crypto.randomUUID = () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`;
};
const CAPTURE = ([root, drop]) => {
  if (drop) document.querySelectorAll(drop).forEach(e => e.classList.remove('mt-idle', 'idle'));
  for (const e of document.querySelectorAll('.meter > span')) if (e.style.inlineSize) e.style.inlineSize = '25%'; // the microphone's level
  for (const e of document.querySelectorAll('#mtMk svg circle')) for (const a of ['cx', 'cy', 'r']) e.setAttribute(a, '1'); // the figure's moving, pulsing points (MTN-14)
  getComputedStyle(document.body).color; // the style is brought up to date, so that a new transition exists
  for (const a of document.getAnimations()) { try { a.finish(); } catch { a.pause(); a.currentTime = 0; } }
  const sigs = [], sigIx = new Map(), styles = [], ix = new Map(), els = [];
  const style = cs => {
    const names = Array.from(cs), sig = names.join(',');
    if (!sigIx.has(sig)) sigIx.set(sig, sigs.push(sig) - 1);
    const vals = names.map(k => cs.getPropertyValue(k)).join('\u001f').replaceAll(location.origin, ''), key = sigIx.get(sig) + '\u001e' + vals;
    if (!ix.has(key)) ix.set(key, styles.push([sigIx.get(sig), vals]) - 1);
    return ix.get(key);
  };
  const pathOf = e => {
    const parts = [];
    for (; e && e !== document.documentElement; e = e.parentElement) parts.unshift(`${e.localName}:${[...e.parentElement.children].filter(c => c.localName === e.localName).indexOf(e)}${e.id ? '#' + e.id : ''}`);
    return parts.join('>') || 'html';
  };
  const start = root ? document.querySelector(root) : null;
  const list = start ? [start, ...start.querySelectorAll('*')] : [document.documentElement, document.body, ...document.body.querySelectorAll('*')];
  for (const e of list) {
    if (e.localName === 'script') continue;
    const p = pathOf(e), c = typeof e.className === 'string' ? e.className : e.getAttribute('class') || '', cls = c.trim() ? ` .${c.trim().split(/\s+/).join('.')}` : '';
    els.push([p, cls, style(getComputedStyle(e))]);
    for (const ps of ['::before', '::after']) { const cs = getComputedStyle(e, ps), content = cs.content; if (content && content !== 'none' && content !== 'normal') els.push([p + ps, cls, style(cs)]); }
    if (e.placeholder) els.push([p + '::placeholder', cls, style(getComputedStyle(e, '::placeholder'))]);
  }
  return { sigs, styles, els, ariaDisabled: document.querySelectorAll('[aria-disabled]').length };
};

// ---------- the output ----------
const snap = { meta: { dist: path.resolve(DIST), build: JSON.parse(fs.readFileSync(path.join(DIST, 'build.json'), 'utf8')).hash, fonts: FONTS ? 'mushaf' : 'stand-in', quick: QUICK, only: ONLY }, sigs: [], styles: [], states: {} };
const sigIx = new Map(), styleIx = new Map();
function keep(name, cap) {
  if (snap.states[name]) throw new Error(`two states are named ${name}`);
  const sm = cap.sigs.map(s => { if (!sigIx.has(s)) sigIx.set(s, snap.sigs.push(s) - 1); return sigIx.get(s); });
  const tm = cap.styles.map(([s, v]) => { const key = sm[s] + '\u001e' + v; if (!styleIx.has(key)) styleIx.set(key, snap.styles.push([sm[s], v]) - 1); return styleIx.get(key); });
  snap.states[name] = { ariaDisabled: cap.ariaDisabled, els: cap.els.map(([p, c, i]) => [p, c, tm[i]]) };
}

// the built stylesheet's selectors, without the states and pseudo-elements a query cannot ask about
const SELECTORS = (() => {
  const css = ['app.css', 'fonts.css'].map(f => fs.readFileSync(path.join(COPY, 'assets/css', f), 'utf8')).join('');
  const out = new Set();
  for (const [, head] of css.matchAll(/(?:^|[{}])([^{}@]+)\{/g)) {
    if (/^(from|to|[\d.]+%)$/.test(head.trim())) continue;
    let depth = 0, last = 0; const s = head.trim();
    for (let i = 0; i <= s.length; i++) { if (s[i] === '(' || s[i] === '[') depth++; else if (s[i] === ')' || s[i] === ']') depth--; else if (i === s.length || (s[i] === ',' && !depth)) { out.add(s.slice(last, i).trim()); last = i + 1; } }
  }
  return [...out];
})();
const askable = s => s.replace(/::(-webkit-)?[\w-]+/g, '').replace(/:(hover|focus-visible|focus|active)\b/g, '').replace(/\s*([>+~])\s*/g, '$1').replace(/(^|[ >+~])(?=$|[ >+~])/g, '$1*') || '*';
const matched = new Set();

// ---------- variants and flows ----------
const phone = (w, h) => ({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true });
const ALL = {
  '390-light': { ...phone(390, 844), colorScheme: 'light' },
  '390-dark': { ...phone(390, 844), colorScheme: 'dark' },
  '844x390-touch': { ...phone(844, 390), colorScheme: 'light' },
  '1440-dark': { viewport: { width: 1440, height: 900 }, colorScheme: 'dark' },
  '390-reduced': { ...phone(390, 844), colorScheme: 'light', reducedMotion: 'reduce' },
};
const VARIANTS = QUICK ? ['390-light', '1440-dark'] : Object.keys(ALL);

const has = (p, s) => p.locator(s).filter({ visible: true }).count().then(n => n > 0);
const tap = async (p, s, i = 0) => { const l = p.locator(s).filter({ visible: true }); if (await l.count() <= i) return false; await l.nth(i).click({ timeout: 4000 }).catch(() => {}); return true; };
const need = async (p, s, i = 0) => { if (!await tap(p, s, i)) throw new Error(`nothing to tap: ${s}`); };

// one card of every kind of round, answered: «اختبار أي مدى» and the exams
async function round(p, s, name) {
  await s(name);
  let did = false;
  for (let i = 0; i < 3; i++) if (await tap(p, '#qs [data-wopen], #qs [data-open]', i)) did = true;
  for (let i = 0; i < 3; i++) await tap(p, `#qs article.q >> nth=${i} >> .grade button >> nth=${i}`);
  if (await tap(p, '#qs [data-act="roll"]')) { await tap(p, '#qs [data-act="rshow"], #qs [data-act="randShow"]'); did = true; }
  if (await tap(p, '#qs [data-act="all"]')) { did = true; await s(name + '-shown'); await tap(p, '#qs [data-act="all"]'); }
  if (await tap(p, '#qs button.fl') || await tap(p, '#qs button.hw')) did = true;
  if (await tap(p, '#qs [data-act="harder"]')) did = true;
  if (await has(p, '#qs [data-act="dmore"]')) {
    await tap(p, '#qs [data-act="dmore"]'); await s(name + '-asked');
    for (let k = 0; k < 2; k++) {   // two cards: the first choice, then the last
      const last = sel => p.locator(sel).filter({ visible: true }).count().then(c => (k ? c - 1 : 0));
      if (await has(p, '#qs [data-pick]')) await tap(p, '#qs [data-pick]', await last('#qs [data-pick]'));
      else if (await has(p, '#qs [data-ord]')) { const c = await p.locator('#qs [data-ord]').count(); for (let i = 0; i < c; i++) { await tap(p, `#qs [data-ord] >> nth=${k ? c - 1 - i : i}`); if (i === 0 && !k) await s(name + '-picking'); } }
      else if (await has(p, '#qs [data-pp]')) { await tap(p, '#qs [data-pp]', await last('#qs [data-pp]')); if (!k) await s(name + '-picking'); await tap(p, '#qs [data-ppos]', await last('#qs [data-ppos]')); }
      else break;
      await s(`${name}-answer${k}`);
      if (!await tap(p, '#qs [data-act="dnext"]')) break;
    }
  } else if (did) await s(name + '-answered');
}

async function folds(p, s, name) {
  if (await tap(p, '#qs [data-folds]')) await s(name + '-open');
  else for (let i = 0; i < 4; i++) await tap(p, '#qs details > summary', i);
}

async function exam(p, go, s, id) {
  await go(`exam/?id=${id}`, '#rounds [data-round]');
  const ids = await p.$$eval('#rounds [data-round]', x => x.map(y => y.dataset.round));
  for (const r of ids) {
    await need(p, `#rounds [data-round="${r}"]`);
    if (r === 'summary') { await s('summary'); await folds(p, s, 'summary'); continue; }
    await round(p, s, r);
  }
}

async function quiz(p, go, s, url) {
  await go(url, '#rounds [role="tab"]');
  const ids = await p.$$eval('#rounds [role="tab"]', x => x.map(y => y.id));
  for (const r of ids) {
    await need(p, '#' + r);
    if (r === 'tab-summary') { await p.waitForFunction(() => document.querySelector('#qs details[data-fold]') && !document.querySelector('#qs [role="status"]')); await s('summary'); await folds(p, s, 'summary'); continue; }
    await round(p, s, r.slice(4));
  }
}

async function player(p, go, s, m) {
  await go(`range/?m=${m}`, '#pp');
  await p.waitForSelector('#rFrom option', { state: 'attached' });
  await s('picker');
  await tap(p, '#tune > summary'); await s('tune');
  await tap(p, '#speedBtn'); await s('speeds'); await tap(p, '#speeds [data-rate="1.25"]');
  await tap(p, '#echoBtn'); await s('echoes'); await tap(p, '#echoes [data-echo="1"]'); await s('echo-on');
  await tap(p, '#echoBtn'); await tap(p, '#echoes [data-echo="0"]');
  // paused, and the bars' positions (set as --p / --w from the time reached, which no two runs share) put at fixed ones
  const still = async () => {
    await p.evaluate(() => { for (const a of document.querySelectorAll('audio')) { a.pause(); a.currentTime = 1.5; } }); await p.waitForTimeout(300);
    await p.evaluate(() => { for (const e of document.querySelectorAll('[style]')) for (const v of ['--p', '--w']) if (e.style.getPropertyValue(v)) e.style.setProperty(v, '25%'); });
  };
  await need(p, '#pp'); await p.waitForFunction(() => document.querySelector('#pp').dataset.s === 'pause', null, { timeout: 15000 });
  await tap(p, '#pp'); await p.waitForTimeout(200); await still(); await s('playing-paused');
  if (await tap(p, 'details[data-read] > summary')) { await s('read-open'); await p.evaluate(() => scrollTo(0, document.documentElement.scrollHeight)); await s('scrolled', { scrolled: true }); await p.evaluate(() => scrollTo(0, 0)); }
  await need(p, '#stageBtn'); await p.waitForSelector('[data-st="close"]'); await p.waitForTimeout(400); await still(); await s('stage', { wake: '.stage' });
  await p.evaluate(() => document.querySelector('.stage')?.classList.add('idle')); await s('stage-idle');
  await p.evaluate(() => document.querySelector('.stage')?.classList.remove('idle'));
  if (await tap(p, '[data-st="toggle"]')) {   // the words being said: paused inside the first phrase
    await p.waitForSelector('.st-text .w.on', { timeout: 4000 }).catch(() => {}); await still(); await s('stage-word', { wake: '.stage' });
  }
  if (await tap(p, '[data-st="memo"]')) await s('stage-memo', { wake: '.stage' });
  if (await tap(p, '[data-st="taf"]')) { await p.waitForTimeout(500); await s('stage-tafsir', { wake: '.stage' }); }
}

const openPlan = async (p, go, seed, idb) => { await idb(seed); await go('plan/', '#main button'); };

const FLOWS = {
  async hub({ p, go, s, idb, ctx }) {
    await go('', '#main a.card'); await s('first');
    await idb({ 'ui:mushaf': { p: 3 }, 'plan:hifz': hifz(), 'range:prefs': { m: 'tuhfa', sel: {}, recent: [], loop: true, rate: 1, tune: {}, pos: { m: 'tuhfa', i: 0 } } });
    await go('', '#cont'); await s('continue');
    await ctx.setOffline(true); await p.evaluate(() => dispatchEvent(new Event('offline'))); await s('offline');
  },
  async install({ p, go, s }) {
    await go('', '#main a.card'); await p.evaluate(() => dispatchEvent(new Event('beforeinstallprompt', { cancelable: true }))); await p.waitForTimeout(200); await s('offer');
  },
  async 'install-ios'({ p, go, s }) {
    await go('', '.install'); await tap(p, '.install [data-install]'); await s('steps');
  },
  async specimen({ p, go, s }) {
    await go('privacy/', '#main section'); await p.evaluate(h => { document.body.innerHTML = h; }, SPECIMEN); await s('rules');
    await p.keyboard.press('Shift'); await p.focus('#spf'); await s('file-focus');
  },
  // the static pages before their script has come
  async skeleton({ ctx, p, s }) {
    await ctx.route('**/*.js', r => r.abort());
    for (const u of ['', 'quiz/', 'mushaf/', 'matn/', 'range/', 'exam/', 'random/', 'plan/', 'history/', 'sura/', 'settings/']) { await p.goto(BASE + u); await s(u.replace('/', '') || 'hub'); }
  },
  async 'theme-and-toast'({ p, go, s }) {
    await go('settings/', 'button[data-theme="dark"]'); await need(p, 'button[data-theme="dark"]'); await s('chosen-dark');
    await need(p, 'button[data-theme="auto"]');
    await p.keyboard.press('Shift'); if (await p.$('input.sr-only')) { await p.focus('input.sr-only'); await s('import-focus'); }
    await p.evaluate(u => import(u).then(m => m.toast('x', { error: true, sticky: true, action: { label: 'y', run() {} } })), BASE + 'assets/js/core/ui.js'); await p.waitForSelector('.toast'); await s('toast-error');
  },
  async pages({ p, go, s }) {
    for (const [u, sel, n] of [['settings/', '#main button', 'settings'], ['about/', '#main details', 'about'], ['privacy/', '#main section', 'privacy'], ['admin/', '#main', 'admin'], ['404.html', 'body', '404'], ['listen/', 'body', 'listen']]) {
      await go(u, sel); await s(n);
      if (n === 'about') { for (let i = 0; i < 3; i++) await tap(p, '#main details > summary', i); await s('about-open'); }
    }
  },
  async sura({ p, go, s }) {
    await go('sura/?s=78', '#suBody details'); await s('78');
    for (let i = 0; i < 2; i++) await tap(p, '#suBody details > summary', i); await s('78-open');
    await go('sura/?s=2', '#suBody details'); await s('2');
    await go('sura/?s=114', '#suBody .stack, #suBody p'); await s('114');
  },
  async 'range-quran'({ p, go, s }) { await player(p, go, s, 'quran'); },
  async 'range-tuhfa'({ p, go, s }) { await player(p, go, s, 'tuhfa'); },
  async 'range-none'({ go, s }) { await go('range/?m=jazariyya', '#main'); await s('no-recitation'); },
  async quiz({ p, go, s }) { await quiz(p, go, s, 'quiz/?by=juz&from=30&to=30'); },
  async 'quiz-baqarah'({ p, go, s }) { await quiz(p, go, s, 'quiz/?by=juz&from=2&to=2'); },
  async 'exam-baqarah'({ p, go, s }) { await exam(p, go, s, 'baqarah-1'); },
  async 'exam-tuhfa'({ p, go, s }) { await exam(p, go, s, 'tuhfa'); },
  async 'exam-jazariyya'({ p, go, s }) { await exam(p, go, s, 'jazariyya'); },
  async random({ p, go, s }) {
    await go('random/', '#newSet'); await s('controls');
    if (!await p.$('#rq')) await need(p, '#newSet');
    await p.waitForSelector('#rq'); await s('question');
    for (let i = 0; i < 16; i++) {
      if (await tap(p, '#play [data-pick]')) { if (i < 4) await s('choice' + i); }
      else {
        await tap(p, '#reveal'); if (i === 0) await s('revealed');
        await tap(p, `#play .grade button >> nth=${i % 3}`); if (i < 3) await s('graded' + i);
      }
      if (await tap(p, '#result')) break;
      await need(p, '#next');
    }
    await s('result');
    if (await tap(p, '#ctl > summary')) await s('settings-open');
  },
  async 'history-review'({ p, go, s, later, quiet }) {
    // every grade is waited for until it shows and is saved: the history drawn later is the same every run
    const grade = async (i, k) => {
      const b = p.locator(`#qs article.q >> nth=${i} >> .grade button >> nth=${k}`); if (!await b.count()) return;
      await b.click(); await p.waitForFunction(([i, k]) => document.querySelectorAll('#qs article.q')[i].querySelectorAll('.grade button')[k].getAttribute('aria-pressed') === 'true', [i, k]); await quiet(); await p.waitForTimeout(150);
    };
    await go('history/', '#main section'); await s('history-empty');
    await go('random/?due=1', '#main section, #main .muted'); await s('review-empty');
    await go('exam/?id=baqarah-1', '#rounds [data-round]');
    const ids = await p.$$eval('#rounds [data-round]', x => x.map(y => y.dataset.round));
    for (const r of ids.filter(x => x !== 'summary').slice(0, 2)) {
      await need(p, `#rounds [data-round="${r}"]`);
      for (let i = 0; i < 4; i++) { await tap(p, '#qs [data-open]', i); await quiet(); await grade(i, 1 + i % 2); }
    }
    await go('quiz/?by=juz&from=30&to=30', '#tab-next'); await need(p, '#tab-next');
    for (let i = 0; i < 3; i++) { await tap(p, '#qs [data-open]', 0); await quiet(); await grade(i, i); }
    await p.waitForTimeout(600);
    await go('history/', '#main .tiles'); await s('history');
    await go('', '#main a.card'); await s('hub-after');
    await later();
    await go('random/?due=1', '#main'); await p.waitForSelector('#rq, #newSet, #main section'); await s('review');
    if (await tap(p, '#reveal')) await s('review-revealed');
    await go('history/', '#main .tiles'); await s('history-later');
  },
  async 'plan-setup'({ p, go, s }) {
    await go('plan/', '#main button'); await s('setup');
    await tap(p, '#main [data-quick]'); await s('setup-chosen');
  },
  async plan({ p, go, s, idb }) {
    await openPlan(p, go, { 'plan:hifz': hifz() }, idb); await s('today');
    for (let i = 0; i < 3; i++) await tap(p, `#main article.q >> nth=${i} >> .grade button >> nth=${i}`);
    await s('today-graded');
    if (await tap(p, '#main [data-mopen]')) { await s('mistake-form'); await p.locator('.addrow input').first().fill('x'); await tap(p, '.addrow button[type=submit]'); await s('mistake-added'); }
    if (await tap(p, '#main [data-act="startnew"]')) await s('learning');
    for (const t of ['map', 'session', 'settings']) {
      await need(p, `[data-tab="${t}"]`); await s(t);
      if (t === 'map') { await tap(p, '#main [data-cell]', 1); await p.waitForTimeout(300); await s('map-cell'); }
      if (t === 'settings' && await tap(p, '#main [data-act="reset"]')) await s('reset-asked');
    }
  },
  async 'plan-learning'({ p, go, s, idb }) {
    await openPlan(p, go, { 'plan:hifz': hifz({ learning: true }) }, idb); await s('steps');
    await tap(p, 'label.task', 1); await s('step-checked');
  },
  async 'matn-tuhfa'({ p, go, s }) {
    await go('matn/', '.mt-b'); await s('page');
    await need(p, '.mt-pg:not(.alt) .mt-b'); await p.waitForSelector('#mtBox'); await p.waitForTimeout(400); await s('sharh');
    await need(p, '.mt-pg:not(.alt) .mt-b[aria-pressed=true]');
    await tap(p, '#mtFull'); await p.waitForTimeout(300); await s('full', { wake: 'body' }); // (sideways the page is already full: no button)
    await p.evaluate(() => document.body.classList.add('mt-idle')); await s('full-idle');
    await p.evaluate(() => document.body.classList.remove('mt-idle'));
    await tap(p, '.mt-pg:not(.alt) .mt-b'); await p.waitForTimeout(400); await s('full-sharh', { wake: 'body' });
  },
  async 'matn-jazariyya'({ p, go, s }) {
    await go('matn/?m=jazariyya&b=10', '.mt-b'); await p.waitForTimeout(500); await s('b10');
    if (!await p.$('#mtBox')) { await need(p, '.mt-pg:not(.alt) .mt-b'); await p.waitForSelector('#mtBox'); }
    await p.waitForTimeout(500); await s('b10-sharh');
  },
  async mushaf({ p, go, s, idb }) {
    await idb({ 'plan:hifz': hifz() });
    await go('mushaf/?p=42', '.mt-pg .w'); await s('p42');
    await go('mushaf/?p=2', '.mt-pg .w'); await s('p2');
    await need(p, '.mt-pg:not(.alt) .w', 3); await p.waitForSelector('#muTaf:not([hidden])');
    await p.waitForFunction(() => document.querySelector('#muTaf').textContent.trim().length > 40); await s('tafsir');
    await tap(p, '#muTafX');
    await tap(p, '#muFull'); await p.waitForTimeout(300); await s('full', { wake: 'body' });
    await p.evaluate(() => document.body.classList.add('mt-idle')); await s('full-idle');
    await p.evaluate(() => document.body.classList.remove('mt-idle'));
    await tap(p, '.mt-pg:not(.alt) .w', 3); await p.waitForTimeout(600); await s('full-tafsir', { wake: 'body' });
    await tap(p, '#muTafX'); await tap(p, '#muFull');
    if (await tap(p, '#muPlay')) {
      await p.waitForSelector('.mu-l .hr', { timeout: 6000 }).catch(() => {});
      await p.evaluate(() => { for (const a of document.querySelectorAll('audio')) a.pause(); }); await p.waitForTimeout(400); await s('playing-paused');
      await tap(p, '#muFull'); await s('playing-full', { wake: 'body' });
    }
  },
  async 'mushaf-free'({ p, go, s }) {
    await go('mushaf/?p=3', '.mt-pg .w');
    await p.waitForSelector('#muFree', { state: 'visible' });
    await need(p, '#muFree'); await p.waitForFunction(() => document.body.classList.contains('mu-free')); await s('start', { wake: 'body' });
    await p.waitForFunction(() => document.querySelectorAll('.mu-l .fo, .mu-l .fw, .mu-l .fm, .mu-l .fn').length > 5, null, { timeout: 15000 }).catch(() => {});
    await p.waitForTimeout(2500); await s('reciting', { wake: 'body' });
    await need(p, '#muFree'); await p.waitForTimeout(1200); await s('result', { wake: 'body' });
  },
  async rec({ p, go, s, idb }) {
    // the voice check's card with a result, on an exam and on the plan
    await idb({ 'exam:baqarah-1': { grades: {}, open: {}, rec: {} } });
    await go('quiz/?by=juz&from=2&to=2', '#tab-next'); await need(p, '#tab-next');
    if (await tap(p, '#qs [data-rec]')) { await p.waitForTimeout(1500); await s('recording'); await tap(p, '#qs [data-rec]'); await p.waitForTimeout(1500); await s('heard'); }
  },
  // the controls that have a hover or a focus ring of their own (their subtree only)
  async 'hover-focus'({ p, go, s }) {
    const both = async sel => {
      const l = p.locator(sel).filter({ visible: true }).first(); if (!await l.count()) return;
      const name = sel.replace(/[^\w-]+/g, '_');
      await l.scrollIntoViewIfNeeded(); await l.hover(); await s(name + '-hover', { root: sel, hovered: true });
      await p.mouse.move(0, 0); await p.keyboard.press('Shift'); await l.focus(); await s(name + '-focus', { root: sel });
      await l.blur();
    };
    await go('', '#main a.card'); await both('a.card');
    await go('quiz/?by=juz&from=30&to=30', '#tab-letters');
    await both('#qzGo .btn'); await both('.chip');
    await need(p, '#tab-letters'); await both('button.fl');
    await need(p, '#tab-hide'); await tap(p, '#qs [data-act="harder"]'); await both('button.hw');
    await go('mushaf/?p=3', '.mt-pg .w');
    if (await tap(p, '#muFree')) { await p.waitForTimeout(1500); await tap(p, '#muFree'); await p.waitForTimeout(800); await both('.btn'); }
    await go('quiz/?by=juz&from=2&to=2', '#tab-next'); await need(p, '#tab-next');
    if (await tap(p, '#qs [data-rec]')) { await p.waitForTimeout(1500); await tap(p, '#qs [data-rec]'); await p.waitForTimeout(1500); await both('.rw'); }
  },
};

// ---------- run ----------
const { chromium } = require('playwright');
// Markup for the rules that the flows above do not reach (loading states, marks of a recitation that the stand-in does
// not earn, states that last a moment): drawn by hand on a real page, so that a change to their rules shows too. No
// specimen for a selector that the site cannot produce (TST-155): removing such a rule must show no difference.
const words = '<span class="mu-l"><span class="w fo">ا</span><span class="w fn">ا</span><span class="w fw">ا</span><span class="w fm">ا</span><span class="w fb">ا</span><span class="w hr hw">ا</span></span>';
const SPECIMEN = `
<div class="plate"></div><div id="app"><main id="main"></main></div><main id="main"><div class="banner">ا</div><section class="lift"><a class="card">ا</a><a class="card">ا</a></section></main>
<div class="soon">ا</div><div class="rounds"></div><p class="aim">ا</p><ul><li>ا</li></ul><button class="btn play" aria-pressed="true">ا</button><p class="hz-run">ا <span class="qf">ا</span></p>
<div class="pin"><div class="nowbar"><div class="now">ا</div></div><div data-read="x">ا</div><div id="rangeP">ا</div></div><button class="ctl" disabled>ا</button><div class="prog"><i>ا</i></div>
<div class="fl-line"><span class="fl-mark">ا</span></div><div class="bayt both"><span class="h">ا</span><span class="h">ا</span></div><a class="btn qz-res">ا</a><div id="qs"></div><div id="qs"><p role="status">ا</p></div>
<div class="stage ready" data-kind="x"><div class="st-top"><span class="st-tools fade"></span></div><button class="st-big">ا</button><div class="st-body scroll"><div class="st-text wrap in"><span class="h">ا</span><span class="review">ا</span><span class="w on hid">ا</span></div></div></div>
<div class="mu mu-free"><div class="mt-pg r"><div class="ph">ا</div><div class="mu-ln"><div class="mu-h"><span>ا</span></div><div class="mu-l mu-b">ا</div>${words}</div></div></div>
<div class="mu"><div class="mt-pg l"><div class="mu-ln">${words}</div></div></div><div class="meas"><div class="mu-l"><span class="mu-r">ا</span></div><span class="h">ا</span></div>
<div class="mu-frv"><button class="btn small g skip">ا</button><button class="btn small g ok">ا</button><button class="btn small g mid">ا</button><button class="btn small g bad">ا</button></div>
<div class="mt-imm mu-open"><div class="mt-sp"></div><div class="mt-sp"><span class="w">ا</span></div><div class="mt-nav"><button class="btn primary" id="muPlay">ا</button></div><p id="mtRev">ا</p></div>
<div><label class="btn">ا</label><input type="file" class="sr-only" id="spf"></div><div><main id="main"></main><footer id="footer">ا</footer></div>`;
// what a flow needs of its context beyond the variant
const OPTS = { 'install-ios': { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' } };
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--font-render-hinting=none'] });
const failed = [];
async function flow(variant, name) {
  const ctx = await browser.newContext({ ...ALL[variant], ...OPTS[name], serviceWorkers: 'block', permissions: ['microphone'], locale: 'ar-EG', timezoneId: 'Africa/Cairo' });
  try {
    if (!FONTS) await ctx.route('**/assets/mushaf/*', r => r.fulfill({ body: stand, contentType: 'font/woff2' }));
    else await ctx.route('**/assets/mushaf/*', r => r.fulfill({ path: path.join(FONTS, r.request().url().split('/').pop().split('?')[0]), contentType: 'font/woff2' }));
    await ctx.addInitScript(PAGE);
    const p = await ctx.newPage(); p.setDefaultTimeout(15000);
    const errors = []; p.on('pageerror', e => errors.push(e.message));
    await p.clock.setFixedTime(NOW);
    const quiet = () => p.evaluate(() => new Promise(done => {
      let t; const end = () => { o.disconnect(); clearTimeout(cap); document.fonts.ready.then(done); };
      const o = new MutationObserver(() => { clearTimeout(t); t = setTimeout(end, 250); }); o.observe(document, { subtree: true, childList: true, attributes: true, characterData: true });
      const cap = setTimeout(end, 3000); t = setTimeout(end, 250);
    }));
    const go = async (url, sel) => { await p.goto(BASE + url); await p.waitForSelector(sel, { state: 'attached' }); await p.waitForLoadState('networkidle'); await quiet(); };
    const s = async (state, { wake = null, root = null, hovered = false, scrolled = false } = {}) => {
      if (!hovered) await p.mouse.move(0, 0);
      if (!root && !scrolled) await p.evaluate(() => scrollTo(0, 0));
      await quiet(); await p.waitForLoadState('networkidle');
      keep(`${name}/${state} @${variant}`, await p.evaluate(CAPTURE, [root, wake]));
      if (UNUSED) for (const x of await p.evaluate(list => list.filter(([, q]) => { try { return document.querySelector(q); } catch { return false; } }).map(x => x[0]), SELECTORS.filter(x => !matched.has(x)).map(x => [x, askable(x)]))) matched.add(x);
    };
    // records of the store, as the site's own version of the database has it
    const idb = async kvs => {
      await p.goto(BASE + 'config.json');
      await p.evaluate(kvs => new Promise((res, rej) => {
        const r = indexedDB.open('khayrukum', 1);
        r.onupgradeneeded = () => { const db = r.result; db.createObjectStore('kv'); const ev = db.createObjectStore('events', { keyPath: 'id' }); ev.createIndex('t', 't'); ev.createIndex('qid', 'qid'); ev.createIndex('src', 'src'); };
        r.onerror = () => rej(r.error);
        r.onsuccess = () => { const db = r.result, tx = db.transaction('kv', 'readwrite'); for (const [k, v] of Object.entries(kvs)) tx.objectStore('kv').put(v, k); tx.oncomplete = () => { db.close(); res(); }; };
      }), kvs);
    };
    await FLOWS[name]({ p, ctx, go, s, idb, quiet, later: () => p.clock.setFixedTime(LATER) });
    if (errors.length) failed.push(`${name} @${variant}: page errors: ${errors.join(' | ')}`);
  } catch (e) {
    failed.push(`${name} @${variant}: ${String(e.message).split('\n')[0]}`);
  } finally { await ctx.close().catch(() => {}); }
}

const t0 = Date.now();
const jobs = VARIANTS.flatMap(v => Object.keys(FLOWS).filter(f => !ONLY || new RegExp(ONLY).test(f)).map(f => [v, f]));
await Promise.all(Array.from({ length: JOBS }, async () => { for (let j; (j = jobs.shift());) await flow(...j); }));
await browser.close(); srv.close(); fs.rmSync(COPY, { recursive: true, force: true });
// the states in one order, whatever order the workers finished in
snap.states = Object.fromEntries(Object.entries(snap.states).sort(([a], [b]) => (a < b ? -1 : 1)));

const file = OUT || path.join(os.tmpdir(), `style-snap-${process.pid}.json.gz`);
fs.writeFileSync(file, zlib.gzipSync(JSON.stringify(snap)));
const els = Object.values(snap.states).reduce((a, x) => a + x.els.length, 0);
const aria = Object.values(snap.states).reduce((a, x) => a + x.ariaDisabled, 0);
console.log(`${Object.keys(snap.states).length} states, ${els} elements, ${snap.styles.length} different styles, [aria-disabled] in all states: ${aria}; mushaf fonts: ${snap.meta.fonts}; ${Math.round((Date.now() - t0) / 1000)} s; ${file} (${(fs.statSync(file).size / 1048576).toFixed(1)} MB)`);
if (UNUSED) console.log(`selectors no element matched (${SELECTORS.length - matched.size} of ${SELECTORS.length}):\n${SELECTORS.filter(x => !matched.has(x)).join('\n')}`);
if (failed.length) console.log(`FLOWS THAT FAILED (${failed.length}) — the snapshot is not complete:\n${failed.join('\n')}`);
const diff = AGAINST ? compare(load(AGAINST), snap) : 0;
if (AGAINST && !OUT) fs.rmSync(file, { force: true });
process.exit(failed.length ? 2 : diff ? 1 : 0);
