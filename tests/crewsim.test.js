// Tests for js/crewsim.js (the ship's day as logic, crew stage 2 of claude/crew-design.md). Run: node --test tests/
// Three simulated weeks: one at normal, one with yellow alerts, one with red alerts (some raised from yellow, one held all
// night). After every 30 s of ship time the whole ledger is audited from scratch: no post below its minimum (at an alert,
// the new minimum is met within 5 minutes; after a stand-down, posts emptied for battle stations fill again within 10),
// nobody in two places (in a room or on a trip, never both or neither, every count agreeing), no venue over its capacity
// and no cabin over its berths plus two visitors. Every trip is checked to be a real path on the corridor graph and the
// lifts, and every handover to have the relief standing at the post when the outgoing person leaves.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const GEO = new Function(fs.readFileSync(path.join(ROOT, 'js', 'shipgeo.js'), 'utf8') + '\nreturn { shipCorridorGraph };')();
const R = require(path.join(ROOT, 'js', 'roster.js'));
const { crewSimCreate, crewSimMap, CS_LIFTS } = require(path.join(ROOT, 'js', 'crewsim.js'));
const MAP = crewSimMap(GEO.shipCorridorGraph);
const POST = Object.fromEntries(R.posts.map((p) => [p.id, p]));
const WEEK = 7 * 86400, STEP = 30;
const make = (o) => crewSimCreate(Object.assign({ roster: R, graph: GEO.shipCorridorGraph, map: MAP }, o));

// every trip: consecutive nodes joined on the graph (a corridor, a doorway, or a lift between two decks it opens on), from
// where the person was to the door of where they're going
function checkTrip(S, p, T, bad) {
  const N = MAP.nodes;
  for (let k = 0; k + 1 < T.g.length; k++) {
    const a = T.g[k], b = T.g[k + 1], L = T.lift[k];
    if (!MAP.adj[a].some(([v, , l]) => v === b && l === L)) { bad.push(`${p.id}: ${a} -> ${b} is not a step on the graph`); return; }
    if (L && !(CS_LIFTS[L].includes(N[a].d) && CS_LIFTS[L].includes(N[b].d) && N[a].lift === L && N[b].lift === L)) { bad.push(`${p.id}: Lift ${L} doesn't run ${N[a].d} -> ${N[b].d}`); return; }
    if (!L && N[a].d !== N[b].d) { bad.push(`${p.id}: walked from Deck ${N[a].d} to ${N[b].d}`); return; }
  }
  if (T.g[T.g.length - 1] !== MAP.door[T.goal.room]) bad.push(`${p.id}: trip ends away from ${T.goal.room}`);
  if (!T.rerouted && T.from && T.g[0] !== MAP.door[T.from]) bad.push(`${p.id}: trip starts away from ${T.from}`);
  for (let k = 0; k + 1 < T.tt.length; k++) if (!(T.tt[k + 1] >= T.tt[k])) { bad.push(`${p.id}: trip's times run backwards`); return; }
}

// run a week; `alerts(day)` gives [[hour, 'yellow' | 'red' | 'green'], ...] for that day
function week(seed, alerts) {
  const bad = [], trips = { n: 0, bad: [] }, hand = { ok: 0, late: 0, early: [] };
  const S = make({ seed, start: 0, onTrip: (p, T, S) => {
    trips.n++; checkTrip(S, p, T, trips.bad);
    // a watchstander leaving their own post at a handover: their relief must be standing there (unless over 45 minutes late)
    const q = POST[p.r.post];
    if (T.left === q.id && T.level === 0 && p.relief && !['break', 'errand', 'food', 'cover', 'round'].includes(T.goal.act) && !S.level) {
      const r = S.person(p.relief); if (r.counted === q.id) hand.ok++; else hand.late++;
    } } });
  const t0 = S.t, sched = [];
  for (let d = 0; d < 7; d++) (alerts ? alerts(d) : []).forEach(([h, a]) => sched.push([t0 + d * 86400 + h * 3600, a]));
  sched.sort((a, b) => a[0] - b[0]);
  const st = { audits: 0, raised: [], blocked: 0, sleep: {}, bridge: [], breaks: {} };
  let si = 0, raisedAt = null, raisedLevel = 0;
  while (S.t < t0 + WEEK) {
    while (si < sched.length && sched[si][0] <= S.t) { const a = sched[si++][1], lv = { green: 0, yellow: 1, red: 2 }[a];
      if (lv > S.level) { raisedAt = S.t; raisedLevel = lv; } S.setAlert(a); }
    S.step(STEP);
    const b = S.audit(300, 600); st.audits++; if (b.length && bad.length < 20) bad.push(S.clock() + ' ' + b.slice(0, 3).join('; '));
    if (raisedAt !== null && S.level === raisedLevel && S.t - raisedAt >= 300) { // all the new minimums met within 5 minutes
      const short = R.posts.filter((q) => S.cnt[q.id] < S.minNow(q.id)); st.raised.push([S.t - raisedAt, short.length]); if (short.length) bad.push(`${S.clock()} ${['', 'yellow', 'red'][raisedLevel]}: ${short.map((q) => q.id).join(', ')} short after 5 min`); raisedAt = null; }
    // each watch's meal break, once its window has passed (watches already under way when the week starts don't count)
    S.people.forEach((p) => { if (p.brk && S.t > p.brk.end && p.brk.key >= t0 && !(p.id + p.brk.key in st.breaks)) st.breaks[p.id + p.brk.key] = p.brk.done; });
    S.people.forEach((p) => { if (p.blockedSince && S.t - p.blockedSince > st.blocked) st.blocked = S.t - p.blockedSince; if (p.act === 'sleep' && !p.trip) st.sleep[p.id] = (st.sleep[p.id] || 0) + STEP; });
    if (S.level === 0) st.bridge.push(S.cnt['bridge-cmd'] + R.posts.filter((q) => q.room === '1-bridge' && q.id !== 'bridge-cmd').reduce((a, q) => a + S.cnt[q.id], 0));
  }
  return { S, bad, trips, hand, st };
}

test('every room in the roster has a door on the graph, and every one can be reached from every other', () => {
  const rooms = Object.keys(R.rooms);
  rooms.forEach((r) => assert.ok(MAP.door[r] !== undefined, 'no door for ' + r));
  const from = MAP.door['4-mess'];
  rooms.forEach((r) => { assert.ok(MAP.route(from, MAP.door[r]), 'no route mess -> ' + r); assert.ok(MAP.route(MAP.door[r], from), 'no route ' + r + ' -> mess'); });
  // the bridge from a Deck 9 room: down the aft lift, along, up Lift 1
  const r = MAP.route(MAP.door['9-brig'], MAP.door['1-bridge']); assert.ok(r.lift.some((L) => L === 1) && r.lift.some((L) => L === 2), 'brig to bridge rides Lifts 2 and 1');
});

test('the start hour is random, about 3 visits in 4 between 0700 and 2300, and the ledger opens mid-day', () => {
  let day = 0; const N = 400; for (let s = 1; s <= N; s++) { const h = make({ seed: s, warm: false }).start; assert.ok(h >= 0 && h < 24); if (h >= 7 && h < 23) day++; }
  assert.ok(day / N > 0.68 && day / N < 0.82, 'daytime share ' + day / N);
  const S = make({ seed: 5, start: 14 }); assert.strictEqual(S.clock(), '1400');
  const walking = S.people.filter((p) => p.trip).length, acts = new Set(S.people.map((p) => p.act));
  assert.ok(walking > 0 && walking < 40, walking + ' walking at the start');
  ['duty', 'sleep'].forEach((a) => assert.ok(acts.has(a), 'someone ' + a)); assert.deepStrictEqual(S.audit(), []);
});

test('a week at normal: posts never below minimum, nobody in two places, real paths, venues within capacity', () => {
  const { S, bad, trips, hand, st } = week(11);
  assert.deepStrictEqual(bad, []); assert.deepStrictEqual(trips.bad, []);
  assert.ok(trips.n > 50000, 'trips ' + trips.n);
  assert.ok(hand.ok > 400 && hand.late <= hand.ok * 0.01, `handovers: relief there ${hand.ok}, not ${hand.late}`);
  assert.ok(Math.min(...st.bridge) >= 13, 'the bridge never below 13'); // 13 a watch, 14 with the XO in the forenoon
  assert.ok(st.blocked < 3600, 'nobody held at a post over an hour: ' + st.blocked);
  // everyone sleeps: at least 6 h a night on average
  S.people.forEach((p) => assert.ok((st.sleep[p.id] || 0) / 7 >= 6 * 3600, p.id + ' slept ' + ((st.sleep[p.id] || 0) / 7 / 3600).toFixed(1) + ' h a night'));
  // food went up to the bridge every watch (3 a day)
  const runs = Object.values(S.food.done); assert.ok(runs.length >= 20 && runs.filter((x) => x).length >= runs.length - 1, 'food runs ' + JSON.stringify(S.food.done));
  // meal breaks: nearly every break-taking watchstander gets one
  const b = Object.values(st.breaks), taken = b.filter((x) => x).length; assert.ok(b.length > 250 && taken >= b.length * 0.97, `breaks ${taken} of ${b.length}`);
});

test('a week of yellow alerts (an hour to six, about half the time): yellow posts filled within 5 minutes, nothing else breached', () => {
  const { S, bad, trips, st } = week(12, (d) => [[2 + d, 'yellow'], [6 + d, 'green'], [11.3, 'yellow'], [13 + d % 3, 'green'], [17.6, 'yellow'], [23.2 - d % 2, 'green']]);
  assert.deepStrictEqual(bad, []); assert.deepStrictEqual(trips.bad, []);
  assert.ok(st.raised.length >= 20, 'yellow raised ' + st.raised.length);
  assert.strictEqual(S.level, 0);
});

test('a week of red alerts (twenty minutes to two hours, some raised from yellow, one held all night): battle stations within 5 minutes', () => {
  const { S, bad, trips, st } = week(13, (d) => (d === 3 ? [[21, 'red'], [33, 'green']] : [[3.5 + d, 'red'], [4.2 + d, 'green'], [10.5, 'yellow'], [10.9, 'red'], [12.5, 'green'], [15 + d, 'red'], [15.4 + d, 'green'], [22.75, 'red'], [23.1, 'green']]));
  assert.deepStrictEqual(bad, []); assert.deepStrictEqual(trips.bad, []);
  assert.ok(st.raised.length >= 20, 'red raised ' + st.raised.length);
  assert.ok(S.people.every((p) => p.act !== 'battle'), 'everyone stood down');
});

test('at red, everyone ends up at the battle station the roster gives them (the XO in the CIC), and the stand-down brings them back', () => {
  const S = make({ seed: 21, start: 3.2 }); // Gamma watch, most of the ship asleep
  S.setAlert('red'); for (let i = 0; i < 40; i++) S.step(15); // ten minutes
  const off = S.people.filter((p) => p.trip || p.act !== 'battle' || p.counted !== S.redPost(p.id));
  assert.deepStrictEqual(off.map((p) => p.id + ' ' + S.doing(p)), []);
  assert.strictEqual(S.person(R.people.find((p) => p.rank === 'CDR').id).counted, 'cic');
  const bridge = R.posts.filter((q) => q.room === '1-bridge').reduce((a, q) => a + S.cnt[q.id], 0); assert.strictEqual(bridge, 16);
  assert.strictEqual(S.cnt.cic, 14);
  S.setAlert('green'); for (let i = 0; i < 80; i++) S.step(15); // twenty minutes
  // anyone still at a battle station is keeping a post at its minimum while its holder takes the break the alert held up
  S.people.filter((p) => p.act === 'battle').forEach((p) => assert.ok(p.counted && S.cnt[p.counted] - 1 < S.minNow(p.counted), p.id + ' lingering at ' + p.counted));
  assert.ok(S.people.filter((p) => p.act === 'sleep').length > 40, 'back to bed');
  for (let i = 0; i < 160; i++) S.step(15); assert.ok(S.people.every((p) => p.act !== 'battle'), 'all stood down within the hour');
  assert.deepStrictEqual(S.audit(), []);
});

test('the same seed gives the same day', () => {
  const run = () => { const S = make({ seed: 7, start: 9 }); for (let i = 0; i < 2880; i++) S.step(30); return S.people.map((p) => p.id + (p.room || '>' + p.trip.goal.room) + p.act).join(); };
  assert.strictEqual(run(), run());
});

test('where and doing: a place for everyone, in words', () => {
  const S = make({ seed: 8, start: 15.9 });
  for (let i = 0; i < 20; i++) { S.step(30); S.people.forEach((p) => { const w = S.where(p.id), d = S.doing(p.id);
    assert.ok(w.riding ? w.lift >= 1 : w.deck >= 1 && w.deck <= 9 && Array.isArray(w.p), p.id + ' where');
    assert.ok(typeof d === 'string' && d.length > 4 && !/undefined/.test(d), p.id + ' doing: ' + d); }); }
});
