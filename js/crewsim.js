// USS Santa Fe · crewsim.js
// The crew, stage 2 (claude/crew-design.md): the ship's day as logic. A ledger for all 200 people in ROSTER (js/roster.js):
// where each one is, what they're doing and when they next move. No three.js: it runs and is tested in node
// (tests/crewsim.test.js); stage 3 draws the people near you from it.
//   const S = crewSimCreate({ seed, start });   // start: the hour (0-24) to open on; left out, a random one weighted to
//                                               // daytime (3 in 4 between 0700 and 2300). The ledger fast-forwards six
//                                               // hours to it so everyone is already mid-day.
//   S.step(dt)                                  // advance dt seconds of ship time (real time: call it with the frame time)
//   S.setAlert('green' | 'yellow' | 'red')      // the ship's alert (state.alert)
//   S.where(id) / S.doing(id) / S.clock()       // where someone is now ({ deck, room, p, lift, ... }), "heading to ...", "1430"
// The rules (crew-design.md "The ship's day"):
//  - Three watches decide who's on duty; each post hands over at its department's offset plus the post's jitter. The relief
//    sets off to arrive up to 10 minutes early; the outgoing person leaves only after their relief has stood with them 1-3
//    minutes. Nobody ever walks off a post that would drop below its minimum (canLeave): that one rule keeps the helm and
//    sickbay manned through breaks, errands, handovers and alerts.
//  - Off-duty people pick an activity by the time of day and their interests, go there, stay 5-20 minutes (meals 15-25)
//    and pick again; venues have capacities and opening hours; nobody repeats their last pick straight away.
//  - Duty errands and one 30-minute meal break a watch, within the minimum; a single-person post calls its cover first.
//    Bridge and CIC watchstanders never leave: a cook or steward carries their food up (and to sickbay at night).
//  - Sleep in your own bunk. Lifts: walk to the lift door, wait, ride (off-screen), step out on the other deck.
//  - Red alert: sleepers wake after a short delay; everyone runs to their battle station (the roster's rule); yellow
//    sends those with a yellow station. Stand-down: people drift back to the schedule over a few minutes.
// Trips run on the corridor graph (shipgeo.js shipCorridorGraph) for Decks 3-9 and the small hand graphs below for the
// hand-built Decks 1-2, joined by the lifts (lift.js SHAFTS). Positions are plan [m, x] (world x = x, z = m - 64).
// Files share one global scope and load in order (see index.html).
'use strict';

// the lifts and the decks they open on (lift.js SHAFTS: Lift 2 doesn't open on Deck 10 yet)
const CS_LIFTS = { 1: [1, 2, 3, 4, 5, 6], 2: [3, 4, 5, 6, 7, 8, 9], 3: [3, 4, 5, 6], 4: [3, 4, 5, 6] };
// Decks 1 and 2 are built by hand (bridge.js, deck2.js); their doors from core.js ROOM/LIFT_GAP/DOOR_GAPS and deck2.js
// (D2_LOBBY, D2_COR, D2_QTR, D2_XO, D2_WARD), as plan [m, x]. The bridge opens straight off the Lift 1 car.
const CS_HAND = {
  1: { nodes: [{ p: [70.2, -2.62], room: 'Lift 1', lift: 1 }, { p: [69.8, -2.62], room: '1-bridge' }, { p: [68.13, 5.49], room: '1-ready' }, { p: [70.2, 2.62], room: '1-conf' }],
    edges: [[0, 1], [1, 2], [1, 3]] },
  2: { nodes: [{ p: [70.2, -2.62], room: 'Lift 1', lift: 1 }, { p: [68.5, -2.6] }, { p: [66.8, -2.6], room: '2-capt' }, { p: [68.3, 0.2] }, { p: [68.3, 1.3] },
    { p: [71.2, 1.3] }, { p: [71.2, 2.4], room: '2-sen1' }, { p: [73.6, 1.3] }, { p: [73.6, 0.2], room: '2-xo' }, { p: [76, 1.3] }, { p: [76, 2.4], room: '2-sen2' },
    { p: [80.6, 1.3] }, { p: [81, 1.3], room: '2-ward' }, { p: [88.5, 1.3], room: '2-obs' }],
    edges: [[0, 1], [1, 2], [1, 3], [3, 4], [4, 5], [5, 6], [5, 7], [7, 8], [7, 9], [9, 10], [9, 11], [11, 12], [12, 13]] },
};
// rooms with no door of their own in the plans: you go in through another (the shuttlebay's deck from its gallery)
const CS_ENTER = { '8-bay': '7-bay' };
const CS_WALK = 1.35; // m/s, the walking pace the routes are costed at; people walk at 1.2-1.5, run at red (x2), brisk at yellow (x1.3)
const CS_RIDE = (dk) => 4 + 2.2 * dk; // a lift ride (doors and travel), s
const CS_STAND_DOWN = 240; // s: after an alert, people drift back to the schedule over up to four minutes
// How busy the ship feels (crew-design.md "How busy it feels"): the knobs to turn once people are drawn (stage 3).
// Times in seconds. errand: mean time between duty errands (a rover, anyone else) and how long one lasts; leisure, home,
// visit, meal: how long an off-duty pick lasts; eat: the chance a free person heads for an open meal they haven't had.
// (crew stage 3 part 2, Dec 1, then busier again late Dec 1 at Designer's pick: errands and visits more often, shorter stays: Deck 4 by day ~4.5-6 walking
// on the whole deck instead of ~2; evenings 8-10. measured over a simulated day in node)
const CS_TUNE = { errand: { rover: 400, other: 600, stay: [90, 300] }, leisure: [180, 540], home: [300, 900], visit: [300, 780], meal: [900, 1500], eat: 0.7 };

function csRng(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
// a fixed number in [0, 1) for (a, b, c): per-person, per-day choices that don't depend on the order things happen in
function csHash(a, b, c) { let h = 2166136261 ^ a; h = Math.imul(h ^ b, 16777619); h = Math.imul(h ^ (c || 0), 16777619); h ^= h >>> 13; h = Math.imul(h, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; }

// ---------- the map: every deck's graph, joined by the lifts ----------
function crewSimMap(graphFn) {
  const nodes = [], adj = [], door = {}, liftAt = {}, base = {};
  for (let d = 1; d <= 9; d++) {
    const H = CS_HAND[d], G = H ? null : graphFn(d); if (!H && !G) continue; base[d] = nodes.length;
    const src = H ? H.nodes : G.nodes;
    src.forEach((q) => { const lift = H ? q.lift || 0 : q.lift ? +String(q.room).match(/(\d+)\s*$/)[1] : 0, room = q.room && !lift ? q.room : null;
      const g = nodes.length; nodes.push({ d, p: q.p, room, lift }); adj.push([]);
      if (room && door[room] === undefined) door[room] = g; if (lift) (liftAt[lift] = liftAt[lift] || {})[d] = g; });
    const es = H ? H.edges.map(([a, b]) => [a, b, Math.hypot(src[a].p[0] - src[b].p[0], src[a].p[1] - src[b].p[1])]) : G.edges;
    es.forEach(([a, b, L]) => { const ga = base[d] + a, gb = base[d] + b; adj[ga].push([gb, Math.max(0.05, L), 0]); adj[gb].push([ga, Math.max(0.05, L), 0]); });
  }
  // lift links between every pair of decks a lift opens on; costed in metres at walking pace (an average wait of 12 s)
  Object.entries(CS_LIFTS).forEach(([L, ds]) => { const at = liftAt[L] || {}; ds.forEach((a) => ds.forEach((b) => { if (a !== b && at[a] !== undefined && at[b] !== undefined) adj[at[a]].push([at[b], (12 + CS_RIDE(Math.abs(a - b))) * CS_WALK, +L]); })); });
  Object.entries(CS_ENTER).forEach(([r, via]) => { if (door[r] === undefined && door[via] !== undefined) door[r] = door[via]; });
  // shortest routes (Dijkstra with a binary heap), cached by (from, to) node
  const cache = new Map(), N = nodes.length, D = new Float64Array(N), prev = new Int32Array(N), via = new Int32Array(N);
  function route(g0, g1) {
    const key = g0 * 65536 + g1; if (cache.has(key)) return cache.get(key);
    D.fill(Infinity); prev.fill(-1); D[g0] = 0; const h = [[0, g0]];
    const push = (e) => { h.push(e); let i = h.length - 1; while (i) { const j = (i - 1) >> 1; if (h[j][0] <= h[i][0]) break; [h[i], h[j]] = [h[j], h[i]]; i = j; } };
    const pop = () => { const top = h[0], last = h.pop(); if (h.length) { h[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < h.length && h[l][0] < h[m][0]) m = l; if (r < h.length && h[r][0] < h[m][0]) m = r; if (m === i) break; [h[i], h[m]] = [h[m], h[i]]; i = m; } } return top; };
    while (h.length) { const [du, u] = pop(); if (du > D[u]) continue; if (u === g1) break;
      for (const [v, L, lift] of adj[u]) { const nd = du + L; if (nd < D[v]) { D[v] = nd; prev[v] = u; via[v] = lift; push([nd, v]); } } }
    let r = null;
    if (D[g1] < Infinity) { const g = [g1], lifts = [], lens = []; let u = g1; while (u !== g0) { const pu = prev[u]; lifts.push(via[u]); lens.push(via[u] ? 0 : adj[pu].find(([v, , l]) => v === u && !l)[1]); g.push(pu); u = pu; }
      r = { g: g.reverse(), lift: lifts.reverse(), len: lens.reverse(), cost: D[g1] }; }
    cache.set(key, r); return r;
  }
  // is a -> b one step on the graph? (the test of a real path)
  const linked = (a, b) => adj[a].some(([v]) => v === b);
  return { nodes, adj, door, liftAt, base, route, linked };
}

// ---------- the ledger ----------
function crewSimCreate(opts = {}) {
  const R = opts.roster || (typeof ROSTER !== 'undefined' ? ROSTER : null);
  const graphFn = opts.graph || (typeof shipCorridorGraph === 'function' ? shipCorridorGraph : null);
  if (!R || !graphFn) throw new Error('crewsim needs ROSTER and the corridor graph');
  const M = opts.map || crewSimMap(graphFn), rng = csRng(opts.seed === undefined ? R.seed : opts.seed);
  const POST = Object.fromEntries(R.posts.map((q) => [q.id, q])), MEALS = R.meals;
  const VEN = {}; R.venues.forEach((v) => { VEN[v.room] = v; });
  const OFF = R.offsets, CYC = 'ABG';
  const S = { t: 0, level: 0, levelAt: -1e9, people: [], cnt: {}, occ: {}, vis: {}, map: M, roster: R, trips: 0, onTrip: opts.onTrip || null, log: !!opts.log, notes: [] };
  R.posts.forEach((q) => { S.cnt[q.id] = 0; });

  // staff who may stand in a venue room (posts, battle and yellow stations there): kept out of its visitor capacity
  const staffIn = {}; const addStaff = (pid) => { if (pid && POST[pid]) staffIn[POST[pid].room] = (staffIn[POST[pid].room] || 0) + 1; };
  R.people.forEach((p) => { const rooms = new Set([p.post, p.battle, p.yellow].filter(Boolean).map((k) => POST[k].room)); rooms.forEach((r) => { staffIn[r] = (staffIn[r] || 0) + 1; }); });
  const vcap = (room) => { const v = VEN[room]; if (v) return Math.max(0, v.cap - (staffIn[room] || 0)); const r = R.rooms[room]; return r && r.b ? 2 : 0; };

  // ---------- each person's day as a 24-hour template (minute segments): sleep, up, duty, lunch, free ----------
  const SLEEP = 1, UP = 2, DUTY = 3, LUNCH = 4, FREE = 0;
  function template(p) {
    const W = R.watches[p.watch], whole = p.off <= -90 ? p.off : 0, a = new Uint8Array(1440), jit = POST[p.post].jit || 0;
    const paint = ([h0, h1], code, sh) => { const m0 = Math.round(h0 * 60 + sh), m1 = Math.round(h1 * 60 + sh); for (let m = m0; m < m1; m++) a[((m % 1440) + 1440) % 1440] = code; };
    paint(W.sleep, SLEEP, whole); paint(W.up, UP, whole); paint(W.on, DUTY, p.watch === 'D' ? 0 : p.off + jit); if (W.lunch) paint(W.lunch, LUNCH, 0);
    const seg = []; let s = 0; for (let m = 1; m <= 1440; m++) if (m === 1440 || a[m] !== a[s]) { seg.push([s, m, a[s]]); s = m; }
    if (seg.length > 1 && seg[0][2] === seg[seg.length - 1][2]) { const l = seg.pop(); seg[0] = [l[0] - 1440, seg[0][1], seg[0][2]]; } // join round midnight
    return seg;
  }
  // the segment of p's day at absolute time t: { code, t0, t1 } (absolute seconds)
  function segAt(p, t) { const day = Math.floor(t / 86400), m = (t - day * 86400) / 60;
    for (const [m0, m1, c] of p.seg) { for (const k of [0, 1440]) if (m >= m0 + k && m < m1 + k) return { code: c, t0: day * 86400 + (m0 + k) * 60, t1: day * 86400 + (m1 + k) * 60 }; }
    return { code: FREE, t0: t, t1: t + 60 }; }
  const codeAt = (p, t) => segAt(p, t).code;
  // the next duty start at or after t (absolute s)
  function nextDuty(p, t) { const day = Math.floor(t / 86400); let best = Infinity; for (const k of [-1, 0, 1]) for (const [m0, , c] of p.seg) if (c === DUTY) { const s = (day + k) * 86400 + m0 * 60; if (s >= t - 1 && s < best) best = s; } return best; }
  // is post q's watch on at t (its normal minimum applies)?
  function watchOn(q, t) { if (q.kind !== 'watch') return false; const day = Math.floor(t / 86400), h = (t - day * 86400) / 3600, sh = ((OFF[q.off] || 0) + (q.jit || 0)) / 60;
    for (const w of q.watches) { const [a, b] = R.watches[w].on; for (const k of [-24, 0, 24]) if (h >= a + sh + k && h < b + sh + k) return true; } return false; }
  function minNow(q) { const L = S.level; if (L === 2) return q.min[2]; const n = watchOn(q, S.t) ? q.min[0] : 0; return L === 1 ? Math.max(n, q.min[1]) : n; }

  // ---------- people ----------
  R.people.forEach((r, i) => {
    const q = POST[r.post], w = r.watch, idx = q.hold && q.hold[w] ? q.hold[w].indexOf(r.id) : -1, nw = CYC[(CYC.indexOf(w) + 1) % 3];
    const relief = idx >= 0 && w !== 'D' && q.watches.includes(nw) && q.hold[nw] ? q.hold[nw][idx] || null : null;
    const p = { i, id: r.id, r, seg: null, room: null, trip: null, act: 'home', at: null, counted: null, until: 0, arrivedAt: 0,
      speed: 1.2 + csHash(i, 7, 1) * 0.3, relief, leis: null, last: null, ate: {}, lastAte: -1e9, brk: null, errAt: 0, plan: null,
      coverFor: null, coverBy: null, wakeAt: 0, blockedSince: 0, visit: null, hist: [], friends: [], errands: null };
    p.seg = template(r);
    p.errands = /Night steward/.test(r.job) ? R.errands.night : R.errands[r.dept] || [];
    S.people.push(p);
  });
  const BY = Object.fromEntries(S.people.map((p) => [p.id, p]));
  // friends: four people from their own department (else anyone of their tier) who don't share their cabin
  S.people.forEach((p) => { const pool = S.people.filter((q) => q !== p && q.r.quarters !== p.r.quarters && q.r.dept === p.r.dept);
    const use = pool.length >= 4 ? pool : S.people.filter((q) => q !== p && q.r.quarters !== p.r.quarters && q.r.tier === p.r.tier);
    for (let k = 0; k < 4 && use.length; k++) p.friends.push(use[Math.floor(csHash(p.i, 31, k) * use.length)]); });

  // ---------- where people are: rooms, counting at posts ----------
  // someone counts at a post when they hold it (p.at) and are in its room, or are walking its round
  function contributes(p) { if (!p.at) return null; const q = POST[p.at]; if (p.act === 'round') return p.at; return !p.trip && p.room === q.room ? p.at : null; }
  function recount(p) { const c = contributes(p); if (c === p.counted) return; if (p.counted) S.cnt[p.counted]--; if (c) S.cnt[c]++; p.counted = c; }
  // (someone called to cover another post has first claim on leaving theirs: nobody else there takes that slot meanwhile)
  const called = (q, p) => S.people.reduce((n, c) => n + (c !== p && c.coverFor && c.counted === q && BY[c.coverFor].r.post !== q && !c.trip ? 1 : 0), 0);
  const canLeave = (p) => !p.counted || S.cnt[p.counted] - 1 - (p.coverFor ? 0 : called(p.counted, p)) >= minNow(POST[p.counted]);
  function setRoom(p, room) { if (p.room) S.occ[p.room]--; p.room = room; if (room) S.occ[room] = (S.occ[room] || 0) + 1; }
  function setVisit(p, room) { if (p.visit) S.vis[p.visit]--; p.visit = room; if (room) S.vis[room] = (S.vis[room] || 0) + 1; }
  const roomFree = (room) => (S.vis[room] || 0) < vcap(room);
  const doorOf = (room) => M.door[room];
  const travel = (p, from, to) => { if (from === to) return 0; const a = doorOf(from), b = doorOf(to); if (a === undefined || b === undefined) return 0; const r = M.route(a, b); return r ? r.cost / (p.speed * pace()) : 0; };
  const pace = () => (S.level === 2 ? 2 : S.level === 1 ? 1.3 : 1);
  function note(p, kind, extra) { if (!S.log) return; p.hist.push(Object.assign({ t: S.t, k: kind }, extra || {})); }

  // ---------- trips ----------
  function startTrip(p, goal, fromNode) {
    const g0 = fromNode !== undefined ? fromNode : doorOf(p.room), g1 = doorOf(goal.room);
    if (g0 === undefined || g1 === undefined) throw new Error('no door for ' + (g0 === undefined ? p.room : goal.room));
    if (g0 === g1 && fromNode === undefined) { arriveAt(p, goal); return; }
    const r = M.route(g0, g1); if (!r) throw new Error('no route ' + p.room + ' -> ' + goal.room);
    const v = p.speed * pace(), tt = [S.t], wait = [];
    for (let k = 0; k < r.lift.length; k++) { const L = r.lift[k]; if (L) { const w = S.level === 2 ? 2 + rng() * 4 : 3 + rng() * 22, dk = Math.abs(M.nodes[r.g[k]].d - M.nodes[r.g[k + 1]].d); wait.push(w); tt.push(tt[k] + w + CS_RIDE(dk)); } else { wait.push(0); tt.push(tt[k] + r.len[k] / v); } }
    const left = p.counted; if (p.room) { setRoom(p, null); }
    p.trip = { g: r.g.slice(), lift: r.lift.slice(), tt, wait, t1: tt[tt.length - 1], goal, from: p.lastRoom, left, level: S.level };
    walkAs(p, goal); if (goal.visit) setVisit(p, goal.room); else if (p.visit) setVisit(p, null); recount(p); S.trips++;
    if (S.onTrip) S.onTrip(p, p.trip, S);
    note(p, 'go', { to: goal.room, a: goal.act, lift: p.trip.lift.find((x) => x) || 0 });
  }
  // change course mid-trip: carry on to the next corridor node (or the far lift landing), then route from there
  function reroute(p, goal) {
    const T = p.trip; let k = T.tt.findIndex((x) => x >= S.t); if (k < 0) k = T.tt.length - 1;
    const keep = { g: T.g.slice(0, k + 1), lift: T.lift.slice(0, k), tt: T.tt.slice(0, k + 1), wait: T.wait.slice(0, k) };
    const g0 = keep.g[keep.g.length - 1], g1 = doorOf(goal.room);
    if (p.visit) setVisit(p, null);
    const r = g0 === g1 ? { g: [g0], lift: [], len: [] } : M.route(g0, g1); const v = p.speed * pace();
    for (let j = 0; j < r.lift.length; j++) { const L = r.lift[j]; if (L) { const w = S.level === 2 ? 2 + rng() * 4 : 3 + rng() * 22, dk = Math.abs(M.nodes[r.g[j]].d - M.nodes[r.g[j + 1]].d); keep.wait.push(w); keep.tt.push(keep.tt[keep.tt.length - 1] + w + CS_RIDE(dk)); } else { keep.wait.push(0); keep.tt.push(keep.tt[keep.tt.length - 1] + r.len[j] / v); } keep.g.push(r.g[j + 1]); keep.lift.push(L); }
    p.trip = Object.assign(keep, { t1: keep.tt[keep.tt.length - 1], goal, from: T.from, rerouted: true });
    walkAs(p, goal); if (goal.visit) setVisit(p, goal.room); recount(p);
    if (S.onTrip) S.onTrip(p, p.trip, S);
    note(p, 'go', { to: goal.room, a: goal.act, lift: p.trip.lift.find((x) => x) || 0 });
  }
  // while walking, only someone on a round (or walking back to its home room) still counts at their post
  function walkAs(p, goal) { if (goal.act === 'round' || (p.act === 'round' && goal.at === p.at)) { p.act = 'round'; p.at = goal.at; } else if (p.act === 'round') { p.act = 'walk'; p.at = null; } }
  function arriveAt(p, goal) {
    p.trip = null; setRoom(p, goal.room); p.lastRoom = goal.room; p.act = goal.act; p.at = goal.at || null; p.arrivedAt = S.t; p.blockedSince = 0;
    if (!goal.visit && p.visit) setVisit(p, null); if (goal.visit && p.visit !== goal.room) setVisit(p, goal.room);
    p.actEnd = goal.dur ? S.t + goal.dur : 0; recount(p); p.until = S.t;
    if (goal.meal) { p.ate[goal.meal] = 1; p.lastAte = S.t; }
    // a holder back at their post releases their cover
    if (p.coverBy && p.counted === p.at) { const c = BY[p.coverBy]; p.coverBy = null; if (c) { c.coverFor = null; c.until = S.t; } }
    note(p, 'at', { room: goal.room, a: goal.act, post: p.at });
  }

  // ---------- what someone should be doing now ----------
  const mealOpen = (t) => { const day = Math.floor(t / 86400), h = (t - day * 86400) / 3600;
    for (const [n, [a, b]] of Object.entries(MEALS)) for (const k of [-24, 0]) if (h >= a + k && h < b + k) return { n, key: n + (day + (k ? -1 : 0)), t1: day * 86400 + (b + k) * 3600 }; return null; };
  // (at a handover only the one whose watch it is stays; the other goes to their battle station once the post allows)
  const redPost = (p) => { const own = POST[p.r.post], onW = codeAt(p, S.t) === DUTY;
    return !p.r.fixed && own.kind === 'watch' && own.watches.includes(p.r.watch) && own.min[2] > 0 && onW ? own : POST[p.r.battle]; };
  const callNow = (p) => (p.r.calls || []).find((c) => { const h = (S.t % 86400) / 3600; return h >= c.at[0] && h < c.at[1]; });
  // the duty post's goal (a roving post walks its round)
  function dutyGoal(p, q) {
    if (q.round && p.act === 'round' && p.counted === q.id) return roundNext(p, q);
    if (q.round && p.room === q.room && p.at === q.id && p.act === 'duty') return roundNext(p, q);
    return { room: q.room, act: 'duty', at: q.id };
  }
  function roundNext(p, q) {
    if (p.trip) return null; const R0 = q.round, here = R0.indexOf(p.room);
    if (p.act === 'round' && p.actEnd && S.t < p.actEnd) return { stay: true, until: p.actEnd };
    const nx = R0[(here + 1) % R0.length]; return { room: nx, act: 'round', at: q.id, dur: 150 + rng() * 240 };
  }
  function breakPlan(p) { // one 30-minute meal break a watch, if the post's meals are 'break' on this watch
    const q = POST[p.r.post], meals = typeof q.meals === 'string' ? q.meals : q.meals[p.r.watch]; if (meals !== 'break' || q.kind !== 'watch') return null;
    const sg = segAt(p, S.t); if (sg.code !== DUTY) return null; const key = Math.floor(sg.t0);
    if (p.brk && p.brk.key === key) return p.brk;
    // the meal that falls most squarely in the watch (at least an hour in, an hour before the end; up to an hour after it closes)
    let w = null; for (const [, [a, b]] of Object.entries(MEALS)) for (const k of [-1, 0, 1]) { const m0 = (Math.floor(sg.t0 / 86400) + k) * 86400 + a * 3600, m1 = (Math.floor(sg.t0 / 86400) + k) * 86400 + b * 3600;
      const s = Math.max(m0, sg.t0 + 3600), e = Math.min(m1 + 3600, sg.t1 - 3600); if (e - s > 1800 && (!w || e - s > w[1] - w[0])) w = [s, e]; }
    if (!w) w = [sg.t0 + 3 * 3600, sg.t1 - 3600];
    // (a break that can't be covered in time is taken late, up to an hour before the watch ends: the mess keeps food out)
    return (p.brk = { key, at: w[0] + csHash(p.i, key % 100000, 3) * (w[1] - w[0]) * 0.6, end: sg.t1 - 3600, done: false, asked: 0 });
  }
  function eatRoom(p, meal) { if (p.r.tier === 'o' && meal === 'dinner' && roomFree('2-ward')) return '2-ward'; return '4-mess'; }

  const span = ([a, b]) => a + rng() * (b - a);
  // pick an off-duty activity (5-20 minutes; meals 15-25), by the time of day and interests, within capacity and opening hours
  function pickLeisure(p, until) {
    const t = S.t, h = (t % 86400) / 3600, m = mealOpen(t), left = until - t, me = p.r;
    if (m && !p.ate[m.key] && t - p.lastAte > 3 * 3600 && left > 1500 && rng() < CS_TUNE.eat) { const room = eatRoom(p, m.n); if (roomFree(room)) return { room, act: 'meal', meal: m.key, dur: span(CS_TUNE.meal), visit: true }; }
    const sg = segAt(p, t), lateEve = sg.code === FREE && R.watches[me.watch] && sg.t1 - t < 75 * 60 && codeAt(p, sg.t1 + 60) === SLEEP;
    const opts = []; const add = (k, w) => { if (k !== p.last) opts.push([k, w]); };
    me.interests.forEach((k) => add(k, 3)); add('home', lateEve ? 12 : 1.5); add('lounge', 1); add('dayroom', me.dept === 'mar' ? 2 : 0.8); add('coffee', 1); add('library', 0.5); add('gym', 0.7);
    if (me.dept === 'mar') { add('margym', 2); add('range', 1.5); }
    for (let tries = 0; tries < 8 && opts.length; tries++) {
      let x = rng() * opts.reduce((a, o) => a + o[1], 0), k = opts[0][0]; for (const o of opts) { x -= o[1]; if (x < 0) { k = o[0]; break; } }
      const dur = Math.min(left - 60, span(CS_TUNE.leisure)); if (dur < 240) break;
      if (k === 'home') return { room: me.quarters, act: 'home', dur: Math.min(left - 60, span(CS_TUNE.home)), key: k };
      if (k === 'friends') { const f = p.friends[Math.floor(rng() * p.friends.length)]; if (f && !f.trip && f.room === f.r.quarters && f.act !== 'sleep' && roomFree(f.room)) return { room: f.room, act: 'visit', dur: Math.min(left - 60, span(CS_TUNE.visit)), visit: true, key: k, with: f.id }; opts.splice(opts.findIndex((o) => o[0] === k), 1); continue; }
      const I = R.interests[k], rooms = (I ? I.v : []).filter((r0) => { const v = VEN[r0]; if (!v) return false; if (v.open && !((h >= v.open[0] && h < v.open[1]) || (h + 24 >= v.open[0] && h + 24 < v.open[1]))) return false;
        if (v.who === 'officers' && me.tier !== 'o') return false; if (v.who === 'marines' && me.dept !== 'mar') return false; if (v.who === 'marines and security' && me.dept !== 'mar' && !/ecurity/.test(me.job)) return false; return roomFree(r0); });
      if (!rooms.length) { opts.splice(opts.findIndex((o) => o[0] === k), 1); continue; }
      return { room: rooms[Math.floor(rng() * rooms.length)], act: 'leisure', dur, visit: true, key: k };
    }
    return { room: me.quarters, act: 'home', dur: Math.max(120, Math.min(left - 30, 900)), key: 'home' };
  }

  // the goal now: { room, act, at, dur, visit } or { stay, until }
  function want(p) {
    const t = S.t, me = p.r, sg = segAt(p, t);
    // alerts
    if (S.level === 2) { if (p.act === 'sleep' && t < p.wakeAt) return { stay: true, until: p.wakeAt }; const q = POST[p.redAt] || redPost(p); return { room: q.room, act: 'battle', at: q.id }; }
    if (S.level === 1 && me.yellow) { const q = POST[me.yellow]; return { room: q.room, act: 'battle', at: q.id }; }
    if (t < p.drift) return { stay: true, until: p.drift };
    if (p.coverFor) { const h = BY[p.coverFor], q = POST[h.at || h.r.post];
      if (h.counted === q.id && p.counted === q.id && t - p.arrivedAt > 600) { p.coverFor = null; h.coverBy = null; } // they never went: stand down
      else return { room: q.room, act: 'cover', at: q.id }; }
    if (p.plan) { const P = p.plan; if (p.act === 'food' && p.room === P.stops[P.i] && t < p.actEnd) return { stay: true, until: p.actEnd };
      if (p.act === 'food' && p.room === P.stops[P.i]) P.i++; if (P.i < P.stops.length) return { room: P.stops[P.i], act: 'food', dur: 120 + rng() * 120 }; p.plan = null; }
    const call = callNow(p); if (call) return { room: POST[call.post].room, act: 'duty', at: call.post };
    const q = POST[me.post];
    // on duty (or the relief's lead time before it)
    const nd = sg.code === DUTY ? t : nextDuty(p, t), lead = travel(p, p.room || me.quarters, q.room) + 60 + csHash(p.i, Math.floor(nd / 3600), 5) * 240;
    // (the relief sets off to arrive 1-5 minutes early, or straight away if there's under 5 minutes to fill first, so
    // never more than 10 minutes early; one already at the post stays there, and so does one on the way)
    const pre = sg.code !== SLEEP && (nd - t <= lead + (nd <= sg.t1 + 60 ? 300 : 0) || (nd - t < 1800 && (p.counted === q.id || (p.trip && p.trip.goal.at === q.id))));
    if (sg.code === DUTY || pre) {
      if (sg.code === DUTY && S.level < 2) {
        // the meal break (normal or yellow), with cover where the post would drop below its minimum
        const b = breakPlan(p);
        if (b && !b.done && t >= b.at && t < b.end && p.counted === q.id) {
          if (canLeave(p)) { b.done = true; const room = eatRoom(p, 'x'); if (roomFree(room)) { const meal = mealOpen(t); return { room, act: 'break', dur: Math.max(900, 1800 - 2 * travel(p, p.room, room)), visit: true, meal: meal ? meal.key : null }; } }
          else if (!p.coverBy && t - b.asked > 300) { b.asked = t; askCover(p, q); }
        }
        if (b && b.done && p.act === 'break' && t < p.actEnd) return { stay: true, until: p.actEnd };
        // a duty errand (never from the bridge or the CIC, nor in a watch's first 15 or last 20 minutes), within the minimum
        if (p.act === 'errand' && t < p.actEnd) return { stay: true, until: p.actEnd };
        if (q.meals !== 'brought' && !q.round && p.counted === q.id && p.act === 'duty' && t >= p.errAt && t - sg.t0 > 900 && sg.t1 - t > 1200 && p.errands.length) {
          p.errAt = t + (me.rover ? CS_TUNE.errand.rover : CS_TUNE.errand.other) * (0.4 + rng() * 1.2);
          if (canLeave(p)) { const opts = p.errands.filter((r0) => r0 !== q.room && doorOf(r0) !== undefined); if (opts.length) { const room = opts[Math.floor(rng() * opts.length)]; if (!VEN[room] || roomFree(room)) return { room, act: 'errand', dur: span(CS_TUNE.errand.stay), visit: !!VEN[room] }; } }
        }
        // stewards and cooks carry the bridge's and the CIC's food up at the watch's meal
        if ((me.post === 'galley' || me.post === 'mess') && p.counted === q.id && S.food.due && !S.food.runner && canLeave(p)) { const F = S.food; F.runner = p.id; F.done[F.key] = p.id; F.due = false; p.plan = { stops: F.stops, i: 0 }; return { room: p.plan.stops[0], act: 'food', dur: 120 + rng() * 120 }; }
      }
      if (sg.code === DUTY || p.counted === q.id || p.trip) { const g = dutyGoal(p, q); if (g) return g; }
      return { room: q.room, act: 'duty', at: q.id };
    }
    if (sg.code === LUNCH) { const m = mealOpen(t); if (m && !p.ate[m.key] && p.act !== 'meal') return { room: '4-mess', act: 'meal', meal: m.key, dur: Math.min(sg.t1 - t - 600, 1500 + rng() * 600), visit: true };
      if (p.act === 'meal' && t < p.actEnd) return { stay: true, until: p.actEnd }; return { room: q.room, act: 'duty', at: q.id }; }
    if (sg.code === SLEEP) return { room: me.quarters, act: 'sleep' };
    const FREEACT = p.act === 'meal' || p.act === 'leisure' || p.act === 'visit' || p.act === 'home';
    // up and about: wash at home, then breakfast if the mess is serving
    const departBy = Math.min(sg.t1, nd - lead);
    if (FREEACT && p.actEnd && t < p.actEnd && t < departBy) return { stay: true, until: Math.min(p.actEnd, departBy) };
    if (sg.code === UP) { if (t - sg.t0 < 600 + csHash(p.i, Math.floor(t / 86400), 9) * 2100) return { room: me.quarters, act: 'up' }; // (10-45 min at home first, so breakfast doesn't start with a queue down the corridor: Designer, Dec 1)
      const m = mealOpen(t); if (m && !p.ate[m.key] && p.act !== 'meal' && departBy - t > 1200) return { room: eatRoom(p, m.n), act: 'meal', meal: m.key, dur: Math.min(departBy - t - 300, 900 + rng() * 600), visit: true }; }
    // free time: keep at the current pick until it ends, then choose again
    const g = pickLeisure(p, departBy); p.last = g.key || p.last; return g;
  }
  function askCover(p, q) {
    const list = (q.cover && q.cover[p.r.watch]) || []; for (const id of list) { const c = BY[id];
      if (!c || c === p || c.coverFor || c.plan || c.trip || c.act === 'sleep' || codeAt(c, S.t) !== DUTY || !c.counted || c.counted === q.id || !canLeave(c)) continue;
      c.coverFor = p.id; p.coverBy = c.id; c.until = S.t; note(p, 'cover', { by: c.id }); return true; }
    return false;
  }

  // ---------- thinking: compare what someone should do with what they're doing; leave only if the post allows ----------
  const same = (p, g) => p.room === g.room && p.act === g.act && (p.at || null) === (g.at || null);
  function think(p) {
    if (p.trip) return;
    const g = want(p);
    if (!g || g.stay || same(p, g)) p.blockedSince = 0;
    if (!g || g.stay) { p.until = g && g.until ? Math.max(S.t + 1, Math.min(g.until, S.t + 900)) : S.t + 60; return; }
    if (same(p, g)) { p.until = S.t + (p.actEnd && p.actEnd > S.t ? Math.min(p.actEnd - S.t, 600) : 60); if (p.act === 'sleep' || p.act === 'up') p.until = S.t + 120; return; }
    if (p.room === g.room && p.act !== g.act && !g.visit && !(p.counted && p.counted !== g.at && !canLeave(p))) { // a new task in the same room
      if (p.counted && g.at !== p.counted && !reliefReady(p)) { p.until = S.t + 15; return; }
      p.act = g.act; p.at = g.at || null; p.actEnd = g.dur ? S.t + g.dur : 0; p.arrivedAt = S.t; recount(p); p.until = S.t + 30;
      if (!g.visit && p.visit) setVisit(p, null); note(p, 'at', { room: p.room, a: p.act, post: p.at });
      if (p.coverFor) BY[p.coverFor].until = S.t; // the one they cover can go now
      return; }
    // leaving a post: wait for the relief to stand with you (handovers), and never leave it below its minimum
    if (p.counted && g.at !== p.counted) {
      if (!reliefReady(p) || !canLeave(p)) { if (!p.blockedSince) p.blockedSince = S.t; p.until = S.t + 15; return; }
    }
    if (g.visit && !roomFree(g.room) && g.room !== p.visit) { p.until = S.t + 30; return; } // full: choose again shortly
    if (p.coverFor && g.act !== 'cover') p.coverFor = null;
    p.blockedSince = 0;
    startTrip(p, g);
  }
  // the outgoing watchstander waits until their relief has been at the post 1-3 minutes (or 45 minutes past the hour,
  // if the relief never comes: then the minimum alone decides)
  function reliefReady(p) {
    if (S.level === 2 || p.counted !== p.r.post || !p.relief || p.coverBy) return true;
    const sg = segAt(p, S.t); if (sg.code === DUTY) return true;
    if (S.t - sg.t0 > 2700) return true;
    const r = BY[p.relief]; return r.counted === p.counted && S.t >= r.arrivedAt + 60 + csHash(p.i, Math.floor(S.t / 86400), 11) * 120;
  }

  // ---------- the clock ----------
  function stepOnce(dt) {
    S.t += dt;
    if (S.level === 0 || S.level === 1) foodTick();
    for (const p of S.people) {
      if (p.trip && S.t >= p.trip.t1) arriveAt(p, p.trip.goal);
      if (!p.trip && S.t >= p.until) think(p);
    }
  }
  // the food runs: once a watch, at its meal, a cook or steward who can leave carries food up
  // (done: run key -> the runner's id, or 0 if nobody could go within the hour)
  S.food = { due: false, runner: null, key: null, stops: [], done: {} };
  function foodTick() {
    const F = S.food, h = (S.t % 86400) / 3600, day = Math.floor(S.t / 86400);
    if (F.runner) { const r = BY[F.runner]; if (!r.plan) F.runner = null; }
    for (const [w, at] of [['A', 12], ['B', 18.25], ['G', 0.5]]) { const key = w + day; if (key in F.done) continue;
      if (h >= at + 1) { if (F.key === key) { F.due = false; F.done[key] = 0; } continue; }
      if (h < at || F.due || F.runner) continue;
      F.due = true; F.key = key; const sb = POST['sickbay-dr'].meals; F.stops = ['1-bridge', '7-cic'].concat(typeof sb === 'object' && sb[w] === 'brought' ? ['3-01'] : []);
      S.people.forEach((p) => { if (p.r.post === 'galley' || p.r.post === 'mess') p.until = Math.min(p.until, S.t); }); }
  }
  S.step = function (dt) { if (!S.ready) return; let left = dt; while (left > 1e-9) { const d = Math.min(left, 5); stepOnce(d); left -= d; } };
  S.setAlert = function (a) {
    const L = a === 'red' ? 2 : a === 'yellow' ? 1 : 0; if (L === S.level) return; const was = S.level; S.level = L; S.levelAt = S.t;
    if (S.food.due) S.food.done[S.food.key] = 0; S.food.due = false; S.food.runner = null;
    // battle stations are fixed when the alarm sounds (a watch that changes during the alert doesn't move anyone)
    if (L === 2) S.people.forEach((p) => { p.redAt = was === 2 ? p.redAt : redPost(p).id; }); else S.people.forEach((p) => { p.redAt = null; });
    S.people.forEach((p) => {
      if (p.coverFor) p.coverFor = null; p.coverBy = null; p.plan = null;
      if (L === 2) { p.wakeAt = S.t + 20 + csHash(p.i, Math.floor(S.t), 13) * 40; p.drift = 0; }
      if (L === 0 || (L === 1 && was === 2)) p.drift = S.t + csHash(p.i, Math.floor(S.t), 17) * CS_STAND_DOWN;
      p.until = S.t;
      if (p.trip && (L === 2 || (L === 1 && p.r.yellow)) && (!p.counted || canLeave(p))) { const g = want(p); if (g && !g.stay && g.room !== p.trip.goal.room) reroute(p, g); }
    });
    S.prevLevel = was; (S.alerts = S.alerts || []).push([S.t, a]);
  };

  // ---------- reading the ledger ----------
  S.clock = () => { const m = Math.floor((S.t % 86400) / 60); return String(Math.floor(m / 60)).padStart(2, '0') + String(m % 60).padStart(2, '0'); };
  S.person = (id) => BY[id];
  // where someone is now: in a room ({ deck, room, p: the room's door }), walking ({ deck, p, dir }), at a lift door or riding
  S.where = function (id, t = S.t) {
    const p = typeof id === 'string' ? BY[id] : id; if (!p.trip) { const g = doorOf(p.room), n = M.nodes[g]; return { deck: R.rooms[p.room] ? R.rooms[p.room].d : n.d, room: p.room, p: n.p, act: p.act }; }
    const T = p.trip; let k = 0; while (k < T.tt.length - 2 && T.tt[k + 1] <= t) k++;
    const a = M.nodes[T.g[k]], b = M.nodes[T.g[k + 1]], L = T.lift[k];
    if (L) return t < T.tt[k] + T.wait[k] ? { deck: a.d, p: a.p, lift: L, waiting: true, to: T.goal.room, act: T.goal.act } : { deck: null, lift: L, riding: true, from: a.d, toDeck: b.d, to: T.goal.room, act: T.goal.act };
    const f = Math.max(0, Math.min(1, (t - T.tt[k]) / ((T.tt[k + 1] - T.tt[k]) || 1)));
    return { deck: a.d, p: [a.p[0] + (b.p[0] - a.p[0]) * f, a.p[1] + (b.p[1] - a.p[1]) * f], dir: [b.p[0] - a.p[0], b.p[1] - a.p[1]], walking: true, to: T.goal.room, act: T.goal.act };
  };
  // where on their trip a walker is, for drawing (crewlive.js): the leg they're on (a to b, deck, plan points), how far
  // along (f), seconds since the leg began and until it ends, and whether a lift or a room's door is at either end
  S.leg = function (p, t = S.t) {
    const T = p.trip; if (!T) return null; let k = 0; while (k < T.tt.length - 2 && T.tt[k + 1] <= t) k++;
    const a = M.nodes[T.g[k]], b = M.nodes[T.g[k + 1]], L = T.lift[k];
    return { k, a, b, lift: L, wait: T.wait[k], t0: T.tt[k], t1: T.tt[k + 1], since: t - T.tt[k], left: T.tt[k + 1] - t,
      f: Math.max(0, Math.min(1, (t - T.tt[k] - (L ? T.wait[k] : 0)) / ((T.tt[k + 1] - T.tt[k] - (L ? T.wait[k] : 0)) || 1))),
      first: k === 0, last: k === T.g.length - 2, afterLift: k > 0 && !!T.lift[k - 1], beforeLift: k + 1 < T.lift.length && !!T.lift[k + 1],
      from: T.from, to: T.goal.room, act: T.goal.act };
  };
  const ACT = { sleep: 'asleep', up: 'getting up', duty: 'on duty', cover: 'covering a post', break: 'on a meal break', meal: 'eating', leisure: 'off duty', visit: 'visiting a friend', home: 'in their quarters', errand: 'on an errand', food: 'carrying food up', round: 'on rounds', battle: 'at battle stations' };
  const GO = { sleep: 'heading to bed', up: 'heading home', duty: 'heading to their post', cover: 'going to cover a post', break: 'off for a meal break', meal: 'heading for a meal', leisure: 'heading to', visit: 'visiting a friend', home: 'heading home', errand: 'on an errand to', food: 'carrying food to', round: 'on rounds:', battle: 'running to their battle station' };
  const rn = (r) => (R.rooms[r] ? R.rooms[r].n : r);
  S.doing = function (id) {
    const p = typeof id === 'string' ? BY[id] : id;
    if (p.trip) { const g = p.trip.goal, w = S.where(p); const s = (['leisure', 'errand', 'food', 'round'].includes(g.act) ? GO[g.act] + ' ' + rn(g.room).toLowerCase() : g.act === 'duty' ? 'heading to ' + rn(g.room).toLowerCase() : g.act === 'meal' || g.act === 'break' ? (g.act === 'break' ? 'off for a meal break, ' : 'heading for a meal, ') + rn(g.room).toLowerCase() : GO[g.act]); return w.riding ? s + ' (in Lift ' + w.lift + ')' : s; }
    if (p.counted !== p.at && p.at) return 'standing by';
    return (ACT[p.act] || p.act) + (['sleep', 'up', 'home'].includes(p.act) ? '' : ': ' + rn(p.room).toLowerCase());
  };
  // everyone's state checked from scratch (the tests call this): returns a list of problems, empty if the ledger is true
  S.audit = function (raise = 300, back = 600) {
    const bad = [], cnt = {}, occ = {}, vis = {};
    S.people.forEach((p) => {
      if (!!p.trip === !!p.room) bad.push(p.id + ' is ' + (p.trip ? 'both walking and in ' + p.room : 'nowhere'));
      if (p.room) occ[p.room] = (occ[p.room] || 0) + 1; if (p.visit) vis[p.visit] = (vis[p.visit] || 0) + 1;
      const c = contributes(p); if (c !== p.counted) bad.push(p.id + ' counted at ' + p.counted + ' but should be ' + c); if (c) cnt[c] = (cnt[c] || 0) + 1;
      if (p.trip && (S.t < p.trip.tt[0] - 1e-6 || S.t > p.trip.t1 + 1e-6)) bad.push(p.id + ' off their trip\'s timeline');
    });
    R.posts.forEach((q) => { if ((cnt[q.id] || 0) !== S.cnt[q.id]) bad.push('post ' + q.id + ' count drifted');
      // the minimum: normal posts always; during the first `grace` seconds of an alert, the lower of the old and new minimum
      // (a stand-down allows `back` seconds for posts emptied at battle stations, the galley's for one, to fill again)
      let m = minNow(q); const g = S.level >= (S.prevLevel || 0) ? raise : back;
      if (S.t - S.levelAt < g) { const save = S.level; S.level = S.prevLevel || 0; const m0 = minNow(q); S.level = save; m = Math.min(m, m0); }
      if (S.cnt[q.id] < m) bad.push(`post ${q.id} has ${S.cnt[q.id]} < ${m}`); });
    Object.entries(occ).forEach(([r, n]) => { if ((S.occ[r] || 0) !== n) bad.push('room ' + r + ' count drifted');
      const v = VEN[r]; if (v && n > v.cap) bad.push(`venue ${r} has ${n} > ${v.cap}`); const rr = R.rooms[r]; if (rr && rr.b && n > rr.b + 2) bad.push(`cabin ${r} has ${n}`); });
    Object.entries(vis).forEach(([r, n]) => { if (n > vcap(r)) bad.push(`visitors in ${r}: ${n} > ${vcap(r)}`); });
    return bad;
  };
  S.minNow = (id) => minNow(POST[id]);
  S.redPost = (id) => BY[id].redAt || redPost(BY[id]).id;

  // ---------- the start: place everyone by their schedule six hours before the chosen hour, then run up to it ----------
  const start = opts.start !== undefined ? opts.start : (rng() < 0.75 ? 7 + rng() * 16 : (23 + rng() * 8) % 24);
  S.start = start;
  const T = 86400 + start * 3600, t0 = T - 6 * 3600; S.t = t0;
  S.people.forEach((p) => {
    const sg = segAt(p, t0), q = POST[p.r.post];
    if (sg.code === DUTY) { setRoom(p, q.room); p.act = 'duty'; p.at = q.id; }
    else if (sg.code === SLEEP) { setRoom(p, p.r.quarters); p.act = 'sleep'; }
    else { setRoom(p, p.r.quarters); p.act = 'home'; }
    p.lastRoom = p.room; p.arrivedAt = t0 - 3600; recount(p); p.until = t0 + csHash(p.i, 3, 3) * 900; p.errAt = t0 + csHash(p.i, 5, 5) * 5400; p.drift = 0;
  });
  // (opts.warm 'slice': the game runs the six hours a few milliseconds a frame, S.warmStep, so the page never freezes;
  // until S.ready, step() holds the clock)
  S.ready = opts.warm !== 'slice';
  S.warmStep = function (ms) { const t1 = (typeof performance !== 'undefined' ? performance.now() : Date.now()) + ms;
    while (S.t < T - 1e-6) { stepOnce(Math.min(10, T - S.t)); if ((typeof performance !== 'undefined' ? performance.now() : Date.now()) > t1) break; }
    if (S.t >= T - 1e-6) S.ready = true; return S.ready; };
  if (opts.warm !== false && opts.warm !== 'slice') while (S.t < T - 1e-6) stepOnce(Math.min(10, T - S.t));
  return S;
}
if (typeof module !== 'undefined') module.exports = { crewSimCreate, crewSimMap, CS_LIFTS, CS_HAND, CS_TUNE };
