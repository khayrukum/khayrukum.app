// REC-20 «سجل الجهاز»: the ring of the last 80 lines, written after the UI, and a log that never breaks the page.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { log, flush, ring, io, K } from '../../site/assets/js/core/diag.js';

// the page's own events (pagehide, pageshow), as the browser gives them to diag.js on its first line
const win = new EventTarget(); globalThis.addEventListener ??= win.addEventListener.bind(win);
const mem = new Map();
io.get = async k => mem.get(k); io.set = async (k, v) => { mem.set(k, v); };

test('REC-20: the ring keeps the last 80 lines, oldest first', async () => {
  assert.deepEqual(ring(null, ['a']), ['a']);
  const r = ring(Array.from({ length: 79 }, (_, i) => 'o' + i), ['x', 'y']);
  assert.equal(r.length, 80); assert.equal(r[0], 'o1'); assert.equal(r.at(-1), 'y');
  for (let i = 0; i < 100; i++) log('mic ask', i);
  await flush();
  const got = mem.get(K);
  assert.equal(got.length, 80);
  assert.match(got.at(-1), /^\d\d:\d\d:\d\d\.\d{3} mic ask 99$/);
  assert.match(got[0], / mic ask 20$/, 'the first page line and the oldest asks fell out');
});

test('REC-20: written later, not at the call; nothing waiting means no write', async () => {
  let writes = 0; const set = io.set; io.set = async (k, v) => { writes++; return set(k, v); };
  log('track ended'); assert.equal(writes, 0, 'the call itself does not write');
  await flush(); assert.equal(writes, 1); assert.match(mem.get(K).at(-1), / track ended$/);
  await flush(); assert.equal(writes, 1, 'nothing new: no write');
  io.set = set;
});

test('REC-20: survives a failing store, a value that cannot be written as JSON, and a missing browser', async () => {
  const { get, set } = io;
  io.get = async () => { throw new Error('blocked'); };
  log('ctx', 'interrupted'); await flush();               // no throw, no rejection
  io.get = get; io.set = () => { throw new Error('quota'); };
  log('x'); await flush();
  io.set = set;
  const c = {}; c.c = c; assert.doesNotThrow(() => log('loop', c));
  log('after'); await flush(); assert.match(mem.get(K).at(-1), / after$/, 'logging goes on after the failures');
});

test('DATA-54 (review 2026-12-23): a page left while a write waits, or between its read and its write, does not write; the lines wait and are written when it comes back', async () => {
  const { get, set } = io; let writes = 0, reads = 0, go;
  io.set = async (k, v) => { writes++; return set(k, v); };
  // left during the read
  io.get = k => { reads++; return new Promise(r => { go = () => r(get(k)); }); };
  log('between'); const f1 = flush(); await new Promise(r => setTimeout(r, 0));
  assert.equal(reads, 1); win.dispatchEvent(new Event('pagehide')); go(); await f1;
  assert.equal(writes, 0, 'not written after the read: the page had been left');
  // a write already queued behind another when the page is left: not even read
  io.get = get; win.dispatchEvent(new Event('pageshow'));
  log('queued'); const f2 = flush(); win.dispatchEvent(new Event('pagehide')); await f2;
  assert.equal(writes, 0, 'not written'); assert.equal(reads, 1, 'and the database not read');
  // back from the back-forward cache: both lines are written, in order
  win.dispatchEvent(new Event('pageshow')); log('back'); await flush();
  assert.equal(writes, 1); assert.deepEqual(mem.get(K).slice(-3).map(x => x.replace(/^\S+ /, '')), ['between', 'queued', 'back']);
  Object.assign(io, { get, set });
});

test('REC-20, DATA-51: the log is not in the backup and the module stays small', () => {
  // (since 2026-12-23 with the other device-only keys, admin:review and admin:open: one list, deleted from the export)
  const bk = fs.readFileSync(new URL('../../site/assets/js/core/backup.js', import.meta.url), 'utf8');
  assert.match(bk, /const DEVICE_ONLY = \[[^\]]*'diag:log'/); assert.match(bk, /for \(const k of DEVICE_ONLY\) delete kv\[k\]/);
  const src = fs.readFileSync(new URL('../../site/assets/js/core/diag.js', import.meta.url), 'utf8').replace(/^\s*\/\/.*\n/gm, '').replace(/\/\*\*.*\*\/\n/g, '').replace(/^\s+/gm, '');
  // 1000 B until the DATA-54 guard (skip the write once `pagehide` fired) took it to ≈1.1 KB (2026-12-23); 1200 B
  // since the guard is checked again before the read and the write, the lines put back (review 2026-12-23: 1189 B)
  assert.ok(src.length < 1200, 'diag.js as built (no comments, no indentation): ' + src.length + ' B');
});
