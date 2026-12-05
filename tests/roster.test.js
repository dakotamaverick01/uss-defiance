// Tests for js/roster.js (the crew as data, stage 1 of claude/crew-design.md). Run: node --test tests/
// The rules: 200 people as designed; every post, station and berth real; posts staffed on every watch at normal, yellow and
// red; single-person posts that take a meal break have cover; roommates share a department and a watch; guest suites empty.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const { execFileSync } = require('child_process');
const R = require(path.join(__dirname, '..', 'js', 'roster.js'));
const POST = Object.fromEntries(R.posts.map((p) => [p.id, p]));
const W3 = ['A', 'B', 'G'];
const sleepKey = (p) => (p.watch === 'D' ? 'A' : p.watch) + (p.off <= -90 ? 'e' : '');
// where someone is at each alert level on a given watch (the rule in tools/make_roster.js and claude/crew-design.md)
function stationAt(p, watch, level) {
  const on = p.watch === watch, P0 = POST[p.post], manned = P0.kind === 'watch' && P0.watches.includes(p.watch) && P0.min[level] > 0;
  if (level === 2) return on && !p.fixed && manned ? p.post : p.battle;
  if (level === 1) return p.yellow || (on ? p.post : null);
  return on || (p.watch === 'D' && watch === 'A') ? p.post : null;
}
const at = (watch, level) => { const c = {}; R.people.forEach((p) => { const s = stationAt(p, watch, level); if (s) c[s] = (c[s] || 0) + 1; }); return c; };

test('js/roster.js is what tools/make_roster.js makes (same seed, same ship)', () => {
  execFileSync('node', [path.join(__dirname, '..', 'tools', 'make_roster.js'), '--check']);
});

test('200 people, unique ids and names, split by department as designed', () => {
  assert.strictEqual(R.people.length, 200);
  assert.strictEqual(new Set(R.people.map((p) => p.id)).size, 200);
  assert.strictEqual(new Set(R.people.map((p) => p.name)).size, 200);
  const by = {}; R.people.forEach((p) => { by[p.dept] = (by[p.dept] || 0) + 1; });
  assert.deepStrictEqual(by, { cmd: 5, flt: 17, fmx: 9, ops: 18, tac: 35, eng: 37, med: 11, sci: 11, svc: 21, mar: 36 });
  const officers = R.people.filter((p) => p.tier === 'o').length;
  assert.ok(officers >= 45 && officers <= 55, 'about 50 officers: ' + officers);
});

test('every person has a real rank, watch, post, battle station, yellow station (or none), quarters and 2-3 interests', () => {
  for (const p of R.people) {
    assert.ok(R.ranks[p.rank], p.id + ' rank'); assert.ok('ABGD'.includes(p.watch), p.id + ' watch');
    assert.ok(POST[p.post], p.id + ' post ' + p.post); assert.ok(POST[p.battle], p.id + ' battle ' + p.battle);
    assert.ok(p.yellow === null || POST[p.yellow], p.id + ' yellow ' + p.yellow);
    assert.ok(R.rooms[p.quarters] && R.rooms[p.quarters].b, p.id + ' quarters ' + p.quarters);
    assert.ok(p.interests.length >= 2 && p.interests.length <= 3 && p.interests.every((k) => R.interests[k]), p.id + ' interests');
    const P0 = POST[p.post]; assert.ok(P0.kind === 'day' ? p.watch === 'D' : P0.watches.includes(p.watch), p.id + ' watch fits the post');
  }
});

test('every post, venue and errand names a real room', () => {
  R.posts.forEach((p) => { assert.ok(R.rooms[p.room], p.id + ' ' + p.room); (p.round || []).forEach((r) => assert.ok(R.rooms[r], p.id + ' round ' + r)); });
  R.venues.forEach((v) => { assert.ok(R.rooms[v.room], v.room); assert.ok(v.cap > 0, v.room + ' capacity'); });
  Object.values(R.errands).flat().forEach((r) => assert.ok(R.rooms[r], 'errand ' + r));
});

test('quarters: no room over its berths, guest suites empty, everyone on the right deck', () => {
  const occ = {}; R.people.forEach((p) => { (occ[p.quarters] = occ[p.quarters] || []).push(p); });
  for (const [r, l] of Object.entries(occ)) assert.ok(l.length <= R.rooms[r].b, r + ' has ' + l.length + ' for ' + R.rooms[r].b + ' berths');
  Object.entries(R.rooms).filter(([, r]) => r.type === 'guest').forEach(([id]) => assert.ok(!occ[id], id + ' should be empty'));
  for (const p of R.people) {
    const d = R.rooms[p.quarters].d;
    if (p.dept === 'mar') assert.ok(p.quarters.startsWith('5-M'), p.id + ' marine in ' + p.quarters);
    else if (p.tier === 'o') assert.ok(d === 2 || d === 3, p.id + ' officer on Deck ' + d);
    else if (p.tier === 'c' || p.rank === 'PO1') assert.strictEqual(d, 4, p.id + ' chief or PO1 on Deck ' + d);
    else if (p.rank === 'PO3' || p.rank === 'CN') assert.ok(p.quarters.startsWith('5-Q'), p.id + ' in ' + p.quarters);
  }
  ['CAPT', 'CDR'].forEach((k) => assert.strictEqual(R.rooms[R.people.find((p) => p.rank === k).quarters].d, 2));
});

test('roommates share a department and a watch (they sleep at the same time)', () => {
  const occ = {}; R.people.forEach((p) => { (occ[p.quarters] = occ[p.quarters] || []).push(p); });
  for (const [r, l] of Object.entries(occ)) assert.strictEqual(new Set(l.map((p) => p.dept + '|' + sleepKey(p))).size, 1, r + ': ' + l.map((p) => p.dept + ' ' + p.watch).join(', '));
});

test('spare berths: about 60-80, scattered (never more than three empty cabins in a row)', () => {
  const occ = {}; R.people.forEach((p) => { occ[p.quarters] = (occ[p.quarters] || 0) + 1; });
  const rooms = Object.entries(R.rooms).filter(([, r]) => r.b && r.type !== 'guest'), spare = rooms.reduce((a, [id, r]) => a + r.b - (occ[id] || 0), 0);
  assert.ok(spare >= 55 && spare <= 80, 'spare ' + spare);
  for (const pre of ['3-', '4-C', '5-Q']) { let run = 0, worst = 0; rooms.filter(([id]) => id.startsWith(pre)).sort().forEach(([id]) => { run = occ[id] ? 0 : run + 1; worst = Math.max(worst, run); });
    assert.ok(worst <= 3, pre + ' has ' + worst + ' empty rooms in a row'); }
});

test('the bridge: 13 on every watch (officer of the watch, eleven stations, one guard), 16 at red (two guards)', () => {
  for (const w of W3) {
    const n = at(w, 0), b = Object.entries(n).filter(([k]) => POST[k].room === '1-bridge');
    assert.strictEqual(b.reduce((a, [, v]) => a + v, 0), 13, 'watch ' + w);
    ['cmd', 'tac', 'helm', 'ops', 'sci', 'intel', 'comms', 'eng', 'env', 'wpn', 'ew', 'table', 'guard'].forEach((s) => assert.strictEqual(n['bridge-' + s], 1, w + ' ' + s));
    assert.ok(!n['bridge-dmg'] && !n['bridge-xo'], 'damage control and the XO chair empty at normal');
    const red = at(w, 2), br = Object.entries(red).filter(([k]) => POST[k].room === '1-bridge').reduce((a, [, v]) => a + v, 0);
    assert.strictEqual(br, 16, w + ' red bridge'); assert.strictEqual(red['bridge-guard'], 2, w + ' two guards at red');
    assert.strictEqual(R.people.find((p) => p.id === R.posts.find((q) => q.id === 'bridge-cmd').hold[w][0]).dept, 'cmd');
  }
  const xo = R.people.find((p) => p.rank === 'CDR'); assert.ok(xo.calls && xo.calls[0].post === 'bridge-xo', 'the XO sits beside the captain on Alpha');
});

test('every post meets its minimum on every watch at normal, yellow and red', () => {
  for (const w of W3) for (const lvl of [0, 1, 2]) {
    const c = at(w, lvl);
    for (const p of R.posts) {
      if (lvl === 0 && (p.kind !== 'watch' || !p.watches.includes(w))) continue; // day posts are checked in the day, red posts at red
      assert.ok((c[p.id] || 0) >= p.min[lvl], `${p.id} on ${w} at ${['normal', 'yellow', 'red'][lvl]}: ${c[p.id] || 0} < ${p.min[lvl]}`);
    }
  }
  for (const w of W3) { assert.strictEqual(at(w, 2).cic, 14, 'CIC at red: 12 stations, the XO and a talker'); assert.ok(at(w, 1).cic >= 8, 'CIC at yellow'); assert.strictEqual(at(w, 0).cic, 3); }
  const xo = R.people.find((p) => p.rank === 'CDR'); W3.forEach((w) => assert.strictEqual(stationAt(xo, w, 2), 'cic', 'the XO fights the ship from the CIC (the battle bridge)'));
});

test('a watch post whose holder takes a meal break has cover from their department on that watch', () => {
  for (const p of R.posts.filter((q) => q.kind === 'watch' && q.min[0] > 0)) for (const w of p.watches) {
    const meals = typeof p.meals === 'string' ? p.meals : p.meals[w];
    if (meals !== 'break' || p.hold[w].length > p.min[0]) continue; // brought or eaten at the post, or a spare hand on the post
    assert.ok(p.cover[w] && p.cover[w].length, `${p.id} on ${w} has no cover`);
    p.cover[w].forEach((id) => { const q = R.people.find((x) => x.id === id); assert.strictEqual(q.dept, p.dept); assert.ok(q.watch === w || (w === 'A' && q.watch === 'D')); });
  }
});

test('the bridge and CIC are never left: their food is brought', () => {
  R.posts.filter((p) => p.room === '1-bridge' || p.id === 'cic').forEach((p) => assert.strictEqual(p.meals, 'brought', p.id));
});

test('who people are (name, face, interests) is kept in tools/roster_people.json, one entry per person', () => {
  const K = require(path.join(__dirname, '..', 'tools', 'roster_people.json'));
  assert.strictEqual(Object.keys(K).length, R.people.length);
  for (const p of R.people) { const k = K[p.key]; assert.ok(k, p.id + ' ' + p.key);
    assert.deepStrictEqual([k.given, k.family, k.sex, k.skin, k.hair, k.interests.join()], [p.given, p.family, p.sex, p.skin, p.hair, p.interests.join()], p.key); }
});
