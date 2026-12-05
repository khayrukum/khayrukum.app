// Test page (never shipped): «وضع العرض» showing one verse, as the listening page shows it.
// ?v=<sura:aya>&variant=site|nomk|amiri|plain&word=<n>
import * as stage from '../assets/js/core/stage.js';
import { tokens, isMarkToken } from '../assets/js/core/refs.js';
const q = new URLSearchParams(location.search);
const [s, a] = (q.get('v') || '2:18').split(':').map(Number);
const variant = q.get('variant') || 'site';
const CSS = {
  site: '',
  nomk: '.st-text .mk { position: static !important; }',
  amiri: '.st-text { font-family: "Amiri", serif !important; }',
  plain: '',
  lh22: '.stage[data-kind="q"] .st-text { line-height: 2.2 !important; } .st-text .mk { position: static !important; }',
  lh245: '.stage[data-kind="q"] .st-text { line-height: 2.45 !important; } .st-text .mk { position: static !important; }'
};
document.getElementById('variant').textContent = CSS[variant] || '';
const sura = await (await fetch(`../data/quran/${String(s).padStart(3, '0')}.json`)).json();
await document.fonts.load('40px "Amiri Quran"'); await document.fonts.load('40px "Amiri"');
let w = 0; const words = tokens(sura.ayat[a - 1]).map(t => (isMarkToken(t) ? { t, w: 0 } : { t, w: ++w }));
stage.open({ opener: document.getElementById('opener'), onToggle() {}, onPrev() {}, onNext() {}, onLoop() {} }, { ready: false });
stage.show({ id: 'x', kind: 'q', words, spans: [[1, w]], times: [0], t0: 0, t1: 10, vnum: `﴿${a}﴾`, ctx: 'سورة', num: `آية ${a}` });
stage.tick({ playing: false, loop: false, frac: 0.5, phrase: 0, t: 10 * ((+q.get('word') || 1) - 0.5) / w });
if (variant === 'plain') document.getElementById('stText').textContent = sura.ayat[a - 1];
await document.fonts.ready; await new Promise(r => setTimeout(r, 400));
document.body.dataset.ready = '1';
