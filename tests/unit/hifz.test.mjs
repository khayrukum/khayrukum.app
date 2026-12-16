// TST-80: «خطة الحفظ» (PLN): the page table, the migration of the old plan, the three tracks, the gate and the weights.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as L from '../../site/assets/js/core/hifz-logic.js';
import { gradeOfPage } from '../../site/assets/js/core/recite-page.js';

const meta = JSON.parse(fs.readFileSync(new URL('../../site/data/quran/meta.json', import.meta.url), 'utf8'));
const tbl = L.pageTable(meta);
const T = 20000;
const setup = (groups, extra = {}) => ({ groups, mist: [], preset: 'normal', min: 40, nw: 2, sday: 6, partner: true, anchor: 'بعد الفجر', next: null, ...extra });
const all = (s, f) => Object.keys(s.pages).map(Number).filter(f);

test('PLN-01: the page table of the Madinah mushaf', () => {
  assert.equal(tbl.length, 604);
  assert.deepEqual([tbl[1].from, tbl[48].to, tbl[49].from], [[2, 1], [2, 286], [3, 1]]);
  assert.deepEqual(L.suraPages(tbl, 2), Array.from({ length: 48 }, (_, i) => i + 2));
  assert.equal(L.juzPages(tbl, 30)[0], 582); assert.equal(L.juzPages(tbl, 30).at(-1), 604);
  assert.equal(tbl[21].juz, 2, 'page 22 opens juz 2 (2:142)');
});

test('PLN-03: the old plan becomes a draft — Al-Baqarah by rub\' pairs, clean pairs «متقن», mistakes kept', () => {
  const d = L.migrateDraft({ pair: 3, done: [1, 2], history: [{ pair: 1, clean: true }, { pair: 2, clean: false }], mistakes: [{ id: 'a', text: 'آية ١٧٧', deleted: false }, { id: 'b', text: 'x', deleted: true }] }, tbl);
  assert.equal(d.groups.length, 10);
  assert.deepEqual(d.groups.map(g => g.str), ['strong', 'mid', 'mid', 'mid', 'mid', 'mid', 'mid', 'mid', 'mid', 'mid']);
  const pages = d.groups.flatMap(g => g.pages); assert.equal(pages[0], 2); assert.equal(pages.at(-1), 49); assert.equal(new Set(pages).size, pages.length);
  assert.deepEqual(d.mist, ['آية ١٧٧']);
  assert.equal(L.migrateDraft(null, tbl), null);
});

test('PLN-02/05: a new plan spreads the first review of every page over its cycle, a few pages a day', () => {
  const s = L.start(setup([{ pages: L.suraPages(tbl, 2), str: 'mid' }]), T);
  assert.equal(s.next, 50);
  const seen = new Map();
  for (let d = 0; d < 14; d++) { L.rollDay(s, T + d); for (const p of all(s, p => L.farDue(s, p, T + d))) if (!seen.has(p)) seen.set(p, d); }
  assert.equal(seen.size, 48, 'every page comes once in 14 days');
  const perDay = [...seen.values()].reduce((m, d) => (m[d] = (m[d] || 0) + 1, m), []);
  assert.ok(Math.max(...perDay.filter(Boolean)) <= 4, 'no more than 4 a day: ' + perDay);
  const pl = L.plan(s, T); assert.ok(pl.far.length >= 1 && pl.far.length <= 4);
});

test('PLN-07/08/09: new → near on a clean morning recall; self-grades alone never reach «البعيد»; a partner does', () => {
  const s = L.start(setup([]), T); L.rollDay(s, T);
  L.startNew(s, 50, T); assert.equal(s.cur, 50);
  L.rollDay(s, T + 1); assert.equal(s.cur, null); assert.deepEqual(s.day.mor, [50]);
  L.grade(s, 50, 'ok', 'self', 'morning', T + 1); assert.equal(s.pages[50].t, 'near');
  assert.equal(L.plan(s, T + 1).morning[0], 50, 'it stays in the morning list for the day');
  for (let d = 2; d <= 40; d++) { L.rollDay(s, T + d); if (L.plan(s, T + d).near.includes(50)) L.grade(s, 50, 'ok', 'self', 'near', T + d); }
  assert.equal(s.pages[50].t, 'near', 'self-grades only');
  assert.ok(s.pages[50].S <= 45);
  for (let d = 41; d <= 80 && s.pages[50].t === 'near'; d++) { L.rollDay(s, T + d); if (L.plan(s, T + d).near.includes(50)) L.grade(s, 50, 'ok', 'partner', 'near', T + d); }
  assert.equal(s.pages[50].t, 'far'); assert.equal(s.pages[50].ext, true);
});

test('PLN-07: the voice check counts as fully as the partner; a second tap on the same grade clears it', () => {
  const s = L.start(setup([{ pages: [2, 3], str: 'mid' }]), T); L.rollDay(s, T);
  const before = structuredClone(s.pages[2]);
  L.grade(s, 2, 'ok', 'voice', 'far', T); assert.equal(s.pages[2].ext, true); assert.equal(s.log.at(-1).w, 1);
  L.grade(s, 2, 'ok', 'self', 'far', T); assert.equal(s.day.g[2], undefined, 'cleared'); assert.deepEqual(s.pages[2], before); assert.equal(s.log.length, 0);
  L.grade(s, 2, 'mid', 'self', 'far', T); L.grade(s, 2, 'bad', 'self', 'far', T); assert.equal(s.log.length, 1, 'replaced, one entry a day');
});

test('PLN-07: a far page recited badly to a partner goes back to «القريب» for a repair, then returns', () => {
  const s = L.start(setup([{ pages: [10], str: 'strong' }]), T); L.rollDay(s, T);
  L.grade(s, 10, 'bad', 'partner', 'far', T);
  assert.equal(s.pages[10].t, 'near'); assert.equal(s.pages[10].repair, true); assert.deepEqual(s.pages[10].rep.slice(0, 2), [T + 1, T + 2]);
  for (let d = 1; d <= 20 && s.pages[10].t === 'near'; d++) { L.rollDay(s, T + d); if (L.plan(s, T + d).near.includes(10)) L.grade(s, 10, 'ok', 'self', 'near', T + d); }
  assert.equal(s.pages[10].t, 'far');
});

test('PLN-11: the gate — open, full for the week, hold after days away or a failed morning recall', () => {
  const s = L.start(setup([]), T); L.rollDay(s, T);
  assert.equal(L.gate(s, T).state, 'open');
  L.startNew(s, 50, T); L.startNew(s, 51, T);
  assert.equal(L.gate(s, T).state, 'full');
  L.rollDay(s, T + 1); L.grade(s, 50, 'bad', 'self', 'morning', T + 1);
  assert.equal(L.gate(s, T + 1).state, 'hold'); assert.equal(L.gate(s, T + 1).why, 'morning');
  s.lastSeen = T + 1; L.rollDay(s, T + 6); assert.equal(L.gate(s, T + 6).why, 'away');
  s.set.nw = 0; assert.equal(L.gate(s, T + 6).state, 'none');
});

test('PLN-12/13: the next new page after Juz\' Amma; the weekly session', () => {
  const s = L.start(setup([{ pages: L.juzPages(tbl, 30), str: 'mid' }]), T);
  assert.equal(L.nextNew(s, tbl), 562, 'juz 29 from its first page');
  L.rollDay(s, T); L.startNew(s, 562, T); L.rollDay(s, T + 1);
  const ss = L.session(s, T + 1); assert.deepEqual(ss.run, [562]); assert.ok(ss.far.length <= 10 && ss.starts.length === 3);
});

test('PLN-21: the grade of a whole page from its word marks', () => {
  const o = k => 'o'.repeat(k);
  assert.equal(gradeOfPage(o(150)), 'ok');
  assert.equal(gradeOfPage(o(146) + 'wwww'), 'ok', '≤ 3 % marked');
  assert.equal(gradeOfPage(o(140) + 'w'.repeat(10)), 'mid');
  assert.equal(gradeOfPage(o(130) + 'm'.repeat(20)), 'bad');
  assert.equal(gradeOfPage(o(70) + 'mmmmmm' + o(74)), 'mid', 'a verse left out is never «متقن»');
});
