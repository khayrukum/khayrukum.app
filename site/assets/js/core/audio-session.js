// Media Session (AUD-14, AUD-43, AUD-44): what the lock screen and a car show of the player, and their buttons.
// The listening page hands it to the player (audio.useSession); pages that only play an answer do not carry it.
import { S } from './strings.ar.js';
import { url } from './base.js';

export function session(a) {
  const ms = navigator.mediaSession, st = a.st;
  const set = (k, f) => { try { ms.setActionHandler(k, f); } catch { /* unsupported */ } };
  set('play', a.resume); set('pause', a.pause); set('stop', a.stop);
  set('seekbackward', d => a.skip(-(d?.seekOffset || 5))); set('seekforward', d => a.skip(d?.seekOffset || 5));
  set('previoustrack', a.prev); set('nexttrack', a.next);
  set('seekto', d => d?.seekTime != null && (a.clock()?.seek ? a.clock().seek(d.seekTime) : a.seek(d.seekTime)));
  let metaSrc = null;
  function pos() {
    const el = a.el(); if (!el) return;
    try {
      // AUD-53: a turn of «الترديد» whose silence sounds is part of the playing (the lock screen keeps the player); its
      // pause ends the turn. With `timer` nothing sounds: «paused» is the truth
      ms.playbackState = st.playing || (st.held?.s && !st.held.p) ? 'playing' : st.item ? 'paused' : 'none';
      // AUD-43: a page that plays a range gives the range's own clock (audio.setClock)
      const c = a.clock()?.now(), d = c ? c.dur : a.duration(), t = c ? c.time : a.rel();
      if (d && ms.setPositionState) ms.setPositionState({ duration: d, playbackRate: el.playbackRate || 1, position: Math.max(0, Math.min(t, d)) });
    } catch { /* ignore */ }
  }
  function meta() {
    if (!st.item) return;
    try {
      const title = st.item.title + (st.loop ? S.listen.looping : ''), artist = st.item.artist || S.listen.artist, album = st.item.album || S.listen.album;
      const src = a.artwork() || url('assets/icons/icon-512.png'), m = ms.metadata;
      // AUD-44: from verse to verse only the words change: the same metadata object keeps its picture, so a car does
      // not take the picture away and bring it back at every verse
      if (m && metaSrc === src) { if (m.title !== title) m.title = title; if (m.artist !== artist) m.artist = artist; if (m.album !== album) m.album = album; }
      else { ms.metadata = new MediaMetadata({ title, artist, album, artwork: [{ src, sizes: '512x512', type: 'image/png' }] }); metaSrc = src; }
    } catch { /* ignore */ }
    pos();
  }
  return { meta, pos, silence };
}
// AUD-53: the silent clip that keeps a locked phone's page sounding during a turn: one second of silence as a WAV
// (8 kHz, 8 bits, mono; 128 is silence; the numbers little-endian, as on every phone), made on the device once and
// played from a blob URL (CSP media-src blob:). 65537 = PCM, one channel; 524289 = one byte a sample, 8 bits.
export const wav = (n = 8000) => new Blob(['RIFF', new Uint32Array([36 + n]), 'WAVEfmt ', new Uint32Array([16, 65537, 8000, 8000, 524289]), 'data', new Uint32Array([n]), new Uint8Array(n).fill(128)], { type: 'audio/wav' });
let su = null; const silence = () => (su ||= URL.createObjectURL(wav()));
