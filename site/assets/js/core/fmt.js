// Formatting (GEN-03): Arabic-Indic digits, no grouping, «٫» decimals, «٪», Arabic Gregorian dates.
const NF = new Intl.NumberFormat('ar-EG', { useGrouping: false });
const NF1 = new Intl.NumberFormat('ar-EG', { useGrouping: false, maximumFractionDigits: 2 });

export const n = x => NF.format(x);
// GEN-10: a typed number is read in Arabic-Indic, Persian or Latin digits, and shown in Arabic-Indic ones
export const digits = s => String(s ?? '').replace(/[0-9]/g, d => String.fromCharCode(0x660 + +d));
export const num = s => { const t = String(s ?? '').replace(/[\u0660-\u0669\u06F0-\u06F9]/g, d => d.charCodeAt(0) & 15).trim(); return /^\d+$/.test(t) ? +t : NaN; };
// GEN-11: Arabic number agreement. `f` = [the phrase for one, for two, the plural (3–10), the accusative singular
// (11–99), the singular (0, hundreds)]; `k` is a number or a string from n().
export const noun = (k, f, x = num(k), r = x % 100) => f[x === 1 ? 0 : x === 2 ? 1 : r > 10 ? 3 : r > 2 ? 2 : 4];
export const count = (k, f, x = num(k)) => (x && x < 3 ? '' : `${typeof k === 'number' ? n(k) : k} `) + noun(k, f);
export const dec = x => NF1.format(x);
export const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
export const npct = (a, b) => n(pct(a, b));
export const rate = r => `${dec(r)}×`;
export const mb = bytes => dec(Math.round((bytes / 1048576) * 10) / 10);

export function clock(sec) {
  sec = Math.max(0, Math.floor(sec || 0));
  const m = Math.floor(sec / 60), s = sec % 60;
  return `${n(m)}:${n(Math.floor(s / 10))}${n(s % 10)}`;
}
export const weekday = t => new Date(t).toLocaleDateString('ar-EG', { weekday: 'long' });
export const dayMonth = t => new Date(t).toLocaleDateString('ar-EG', { day: 'numeric', month: 'long' });
export const fullDate = t => new Date(t).toLocaleDateString('ar-EG', { day: 'numeric', month: 'long', year: 'numeric' });
export const time = t => new Date(t).toLocaleTimeString('ar-EG', { hour: 'numeric', minute: '2-digit' });
/** A coming day: «غدًا», the weekday within a week, otherwise the date. */
export function soon(t, words, now = Date.now()) {
  const d0 = new Date(now); d0.setHours(0, 0, 0, 0);
  const d1 = new Date(t); d1.setHours(0, 0, 0, 0);
  const days = Math.round((d1 - d0) / 86400000);
  return days <= 0 ? words.today : days === 1 ? words.tomorrow : days <= 6 ? weekday(t) : dayMonth(t);
}
/** HUB-04: weekday if within 6 days, otherwise the date. */
export function when(t, now = Date.now()) {
  const d0 = new Date(now); d0.setHours(0, 0, 0, 0);
  const d1 = new Date(t); d1.setHours(0, 0, 0, 0);
  const days = Math.round((d0 - d1) / 86400000);
  return days <= 6 ? weekday(t) : dayMonth(t);
}
export const dayKey = t => { const d = new Date(t); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
export const isoDate = (t = Date.now()) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
/** Escape text for HTML (NFR-PRV-05). */
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ESC[c]);
