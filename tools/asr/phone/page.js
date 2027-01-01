// REC-29: the trial page. One recitation (a reader's clips one after another, at the speed they were said, or the microphone)
// followed word by word by khatma, alone or with a second model that confirms its mistakes: when each mark is on the screen,
// what each pass costs, how long the models take to start, how much memory they hold. Served by tools/asr/phone.mjs.
// The sound stays in this page's memory: what is sent to the laptop is times, marks and sizes.
import { clock } from './heap.js';
import { follower, follow, listener, places } from '../stream.mjs';
import { chain } from '../delays.mjs';
import { compare } from '/site/assets/js/core/recite-check.js';
import { KNOWN_TH } from '/site/assets/js/core/recite.js';
import { resample } from '/site/assets/js/rec/live.js';

const $ = s => document.querySelector(s), q = new URLSearchParams(location.search), say = t => { $('#state').textContent = t; };
const send = (what, o) => fetch('/phone/' + what, { method: 'POST', body: JSON.stringify(o) }).catch(() => {});
const sleep = ms => new Promise(f => setTimeout(f, ms)), json = u => fetch(u).then(r => r.json());
const WHISPER = 'whisper-base-ar-quran', RATE = 16000;
const NAME = { o: 'right', n: 'near', w: 'wrong', m: 'missing', u: 'unheard' }, isBad = m => m === 'wrong' || m === 'missing';
// as recite.js lets a word off that the known text finds likely enough
const soft = (c, k) => ((c === 'w' || c === 'm') && k?.[1] >= KNOWN_TH ? 'n' : c);

/** A model on several cores may never answer (REC-16): said, not waited for. */
const late = (p, secs, what) => { let t; return Promise.race([p, new Promise((_, no) => { t = setTimeout(() => no(new Error(`no answer in ${secs} s: ${what}`)), secs * 1000); })]).finally(() => clearTimeout(t)); };

/** A worker that answers each message by its number. */
function model(url) {
  const w = new Worker(url, { type: 'module' }), wait = new Map(); let n = 0;
  w.onerror = e => wait.forEach(x => x.no(new Error(e.message || 'worker')));
  w.onmessage = ({ data: m }) => { const x = wait.get(m.id ?? 0); if (!x) return; wait.delete(m.id ?? 0); if (m.type === 'error') x.no(new Error(m.message)); else x.ok(m); };
  const ask = (m, id, move) => late(new Promise((ok, no) => { wait.set(id, { ok, no }); w.postMessage(id ? { ...m, id } : m, move || []); }), 90, url + ' ' + m.type);
  return { load: threads => ask({ type: 'load', threads }, 0), hear: x => ask({ type: 'hear', x }, ++n, [x.buffer]) };
}

/** The site's own speech worker. */
function whisper() {
  const w = new Worker('/site/assets/js/rec/worker.js', { type: 'module' }), on = {};
  w.onerror = e => on.error?.(new Error(e.message || 'worker'));
  w.onmessage = ({ data: m }) => (m.type === 'error' ? on.error?.(new Error(m.message)) : on[m.type]?.(m));
  return {
    on, post: (m, move) => w.postMessage(m, move || []),
    load: threads => late(new Promise((ok, no) => {
      const t0 = clock(); let last = t0, bytes = 0; on.progress = m => { last = clock(); bytes = m.loaded; };
      on.error = no; on.ready = () => ok({ bytes, transfer: last - t0, start: clock() - last }); w.postMessage({ type: 'load', model: WHISPER, single: threads === 1 }); // on several it takes up to 4, as the site would (rec/worker.js)
    }), 120, 'whisper load')
  };
}

async function wav(name) {
  const b = await fetch('/phone/clips/' + name).then(r => r.arrayBuffer()), d = new Int16Array(b, 44), x = new Float32Array(d.length);
  for (let i = 0; i < d.length; i++) x[i] = d[i] / 32768; return x;
}

/** The sound of a recitation that is still going on. */
function source(sound) {
  let over = false, t0 = 0, n = 0, wake = null; // before it starts nothing of it can be heard
  if (sound) return {
    start() { t0 = clock(); }, now: () => (t0 ? (clock() - t0) / 1000 : 0), secs: () => sound.length / RATE, slice: (a, b) => sound.slice(Math.floor(a * RATE), Math.floor(b * RATE)),
    have() { return Math.min(sound.length, Math.floor(this.now() * RATE)); },
    async until(t) { const ms = (t - this.now()) * 1000; if (ms > 0) await sleep(ms); }, get t0() { return t0; }
  };
  let all = new Float32Array(RATE * 130); const ear = listener(RATE);
  return {
    voice: ear.at,
    start() { t0 = clock(); }, now: () => (t0 ? (clock() - t0) / 1000 : 0), secs: () => (over ? n / RATE : Infinity), slice: (a, b) => all.slice(Math.floor(a * RATE), Math.min(n, Math.floor(b * RATE))),
    push(x) { if (n + x.length <= all.length) { all.set(x, n); n += x.length; ear.push(x); } }, have: () => n,
    stop() { over = true; wake?.(); }, until(t) { return new Promise(f => { const ms = (t - this.now()) * 1000; if (ms <= 0 || over) return f(); wake = f; setTimeout(f, ms); }); }, get t0() { return t0; },
    clear() { all = null; }
  };
}

async function record(src, onBlock) {
  const ac = new AudioContext(), stream = await navigator.mediaDevices.getUserMedia({ audio: true }); await ac.resume();
  const s = ac.createMediaStreamSource(stream), p = ac.createScriptProcessor(4096, 1, 1), mute = ac.createGain(); mute.gain.value = 0;
  p.onaudioprocess = e => { const x = resample(e.inputBuffer.getChannelData(0), ac.sampleRate); src.push(x); onBlock(x); };
  s.connect(p); p.connect(mute); mute.connect(ac.destination); src.start();
  return () => { p.disconnect(); s.disconnect(); stream.getTracks().forEach(t => t.stop()); return ac.close(); };
}

async function memory() {
  const t = clock(); try {
    const m = await Promise.race([performance.measureUserAgentSpecificMemory(), sleep(60000).then(() => { throw new Error('no answer in 60 s'); })]);
    return { bytes: m.bytes, parts: m.breakdown.filter(b => b.bytes).map(b => [b.types.join('+'), b.attribution.map(a => a.scope).join('+'), b.bytes]), ms: clock() - t };
  } catch (e) { return { error: String(e?.message || e) }; }
}

async function run(kind, threads, set, mic) {
  const id = `${kind}x${threads}-${mic ? 'mic' : set}-${Date.now()}`, out = { id, kind, threads, set, mic: !!mic, page: '', models: {}, hidden: false, work: [], first: [], second: [], heaps: {} };
  const step = async s => { say(s); await send('event', { id, step: s }); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) out.hidden = true; });
  try { out.lock = !!(await navigator.wakeLock.request('screen')); } catch (e) { out.lock = String(e); }
  const h = await navigator.userAgentData?.getHighEntropyValues(['model', 'platformVersion', 'fullVersionList']).catch(() => null), bat = async () => { const b = await navigator.getBattery?.(); return b ? [b.level, b.charging] : null; };
  out.device = { model: h?.model, os: `${h?.platform} ${h?.platformVersion}`, browser: h?.fullVersionList, cores: navigator.hardwareConcurrency, isolated: crossOriginIsolated }; out.battery = [await bat()];

  const list = await json('/phone/chain.json?set=' + (mic ? 'mic' : set)), c = mic ? { words: list.flatMap(([x]) => x.expected), verses: [] } : chain(list);
  await step(`${kind}, ${threads} core(s): starting khatma`);
  const first = model('khatma.js'); out.models.khatma = await first.load(threads); out.heaps.khatma = out.models.khatma.heap;
  let second = null;
  if (kind !== 'khatma') { await step(`${kind}: starting the second model`); second = kind === 'whisper' ? whisper() : model('tajweed.js'); out.models[kind] = await second.load(threads); out.heaps[kind] = out.models[kind].heap || 0; }
  let sound = null;
  if (!mic) { const xs = []; for (const [x] of list) xs.push(await wav(x.wav)); sound = new Float32Array(Math.round(c.secs * RATE)); let o = 0; list.forEach(([x], i) => { sound.set(xs[i].subarray(0, Math.min(xs[i].length, sound.length - Math.round(o * RATE))), Math.round(o * RATE)); o += x.secs; }); }
  const src = source(sound), rel = t => (t - src.t0) / 1000;

  // the words, and when a mark is on the screen
  const spans = c.words.map(w => { const e = document.createElement('span'); e.textContent = w; $('#words').append(e, ' '); return e; }), pending = new Set(), state2 = new Map();
  const drawn = f => requestAnimationFrame(() => setTimeout(() => f(rel(clock()))));
  const show = w => { const e = spans[w]; if (!pending.has(w)) return; const s = state2.get(w); if (!second) e.className = 'bad'; else if (s && s !== 'unheard') e.className = isBad(s) ? 'bad' : 'right'; else e.className = 'wait'; };
  const mark1 = m => { for (const [w, x] of m) { if (isBad(x)) { pending.add(w); show(w); } else spans[w].className = 'right'; } drawn(t => m.forEach(([w, x]) => out.first.push([w, x, t]))); };
  const mark2 = m => { m = m.filter(([w, x]) => state2.get(w) !== x); for (const [w, x] of m) { state2.set(w, x); show(w); } drawn(t => m.forEach(([w, x]) => out.second.push([w, x, t]))); };

  // the second model
  let feed = null, done = Promise.resolve(), sent = 0;
  if (kind === 'whisper') {
    second.on.work = m => { out.work.push({ kind: m.kind, sound: m.sound, ok: m.ok, start: rel(m.start), end: rel(m.end) }); out.heaps.whisper = Math.max(out.heaps.whisper, m.heap); };
    second.on.part = m => mark2([...m.marks].map((x, i) => [i, NAME[soft(x, m.known?.[i])]]));
    done = new Promise((ok, no) => { second.on.error = no; second.on.heard = m => {
      const r = compare(c.words, m.text, false, false, new Set(m.holes)), lost = new Set(m.lost);
      mark2(r.words.map((x, i) => [i, lost.has(i) ? 'unheard' : NAME[soft(x.state[0], m.known?.[i])]])); ok();
    }; });
    done.catch(() => {});
    second.post({ type: 'start', id: 1, model: WHISPER, rate: RATE, words: c.words });
    if (!mic) feed = setInterval(() => { for (const have = src.have(); sent + 1365 <= have; sent += 1365) { const x = sound.slice(sent, sent + 1365); second.post({ type: 'pcm', id: 1, x }, [x.buffer]); } }, 40); // blocks as long as the microphone's (4096 at 48 kHz)
  }
  const verse = v => { // tajweed-v2 hears a verse once khatma has settled its last word. Its judge is not here: every word counts as confirmed
    const i = c.verses.indexOf(v), x = src.slice(v.start, Math.min(src.now(), c.verses[i + 1]?.start ?? c.secs));
    done = done.then(() => second.hear(x)).then(m => { out.work.push({ kind: 'hear', sound: x.length / RATE || m.r.times.at(-1), ok: true, start: rel(m.start), end: rel(m.end) }); out.heaps.tajweed = Math.max(out.heaps.tajweed, m.heap); mark2(c.words.map((_, w) => [w, 'wrong']).slice(v.from, v.to)); });
  };

  await sleep(1500);
  const f = follower(c.words, { start: mic ? 1 : 0 }), asked = new Set(); let close = null;
  if (mic) {
    close = await record(src, x => { if (kind === 'whisper') second.post({ type: 'pcm', id: 1, x }, [x.buffer]); });
    $('#stop').hidden = false; $('#stop').onclick = () => src.stop(); setTimeout(() => src.stop(), 120000); await step(`${kind}: recite now, then press Stop`);
  } else { src.start(); await step(`${kind}: measuring, ${Math.round(c.secs)} s`); }
  out.passes = await follow(f, { now: src.now, until: t => src.until(t), secs: src.secs, voice: src.voice, onMarks: m => {
    mark1(m); if (kind === 'tajweed') for (const v of c.verses) if (!asked.has(v) && f.marks.slice(v.from, v.to).every(Boolean)) { asked.add(v); verse(v); }
  }, hear: async (a, b) => { const m = await first.hear(src.slice(a, b)); out.heaps.khatma = Math.max(out.heaps.khatma, m.heap); return m.r; } });
  clearInterval(feed); $('#stop').hidden = true; await close?.();
  if (kind === 'whisper') { if (!mic && sent < sound.length) { const x = sound.slice(sent); second.post({ type: 'pcm', id: 1, x }, [x.buffer]); } second.post({ type: 'end', id: 1 }); }
  await late(done, 900, 'the second model'); await sleep(300); out.battery.push(await bat()); out.secs = src.secs(); if (mic) out.voice = src.voice();
  if (mic) { // where the words ended, as khatma hears the whole at the end: an estimate
    await step('looking for the ends of the words'); const r = (await first.hear(src.slice(0, out.secs))).r; src.clear();
    const heard = r.heard.split(' ').filter(Boolean), at = places(compare(c.words, r.heard).words, heard); out.ends = at.map(k => (k < 0 ? null : r.times[k + 1] ?? r.end));
  }
  await step('reading the memory (up to a minute)'); out.memory = await memory();
  await send('result', out); return out;
}

/** The texts of whole clips, to be compared with the bench's. */
async function check() {
  const k = model('khatma.js'), t = model('tajweed.js'), out = []; await k.load(1); await t.load(1);
  for (const x of await json('/phone/chain.json?set=check')) { const y = await wav(x.wav); out.push({ wav: x.wav, khatma: (await k.hear(y.slice())).r.heard, tajweed: (await t.hear(y.slice())).r.heard }); }
  await send('result', { id: 'check', check: out }); say('checked');
}

const next = q.get('go')?.split(','), go = async f => { $('#menu').hidden = true; try { await f(); } catch (e) { say('Failed: ' + (e?.message || e)); await send('event', { id: 'failed', step: String(e?.stack || e) }); throw e; } };
if (q.has('check')) go(check);
else if (next) go(async () => { // each from a fresh page
  const [kind, n, set] = next[0].split(':'); // model : cores : recitation
  try { await run(kind, +n || 1, set || q.get('set') || 'short'); } catch (e) { if (next.length < 2) throw e; await send('event', { id: next[0], step: 'FAILED ' + String(e?.message || e) }); }
  if (next.length > 1) location.href = `?go=${next.slice(1).join(',')}&set=${q.get('set') || 'short'}`; else say('Finished. The results are on the laptop.');
});
document.querySelectorAll('[data-go]').forEach(b => { b.onclick = () => { location.href = `?go=${b.dataset.go}&set=${b.dataset.set || 'short'}`; }; });
document.querySelectorAll('[data-mic]').forEach(b => { b.onclick = () => go(async () => { await run(b.dataset.mic, +b.dataset.cores || 1, '', true); say('Finished. The results are on the laptop; the sound is gone.'); }); });
