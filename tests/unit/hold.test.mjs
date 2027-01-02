// AUD-53 (TST-108): the silent clip that keeps a locked phone's page sounding during a turn of «الترديد».
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { wav } from '../../site/assets/js/core/audio-session.js';

test('AUD-53: the silent clip is a valid one-second WAV, 8 kHz, 8 bits, mono, all silence', async () => {
  const blob = wav(); assert.equal(blob.type, 'audio/wav');
  const b = new Uint8Array(await blob.arrayBuffer()), v = new DataView(b.buffer), s = o => String.fromCharCode(...b.slice(o, o + 4));
  assert.equal(b.length, 44 + 8000);
  assert.equal(s(0), 'RIFF'); assert.equal(v.getUint32(4, true), b.length - 8);
  assert.equal(s(8), 'WAVE'); assert.equal(s(12), 'fmt '); assert.equal(v.getUint32(16, true), 16);
  assert.equal(v.getUint16(20, true), 1, 'PCM'); assert.equal(v.getUint16(22, true), 1, 'mono');
  assert.equal(v.getUint32(24, true), 8000, 'sample rate'); assert.equal(v.getUint32(28, true), 8000, 'bytes a second');
  assert.equal(v.getUint16(32, true), 1, 'block'); assert.equal(v.getUint16(34, true), 8, 'bits');
  assert.equal(s(36), 'data'); assert.equal(v.getUint32(40, true), 8000);
  assert.ok(b.slice(44).every(x => x === 128), '128 is silence in 8-bit WAV');
  assert.equal((await wav(100).arrayBuffer()).byteLength, 144, 'the length asked for');
});
