// REC-20 «سجل الجهاز»: the last 80 lines of what the phone did (microphone, audio session, player), kept on this
// device only (kv `diag:log`, not in the backup), shown and copied on /admin/. Nothing is sent. Written after the UI
// (300 ms later, one write at a time; at once when the screen locks — hidden without `pagehide`); never throws. log(kind, text?)
// DATA-54: a page being left (`pagehide`, until `pageshow`) does not reopen the database (it once held the next page
// on storage); its last lines wait in memory and are written if the page comes back from the back-forward cache.
import * as store from './store.js';
export const K = 'diag:log', io = { get: store.get, set: store.set };
let q = [], t = 0, p = Promise.resolve(), f = 1, g = 0;
/** The stored lines and the new ones, the last 80. Pure. */
export const ring = (a, b) => (Array.isArray(a) ? a : []).concat(b).slice(-80);
export function log(k, x) {
  try {
    // the first line of a page: the place, the iOS version, installed app or browser tab, online
    if (f) try { f = 0; addEventListener('pagehide', () => { g = 1; }); addEventListener('pageshow', () => { g = 0; }); addEventListener('visibilitychange', () => document.hidden && flush()); const m = /OS (\d+)_/.exec(navigator.userAgent); log('page', `${new Date().toDateString()} ${location.pathname} ${m ? 'ios' + m[1] : '-'} ${matchMedia('(display-mode: standalone)').matches || navigator.standalone ? 'app' : 'tab'} ${navigator.onLine ? 'on' : 'off'}line`); } catch {}
    const d = new Date();
    q.push(d.toTimeString().slice(0, 8) + '.' + String(d % 1e3).padStart(3, 0) + ' ' + k + (x == null ? '' : ' ' + x));
    t ||= setTimeout(flush, 300);
  } catch {}
}
export function flush() {
  t = 0; if (g) return p; const b = q; q = [];
  // DATA-54 (review 2026-12-23): a page left while this write waited, or between its read and its write, does not
  // open the database again: its lines go back to the queue
  const w = () => g && (q = b.concat(q));
  return (p = p.then(async () => { if (!b.length || w()) return; const a = await io.get(K); w() || await io.set(K, ring(a, b)); }).catch(() => {}));
}
