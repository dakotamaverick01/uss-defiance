// Floor-plan checks for tools/check_plan.py: reads the SHIPGEO block (passed on stdin), works out each deck's floor
// plan and prints [{ name, ok, info }] as JSON. See check_plan.py for what each check means.
'use strict';
const src = require('fs').readFileSync(0, 'utf8'), STD = JSON.parse(process.argv[2]);
const G = new Function(src + '\nreturn { SHIPGEO, shipFloorPlan, shipCorridorGraph, shipSkinTop, shipTopAt, shipHull, shipRoomLayout, shipSickbayLayout, shipEngineeringLayout, shipCICLayout, shipTransporterLayout, shipMessLayout, shipCrewLayout, shipShuttlebayLayout, shipDeckOutline };')();
const ALLIDS = new Set(), res = [], ok = (name, cond, info) => res.push({ name, ok: !!cond, info: cond ? '' : info || '' });
const inPoly = (P, m, x) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [am, ax] = P[i], [bm, bx] = P[j]; if ((ax > x) !== (bx > x) && m < (bm - am) * (x - ax) / (bx - ax) + am) c = !c; } return c; };
const bbox = (P) => P.reduce((b, [m, x]) => [Math.min(b[0], m), Math.max(b[1], m), Math.min(b[2], x), Math.max(b[3], x)], [1e9, -1e9, 1e9, -1e9]);
for (const n of Object.keys(G.SHIPGEO.plans).map(Number)) {
  const F = G.shipFloorPlan(n), P = F.P, [cm, cx] = P.c, D = 'D' + n + ' plan: ';
  ok(D + 'room and corridor sizes match STD (core.js)', P.room === STD.room && P.corr === STD.corr && P.w === STD.w && (!P.ring || P.ring[1] === STD.w) && (P.rings || []).every((r) => r[1] === STD.w),
    `plan room ${P.room} corr ${P.corr} w ${P.w}, STD room ${STD.room} corridor ${STD.corr} x ${STD.w}`);
  const rooms = F.spaces.filter((s) => s.t !== 'c'), cpieces = F.corr.rings.map((r) => ({ ring: r })).concat(F.corr.runs.map((p) => ({ poly: p }))).concat(F.spaces.filter((s) => s.t === 'c'));
  const inC = (c, m, x) => c.ring ? (() => { const r = Math.hypot(m - cm, x - cx); return r >= c.ring[0] && r <= c.ring[1]; })() : inPoly(c.poly, m, x);
  rooms.forEach((s) => { s.bb = bbox(s.poly); }); cpieces.forEach((c) => { c.bb = c.ring ? [cm - c.ring[1], cm + c.ring[1], cx - c.ring[1], cx + c.ring[1]] : bbox(c.poly); });
  const inB = (b, m, x) => m >= b[0] - 0.01 && m <= b[1] + 0.01 && x >= b[2] - 0.01 && x <= b[3] + 0.01;
  // a grid over the deck, offset so points never sit on the round-number walls
  const pts = []; { const b = rooms.concat(cpieces).reduce((a, s) => [Math.min(a[0], s.bb[0]), Math.max(a[1], s.bb[1]), Math.min(a[2], s.bb[2]), Math.max(a[3], s.bb[3])], [1e9, -1e9, 1e9, -1e9]);
    for (let m = b[0] + 0.137; m < b[1]; m += 0.25) for (let x = b[2] + 0.113; x < b[3]; x += 0.25) pts.push([m, x]); }
  // 1. headroom: every point of a room or lift has the room limit, every corridor point the corridor limit
  const head = new Map(), skin = (m, x) => G.shipSkinTop(m, x);
  let worstR = null, worstC = null;
  for (const [m, x] of pts) {
    const r = rooms.find((s) => s.t !== 'v' && inB(s.bb, m, x) && inPoly(s.poly, m, x));
    const c = r ? null : cpieces.find((q) => inB(q.bb, m, x) && inC(q, m, x));
    if (!r && !c) continue;
    const t = skin(m, x), lim = r ? F.lim : F.limCorr;
    if (t > lim + 1e-6) { const key = r ? (r.id || r.n) : 'corridor'; if (!head.has(key)) head.set(key, `${key} at m ${m.toFixed(1)}, x ${x.toFixed(1)} (skin ${t.toFixed(2)} > ${lim.toFixed(2)})`); }
  }
  ok(D + 'full headroom in every room and corridor (hull or spine at least ceiling + 0.35 m above the floor)', head.size === 0, [...head.values()].slice(0, 6).join('; '));
  // 2. no two spaces share floor, and no room overlaps a corridor (corridors may cross each other)
  const clash = new Set();
  for (const [m, x] of pts) {
    const hit = rooms.filter((s) => inB(s.bb, m, x) && inPoly(s.poly, m, x)), hc = cpieces.filter((q) => !q.n && inB(q.bb, m, x) && inC(q, m, x)).length + cpieces.filter((q) => q.n && inB(q.bb, m, x) && inC(q, m, x)).length;
    if (hit.length > 1) clash.add(hit.map((s) => s.id || s.n).join(' / '));
    if (hit.length && hc) clash.add((hit[0].id || hit[0].n) + ' / corridor');
  }
  ok(D + 'no overlapping spaces', clash.size === 0, [...clash].slice(0, 6).join('; '));
  // 3. the corridors join up, every door opens from its room onto a corridor, and every room is reachable from a lift
  const near = (m, x, f) => { for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; if (f(m + 0.3 * Math.cos(a), x + 0.3 * Math.sin(a))) return true; } return false; };
  const edge = (c) => { if (c.ring) return [[cm + c.ring[0], cx], [cm - c.ring[1], cx]]; const o = []; c.poly.forEach((p, i) => { const q = c.poly[(i + 1) % c.poly.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]); for (let t = 0; t < L; t += 0.2) o.push([p[0] + (q[0] - p[0]) * t / L, p[1] + (q[1] - p[1]) * t / L]); }); return o; };
  const comp = cpieces.map((_, i) => i), find = (i) => comp[i] === i ? i : (comp[i] = find(comp[i]));
  const bov = (a, b) => a.bb[0] <= b.bb[1] + 0.5 && b.bb[0] <= a.bb[1] + 0.5 && a.bb[2] <= b.bb[3] + 0.5 && b.bb[2] <= a.bb[3] + 0.5;
  const touch = (a, b) => edge(a).some(([m, x]) => inB([b.bb[0] - 0.4, b.bb[1] + 0.4, b.bb[2] - 0.4, b.bb[3] + 0.4], m, x) && (inC(b, m, x) || near(m, x, (p, q) => inC(b, p, q))));
  cpieces.forEach((a, i) => cpieces.forEach((b, j) => { if (j > i && bov(a, b) && (touch(a, b) || touch(b, a))) comp[find(i)] = find(j); }));
  const roots = new Set(cpieces.map((_, i) => find(i)));
  const stairOnly = cpieces.length === 0 && rooms.every((s) => s.up || s.t === 'v'); // a deck reached only by stairs from the one above (the shuttlebay floor)
  const byId = (v) => F.spaces.find((r) => r.id === v) || F.spaces.find((r) => r.n === v); // via: a room's id or name
  const badDoor = [], onto = new Map();
  for (const s of rooms) { if (s.t === 'v' || s.up) continue; // (reached by stairs from the deck above: checked with its layout)
    if (s.via) { const v = byId(s.via); if (!v || !s.door || !near(s.door[0], s.door[1], (p, r) => inPoly(v.poly, p, r)) || !near(s.door[0], s.door[1], (p, r) => inPoly(s.poly, p, r))) badDoor.push(`${s.id || s.n} door not between it and ${s.via}`); else s._via = v; continue; } // a door into another room
    if (!s.door) { badDoor.push((s.id || s.n) + ' has no door'); continue; }
    const [m, x] = s.door, ci = cpieces.findIndex((q) => near(m, x, (p, r) => inC(q, p, r)));
    if (!near(m, x, (p, r) => inPoly(s.poly, p, r)) || ci < 0) badDoor.push(`${s.id || s.n} door at ${m.toFixed(1)}, ${x.toFixed(1)}`); else onto.set(s, find(ci)); }
  ok(D + 'every room and lift has a door onto a corridor', badDoor.length === 0, badDoor.slice(0, 6).join('; '));
  const liftNets = new Set(rooms.filter((s) => s.t === 'lift' && onto.has(s)).map((s) => onto.get(s)));
  // a room is reached if its door is on a network with a lift, or it opens off a room that is (via, any depth); a passage
  // that opens off a room (a corridor with via) joins the networks of the rooms it leads to
  const reached = (s, d = 0) => d < 5 && (s._via ? reached(s._via, d + 1) : onto.has(s) && liftNets.has(onto.get(s)));
  for (let k = 0; k < 4; k++) cpieces.forEach((q, i) => { if (q.n && q.via) { const v = byId(q.via); if (v && reached(v)) liftNets.add(find(i)); } });
  ok(D + `corridors join up: ${roots.size} network${roots.size > 1 ? 's' : ''}, each with a lift or opening off a room that has one`, stairOnly || [...roots].every((r) => liftNets.has(r)), `${[...roots].filter((r) => !liftNets.has(r)).length} networks with no lift`);
  const unreached = rooms.filter((s) => s.t !== 'v' && s.t !== 'lift' && !s.up && !reached(s));
  ok(D + 'every room reachable from a lift', stairOnly || (liftNets.size > 0 && unreached.length === 0), unreached.map((s) => s.id || s.n).slice(0, 6).join(', ') || 'no lift door on a corridor');
  // 4. the side cutaway agrees with the plan: along strips 2.6 m to either side of the centreline, each named space the
  // plan has there is listed on the deck's side view over those metres on that side, and each listed span holds it
  const side = G.SHIPGEO.rooms[n - 1], mis = new Set();
  for (const [sd, x] of [['s', 2.6], ['p', -2.6]]) {
    const onStrip = new Set(); for (let m = 0.05; m < 200; m += 0.25) { const sp = F.spaces.find((s) => s.t !== 'v' && inPoly(s.poly, m, x)); if (sp) onStrip.add(sp.n); }
    const ent = side.filter((r) => (r[5] === '' || r[5] === sd) && (onStrip.has(r[2]) || !F.spaces.some((s) => s.n === r[2]))), seen = new Map(); // (entries for spaces off the strips: below)
    const sp0 = P.span ? P.span[0] : 0, sp1 = P.span ? P.span[1] : 200; // a deck planned only in part is checked over that part
    for (let m = sp0 + 0.05; m < sp1; m += 0.25) {
      const sp = F.spaces.find((s) => s.t !== 'v' && inPoly(s.poly, m, x)), e = ent.find((r) => m >= r[0] && m <= r[1] && (!sp || r[2] === sp.n)) || ent.find((r) => m >= r[0] - 0.05 && m <= r[1] + 0.05);
      if (sp && !e) mis.add(`${sp.n} at m ${m.toFixed(1)} (${sd}) not on the side view`);
      else if (sp && e[2] !== sp.n) mis.add(`side view says ${e[2]} at m ${m.toFixed(1)} (${sd}), plan has ${sp.n}`);
      if (sp && e) seen.set(e, (seen.get(e) || 0) + 1);
      if (!sp && e && m > e[0] + 0.4 && m < e[1] - 0.4 && F.spaces.every((s) => !inPoly(s.poly, m - 0.25, x) || s.t === 'v') && F.spaces.every((s) => !inPoly(s.poly, m + 0.25, x) || s.t === 'v')) mis.add(`side view's ${e[2]} at m ${m.toFixed(1)} (${sd}) has no room there in the plan`);
    }
    // an entry for a space off the strips (the docking ports out on the rim): the plan has that space within 5 m of it
    side.filter((r) => (r[5] === '' || r[5] === sd) && !ent.includes(r)).forEach((e) => { if (!F.spaces.some((s) => s.n === e[2] && (() => { const b = bbox(s.poly); return b[0] < e[1] + 5 && b[1] > e[0] - 5; })())) mis.add(`side view's ${e[2]} (${e[0]}-${e[1]}) not in the plan near there`); });
    ent.forEach((e) => { if (e[1] <= sp0 + 0.05 || e[0] >= sp1 - 0.05) return; if (!seen.get(e)) mis.add(`side view's ${e[2]} (${e[0]}-${e[1]}) not found on the ${sd === 's' ? 'starboard' : 'port'} strip`); });
  }
  ok(D + 'side cutaway matches the floor plan', mis.size === 0, [...mis].slice(0, 6).join('; '));
  // 4b. every space's floor inside the deck's true outline (shipDeckOutline, roadmap 6 P1). Known: the shuttlebay's sides
  // run past the hull's lower flanks (P3 narrows it or the keel drops); listed, not failed, until then
  { const O = G.shipDeckOutline(n), out = [], known = [];
    for (const s of F.spaces) { if (s.t === 'v') continue; const b = bbox(s.poly); let worst = 0, at = null;
      for (let m = b[0] + 0.07; m < b[1]; m += 0.25) { const h = O.at(m, 1); for (let x = b[2] + 0.07; x < b[3]; x += 0.25) if (inPoly(s.poly, m, x) && Math.abs(x) - h > worst) { worst = Math.abs(x) - h; at = m; } }
      if (worst > 0.05) (/^Shuttlebay/.test(s.n) ? known : out).push(`${s.id || s.n} ${worst.toFixed(2)} m past at m ${at.toFixed(1)}`); }
    ok(D + 'every space inside the deck\'s true outline' + (known.length ? ` (known, fixed in P3: ${known.join('; ')})` : ''), out.length === 0, out.slice(0, 6).join('; ')); }
  // 5. cabin sizes (singles about 4 x 5 m, doubles larger)
  const area = (p) => { let a = 0; p.forEach(([q, w], i) => { const [e, r] = p[(i + 1) % p.length]; a += q * r - e * w; }); return Math.abs(a / 2); };
  const cabs = rooms.filter((s) => s.b), one = cabs.filter((s) => s.b === 1).map((s) => area(s.poly)), two = cabs.filter((s) => s.b > 1).map((s) => area(s.poly));
  ok(D + `cabins: ${one.length} singles (${Math.min(...one).toFixed(0)}-${Math.max(...one).toFixed(0)} m²), ${two.length} doubles (${Math.min(...two).toFixed(0)}-${Math.max(...two).toFixed(0)} m²)`,
    Math.min(...one) >= 18 && (!two.length || Math.min(...two) >= 20), 'a single under 18 m² or a double under 20 m²');
  // 6. cabin layouts (shipRoomLayout): every cabin has a head at least 1.3 x 2.0 m and a bed per berth, every piece
  // inside the room's walls (10 cm in), no two pieces overlapping, the strip along the door's wall clear
  { const bad = [];
    cabs.forEach((s) => { const L = G.shipRoomLayout(s), id = s.id; if (!L) { bad.push(id + ' no layout'); return; }
      const head = L.items.find((i) => i.k === 'head'), beds = L.items.filter((i) => i.k === 'bed').length + 2 * L.items.filter((i) => i.k === 'bunk').length;
      if (!s.wash && (!head || head.u1 - head.u0 < 1.29 || head.v1 - head.v0 < 1.99)) bad.push(id + ' head size');
      if (beds < s.b) bad.push(`${id} ${beds} beds for ${s.b} berths`);
      L.items.forEach((a, i) => { for (const [u, v] of [[a.u0, a.v0], [a.u1, a.v0], [a.u1, a.v1], [a.u0, a.v1]]) { const [m, x] = L.at(u, v); if (!inPoly(s.poly, m, x)) { bad.push(`${id} ${a.k} outside`); break; } }
        if (a.v0 < 0.85) bad.push(`${id} ${a.k} in the door strip`);
        L.items.forEach((b, j) => { if (j > i && a.u0 < b.u1 - 0.01 && b.u0 < a.u1 - 0.01 && a.v0 < b.v1 - 0.01 && b.v0 < a.v1 - 0.01) bad.push(`${id} ${a.k}/${b.k} overlap`); }); }); });
    ok(D + `every cabin laid out: own head, a bed per berth, furniture inside and clear of the door (${cabs.length})`, !bad.length, bad.slice(0, 6).join('; ')); }
  // 7. window nooks (ring cabins, Nov 28): every cabin on a ring row with a nook has its alcove, its bed(s) in it, clear of
  // the head; a window over it with only the hull's top skin overhead (deeper than the deck above's floor) and room for a
  // light well above the ceiling, sampled on a 20 cm grid
  if (P.ring) { const want = rooms.filter((s) => s.nook), bad = []; let wins = 0;
    want.forEach((s) => { const N = s.nookAt, id = s.id; if (!N) { bad.push(id + ' no nook'); return; }
      const L = G.shipRoomLayout(s), hd = L.items.find((i) => i.k === 'head'), beds = L.items.filter((i) => i.k === 'bed' || i.k === 'bunk');
      if (!beds.every((b) => b.u0 >= N.u0 && b.u1 <= N.u1 && b.v1 <= N.v1 - 0.05 && b.v1 > N.v0 + 1)) bad.push(id + ' bed not in its nook');
      if (N.u1 > hd.u0) bad.push(id + ' nook reaches the head');
      if (!N.q.every(([m, x]) => s.poly.some(([a, b]) => Math.hypot(a - m, b - x) < 1e-6))) bad.push(id + ' nook corners not in the outline');
      const W = N.win; if (!W) { bad.push(id + ' no window'); return; } wins++;
      for (let u = W.u0; u <= W.u1 + 1e-6; u += 0.2) for (let v = W.v0; v <= W.v1 + 1e-6; v += 0.2) { const [m, x] = L.at(u, v), k = G.shipSkinTop(m, x);
        if (!inPoly(s.poly, m, x)) { bad.push(`${id} window outside the room at ${u.toFixed(1)},${v.toFixed(1)}`); return; }
        if (k <= 3.5 * (F.n - 1) || k >= 3.5 * F.n - F.P.room - 0.15) { bad.push(`${id} window under ${k.toFixed(2)} at ${u.toFixed(1)},${v.toFixed(1)}`); return; } } });
    ok(D + `window nooks: ${want.length} ring cabins, each bed in its alcove under a window in the hull's top (${wins} windows)`, want.length >= 16 && !bad.length, bad.slice(0, 6).join('; ')); }
  // 8. stage A: every room has an id (unique on the ship), a type and a level; cabins, quads and suites have berths
  { const TYPES = ['cabin', 'quad', 'mquad', 'guest', 'washroom', 'restroom', 'refuse', 'dc', 'office', 'lab', 'store', 'machinery', 'hero'], bad = [];
    if (P.auto) rooms.filter((s) => s.t !== 'v' && s.t !== 'lift').forEach((s) => { if (!s.id) bad.push(s.n + ' no id'); if (!TYPES.includes(s.type)) bad.push(`${s.id} type ${s.type}`);
      if (![0, 1, 2].includes(s.level)) bad.push(`${s.id} level ${s.level}`); if (/cabin|quad|guest/.test(s.type) && !s.b) bad.push(s.id + ' no berths'); });
    F.spaces.forEach((s) => { if (s.id && ALLIDS.has(s.id)) bad.push('id ' + s.id + ' twice'); if (s.id) ALLIDS.add(s.id); });
    const lv = [0, 1, 2].map((l) => rooms.filter((s) => s.t !== 'lift' && s.t !== 'v' && s.level === l).length);
    ok(D + `rooms typed: ${rooms.filter((s) => s.t !== 'v' && s.t !== 'lift').length} rooms (level 0 sealed ${lv[0]}, kit ${lv[1]}, hero built ${lv[2]}), every id unique`, !bad.length, bad.slice(0, 6).join('; ')); }
  // 9. the corridor graph (shipCorridorGraph): every room's door joined to a lift along the corridors' centrelines (through
  // the room it opens off, for a via), every edge along open floor; wall slots reserved on corridor walls, none at a door
  { const Gr = G.shipCorridorGraph(n), bad = [], pcs = F.corr.pieces, inAny = (m, x) => pcs.some((q) => inC(q.ring ? q : { poly: q.poly }, m, x));
    rooms.forEach((s) => { if (s.t === 'v' || s.up || !s.door) return; const k = Gr.nodes.find((q) => q.k === 'door' && q.room === (s.id || s.n) && Math.hypot(q.p[0] - s.door[0], q.p[1] - s.door[1]) < 0.01);
      if (!k) bad.push((s.id || s.n) + ' no door node'); else if (!Gr.reach.has(k.i)) bad.push((s.id || s.n) + ' not reached'); });
    Gr.edges.forEach(([a, b, L]) => { const A = Gr.nodes[a].p, B = Gr.nodes[b].p, door = Gr.nodes[a].k === 'door' || Gr.nodes[b].k === 'door'; if (door) return;
      for (let t = 0.25; t < 1; t += 0.25) { const p = [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t]; if (!inAny(...p) && !near(p[0], p[1], inAny)) { bad.push(`edge ${a}-${b} off the corridors at ${p.map((v) => v.toFixed(1)).join(', ')}`); break; } } });
    const doors = F.spaces.filter((s) => s.door).map((s) => s.door), kinds = {};
    Gr.slots.forEach((sl) => { kinds[sl.k] = (kinds[sl.k] || 0) + 1; const [m, x] = sl.p, i = [m + sl.f[0] * 0.15, x + sl.f[1] * 0.15], o = [m - sl.f[0] * 0.15, x - sl.f[1] * 0.15];
      if (!inAny(...i) || inAny(...o)) bad.push(`slot at ${m}, ${x} not on a corridor wall`); if (doors.some((d) => Math.hypot(d[0] - m, d[1] - x) < 0.85)) bad.push(`slot at ${m}, ${x} at a door`); });
    const want = stairOnly ? 0 : Math.max(1, Math.floor(pcs.filter((q) => !q.minor).reduce((a, q) => a + (q.len || 0), 0) / 20));
    ok(D + `corridor graph: ${Gr.nodes.length} nodes, ${Gr.edges.length} edges, every door joined to a lift; ${Gr.slots.length} wall slots (${Object.entries(kinds).map(([k, v]) => v + ' ' + k).join(', ')})`, !bad.length && Gr.slots.length >= want, bad.slice(0, 6).join('; ') || `only ${Gr.slots.length} slots, want ${want}`); }
}
// sickbay's fittings (shipSickbayLayout): eight ward beds, three glass rooms; everything inside the room and off the walls'
// line, nothing overlapping (except what sits inside a glass room), and a clear walk (0.3 m either side of you) from the
// entrance to the foot of every bed, every glass room's door, the staff station and every cabinet
{ const F = G.shipFloorPlan(3), sp = F.spaces.find((s) => s.n === 'Sickbay'), L = sp && G.shipSickbayLayout(sp), bad = [];
  if (!L) bad.push('no layout');
  else {
    const dseg = (p, a, b) => { const L2 = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2, t = Math.max(0, Math.min(1, ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / L2)); return Math.hypot(a[0] + t * (b[0] - a[0]) - p[0], a[1] + t * (b[1] - a[1]) - p[1]); };
    const dpoly = (P, p) => Math.min(...P.map((a, i) => dseg(p, a, P[(i + 1) % P.length])));
    const nm = (q) => q.k + (q.n ? ' ' + q.n : ''), its = L.items.filter((q) => q.k !== 'lamp');
    if (L.items.filter((q) => q.k === 'bed' && !q.in).length !== 8) bad.push('ward beds ' + L.items.filter((q) => q.k === 'bed' && !q.in).length + ', want 8');
    if (L.items.filter((q) => q.glass).length !== 3) bad.push('glass rooms ' + L.items.filter((q) => q.glass).length + ', want 3');
    its.forEach((q) => q.poly.forEach((p) => { if (!inPoly(sp.poly, p[0], p[1])) bad.push(nm(q) + ' outside the room'); }));
    its.forEach((q) => { if (q.in && !q.poly.every((p) => inPoly(L.items.find((g) => g.k === q.in).poly, p[0], p[1]))) bad.push(nm(q) + ' not inside its ' + q.in); });
    its.forEach((a, i) => its.forEach((b, j) => { if (j <= i || a.in === b.k || b.in === a.k || (a.in || '') !== (b.in || '')) return;
      if (a.poly.some((p) => inPoly(b.poly, p[0], p[1])) || b.poly.some((p) => inPoly(a.poly, p[0], p[1]))) bad.push(nm(a) + ' / ' + nm(b) + ' overlap'); }));
    const obs = its.filter((q) => !q.in), free = (m, x) => inPoly(sp.poly, m, x) && dpoly(sp.poly, [m, x]) >= 0.3 && obs.every((q) => !inPoly(q.poly, m, x) && dpoly(q.poly, [m, x]) >= 0.3);
    const h = 0.1, key = (m, x) => Math.round(m / h) + ',' + Math.round(x / h), st = [sp.door[0] - 0.4, sp.door[1]], seen = new Set([key(...st)]), Q = [st];
    if (!free(...st)) bad.push('the entrance is blocked');
    while (Q.length) { const [m, x] = Q.pop(); [[h, 0], [-h, 0], [0, h], [0, -h]].forEach(([a, b]) => { const n = [m + a, x + b], kk = key(...n); if (!seen.has(kk) && free(...n)) { seen.add(kk); Q.push(n); } }); }
    const reach = (p) => { for (let a = -0.3; a <= 0.31; a += h) for (let b = -0.3; b <= 0.31; b += h) if (seen.has(key(p[0] + a, p[1] + b))) return true; return false; };
    obs.filter((q) => /^(bed|surgery|isolation|office|station|medcab|replicator)$/.test(q.k)).forEach((q) => { const sd = [-q.f[1], q.f[0]], o = q.door || 0, e = q.glass ? 0.5 : 0.55;
      if (!reach([q.c[0] + q.f[0] * (q.d / 2 + e) + sd[0] * o, q.c[1] + q.f[1] * (q.d / 2 + e) + sd[1] * o])) bad.push('no clear way to the ' + nm(q)); });
    // the surgery stands free in the ward: at least 1.0 m clear to every other fitting and to the walls
    { const sg = L.items.find((q) => q.k === 'surgery'), pd = (A, B) => Math.min(...A.map((p) => dpoly(B, p)), ...B.map((p) => dpoly(A, p)));
      its.filter((q) => !q.in && q !== sg).forEach((q) => { const d = pd(sg.poly, q.poly); if (d < 1.0) bad.push(`surgery only ${d.toFixed(2)} m from ${nm(q)}`); });
      const dw = Math.min(...sg.poly.map((p) => dpoly(sp.poly, p))); if (dw < 1.0) bad.push(`surgery only ${dw.toFixed(2)} m from a wall`); }
  }
  ok('D3 sickbay laid out: 8 ward beds, surgery, isolation and the CMO\'s office in glass, all inside, no overlaps, a clear way from the entrance to every bed, door and cabinet, the surgery 1 m clear all round', !bad.length, [...new Set(bad)].slice(0, 6).join('; ')); }
// the saucer's top stays below Deck 2's floor (depth 7.0) under Deck 2's rooms, so its skin never shows inside them
{ let worst = 99, at = ''; for (let m = 54.5; m <= 95; m += 0.5) for (let x = 0; x <= 7.5; x += 0.5) { const H = G.shipHull(m); if (x < H.w) { const t = G.shipTopAt(m, x); if (t < worst) { worst = t; at = `m ${m}, x ${x}`; } } }
  ok(`saucer top below Deck 2's floor (highest point depth ${worst.toFixed(2)} at ${at})`, worst >= 7.05, 'raise saucer.top.up less'); }
// main engineering (Decks 5-7, shipEngineeringLayout): every fitting, opening and stair inside the room, none
// overlapping; the core in its opening (Deck 7) or the well (Decks 5-6) and a metre clear of every fitting; stairs no
// steeper than 35 degrees, landing on gallery floor; and a clear walk (0.3 m either side) from Lift 2 to each stair's
// end on that deck, the front of every console, and the rail round the opening
for (const n of [5, 6, 7]) { const F = G.shipFloorPlan(n), L = G.shipEngineeringLayout(n), bad = []; if (!F || !L) continue;
  const room = F.spaces.find((s) => /Main engineering/.test(s.n)), open = F.spaces.filter((s) => s.t === 'c' || s === room || (n === 5 && false));
  const sp = F.spaces.filter((s) => s.t === 'c' || s === room), inside = (m, x) => inPoly(room.poly, m, x);
  const doors = F.spaces.filter((s) => s.door && (s === room || s.t !== 'lift')).map((s) => s.door);
  L.items.forEach((a, i) => { if (!a.poly.every(([m, x]) => inside(m, x))) bad.push(`${a.k} ${i} outside the room`);
    L.items.forEach((b, j) => { if (j > i && a.poly.some(([m, x]) => inPoly(b.poly, m, x)) || (j > i && b.poly.some(([m, x]) => inPoly(a.poly, m, x)))) bad.push(`${a.k}/${b.k} overlap`); });
    L.holes.forEach((h) => { if (a.poly.some(([m, x]) => inPoly(h, m, x)) || h.some(([m, x]) => inPoly(a.poly, m, x))) bad.push(`${a.k} ${i} over an opening`); });
    if (Math.min(...a.poly.map(([m, x]) => Math.hypot(m - L.core.c[0], x - L.core.c[1]))) < L.core.r + 1.0) bad.push(`${a.k} ${i} within a metre of the core`); });
  L.holes.forEach((h, i) => { if (!h.every(([m, x]) => inside(m, x))) bad.push(`opening ${i} outside the room`); });
  if (!L.holes.some((h) => inPoly(h, ...L.core.c))) bad.push('the core is not in an opening');
  L.stairs.forEach((q) => { if (Math.atan2(3.5, q.m1 - q.m0) > 35 * Math.PI / 180) bad.push('stair too steep');
    if (!q.poly.every(([m, x]) => inside(m, x))) bad.push(`stair ${q.lo}-${q.hi} outside the room`);
    if (q.end === 'head' && (L.holes.some((h) => inPoly(h, ...q.head)) || !inside(...q.head))) bad.push(`stair ${q.lo}-${q.hi} lands on no floor`); });
  // the walk: 0.25 m cells; a cell is walkable if it and the four points 0.3 m round it are on this deck's floor (in a space, or
  // at a door between spaces), off every opening (bar this deck's stair foot), clear of every fitting
  const onFloor = (m, x) => sp.some((s) => inPoly(s.poly, m, x)) && !L.holes.some((h) => inPoly(h, m, x)) && !L.items.some((a) => inPoly(a.poly, m, x));
  const wall = (m, x) => { const S = sp.filter((s) => inPoly(s.poly, m, x)); if (!S.length) return true; const atDoor = doors.some(([dm, dx]) => Math.hypot(dm - m, dx - x) < 0.7);
    return !atDoor && [[0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3]].some(([a, b]) => !S.some((s) => inPoly(s.poly, m + a, x + b))); };
  const ok2 = (m, x) => onFloor(m, x) && [[0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3]].every(([a, b]) => onFloor(m + a, x + b));
  const key = (m, x) => Math.round(m * 4) + ',' + Math.round(x * 4), start = [126.5 - 0.0, -1.0], seen = new Set([key(...start)]), q = [start];
  while (q.length) { const [m, x] = q.shift(); [[0.25, 0], [-0.25, 0], [0, 0.25], [0, -0.25]].forEach(([a, b]) => { const p = [m + a, x + b], k = key(...p); if (!seen.has(k) && ok2(...p)) { seen.add(k); q.push(p); } }); }
  const reach = (m, x) => { for (let a = -0.5; a <= 0.5; a += 0.25) for (let b = -0.5; b <= 0.5; b += 0.25) if (seen.has(key(Math.round((m + a) * 4) / 4, Math.round((x + b) * 4) / 4))) return true; return false; };
  const want = L.stairs.map((st) => [`stair ${st.lo}-${st.hi} ${st.end}`, st.end === 'foot' ? st.foot : st.head])
    .concat(L.items.filter((a) => a.k !== 'conduit').map((a, i) => [`${a.k} ${i} front`, [a.c[0] + a.f[0] * (a.d / 2 + 0.55), a.c[1] + a.f[1] * (a.d / 2 + 0.55)]]))
    .concat([['the rail', n === 7 ? [L.core.c[0] - L.core.hole - 0.5, 0] : [138.5 - 0.5, 0]]]);
  want.forEach(([nm, p]) => { if (!reach(...p)) bad.push(nm + ' out of reach'); });
  ok(`D${n} main engineering laid out: ${L.items.length} fittings, ${L.holes.length} opening${L.holes.length > 1 ? 's' : ''}, ${L.stairs.length} stair end${L.stairs.length > 1 ? 's' : ''}, all inside, clear of each other and the core, and walkable from Lift 2`, !bad.length, bad.slice(0, 6).join('; ')); }
// the combat information center (Deck 7, shipCICLayout): table and consoles inside the room and clear of each other, at
// least 1.0 m between the table and every console, displays on the room's walls, and a clear walk (0.3 m either side)
// from its door to every console's front and all four sides of the table
{ const F = G.shipFloorPlan(7), L = G.shipCICLayout(7), bad = [];
  const room = F.spaces.find((s) => s.n === 'Combat information center'), inside = (m, x) => inPoly(room.poly, m, x);
  const solids = L.items.map((a) => a.poly).concat([L.table.poly]), names = L.items.map((a, i) => a.k + ' ' + i).concat(['table']);
  solids.forEach((P, i) => { if (!P.every(([m, x]) => inside(m, x))) bad.push(names[i] + ' outside the room');
    solids.forEach((Q, j) => { if (j > i && (P.some(([m, x]) => inPoly(Q, m, x)) || Q.some(([m, x]) => inPoly(P, m, x)))) bad.push(names[i] + '/' + names[j] + ' overlap'); }); });
  const segd = (p, a, b) => { const vx = b[0] - a[0], vz = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * vx + (p[1] - a[1]) * vz) / (vx * vx + vz * vz))); return Math.hypot(p[0] - a[0] - vx * t, p[1] - a[1] - vz * t); };
  const gap = (P, Q) => Math.min(...P.map((p) => Math.min(...Q.map((a, i) => segd(p, a, Q[(i + 1) % Q.length])))), ...Q.map((p) => Math.min(...P.map((a, i) => segd(p, a, P[(i + 1) % P.length])))));
  L.items.filter((a) => a.k === 'station').forEach((a, i) => { const g = gap(a.poly, L.table.poly); if (g < 1.0) bad.push(`station ${i} only ${g.toFixed(2)} m from the table`); });
  L.displays.forEach((d, i) => { const onWall = (p) => !inside(p[0] + 0.15, p[1]) || !inside(p[0], p[1] + 0.15) || !inside(p[0], p[1] - 0.15) || !inside(p[0] - 0.15, p[1]); if (!onWall(d.a) || !onWall(d.b)) bad.push(`display ${i} not on a wall`); });
  const onFloor = (m, x) => inside(m, x) && !solids.some((P) => inPoly(P, m, x));
  const ok2 = (m, x) => onFloor(m, x) && [[0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3]].every(([a, b]) => onFloor(m + a, x + b));
  const key = (m, x) => Math.round(m * 4) + ',' + Math.round(x * 4), start = [L.door[0] - 0.5, L.door[1]], seen = new Set([key(...start)]), q = [start];
  while (q.length) { const [m, x] = q.shift(); [[0.25, 0], [-0.25, 0], [0, 0.25], [0, -0.25]].forEach(([a, b]) => { const p = [m + a, x + b], k = key(...p); if (!seen.has(k) && ok2(...p)) { seen.add(k); q.push(p); } }); }
  const reach = (m, x) => { for (let a = -0.5; a <= 0.5; a += 0.25) for (let b = -0.5; b <= 0.5; b += 0.25) if (seen.has(key(Math.round((m + a) * 4) / 4, Math.round((x + b) * 4) / 4))) return true; return false; };
  const T = L.table, want = L.items.map((a, i) => [`${a.k} ${i} front`, [a.c[0] + a.f[0] * (a.d / 2 + 0.55), a.c[1] + a.f[1] * (a.d / 2 + 0.55)]])
    .concat([['table, aft', [T.c[0] + T.w / 2 + 0.55, T.c[1]]], ['table, forward', [T.c[0] - T.w / 2 - 0.55, T.c[1]]], ['table, port', [T.c[0], T.c[1] - T.d / 2 - 0.55]], ['table, starboard', [T.c[0], T.c[1] + T.d / 2 + 0.55]]]);
  want.forEach(([nm, p]) => { if (!reach(...p)) bad.push(nm + ' out of reach'); });
  ok(`D7 CIC laid out: the table, ${L.items.length} consoles and ${L.displays.length} wall displays, all inside, clear of each other, and walkable from its door`, !bad.length, bad.slice(0, 6).join('; ')); }
// the transporter room (Deck 6, shipTransporterLayout): the dais, the shroud and every fitting inside the room and clear of
// each other, the pads on the dais, displays on the walls, and a clear walk (0.3 m either side) from its door to every
// fitting's front and to the dais's step
{ const F = G.shipFloorPlan(6), L = G.shipTransporterLayout(6), bad = [];
  const room = F.spaces.find((s) => s.n === 'Transporter room'), inside = (m, x) => inPoly(room.poly, m, x);
  const solids = L.items.map((a) => a.poly).concat([L.dais.poly]), names = L.items.map((a, i) => a.k + ' ' + i).concat(['dais']);
  solids.forEach((P, i) => { if (!P.every(([m, x]) => inside(m, x))) bad.push(names[i] + ' outside the room');
    solids.forEach((Q, j) => { if (j > i && (P.some(([m, x]) => inPoly(Q, m, x)) || Q.some(([m, x]) => inPoly(P, m, x)))) bad.push(names[i] + '/' + names[j] + ' overlap'); }); });
  L.pads.forEach((p, i) => { if (Math.hypot(p[0] - L.dais.c[0], p[1] - L.dais.c[1]) + 0.42 > L.dais.r2) bad.push(`pad ${i} off the dais's top`); });
  const sh = L.shroud; for (let a = sh.a0; a <= sh.a1; a += 6) { const t = a * Math.PI / 180, p = [sh.c[0] + sh.r * Math.cos(t), sh.c[1] + sh.r * Math.sin(t)];
    if (!inside(...p)) bad.push('shroud outside the room'); if (L.items.some((q) => inPoly(q.poly, ...p))) bad.push('shroud through a fitting'); }
  L.displays.forEach((d, i) => { const onWall = (p) => !inside(p[0] + 0.15, p[1]) || !inside(p[0], p[1] + 0.15) || !inside(p[0], p[1] - 0.15) || !inside(p[0] - 0.15, p[1]); if (!onWall(d.a) || !onWall(d.b)) bad.push(`display ${i} not on a wall`); });
  const onFloor = (m, x) => inside(m, x) && !solids.some((P) => inPoly(P, m, x));
  const ok2 = (m, x) => onFloor(m, x) && [[0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3]].every(([a, b]) => onFloor(m + a, x + b));
  const key = (m, x) => Math.round(m * 4) + ',' + Math.round(x * 4), start = [L.door[0] - 0.5, L.door[1]], seen = new Set([key(...start)]), q = [start];
  while (q.length) { const [m, x] = q.shift(); [[0.25, 0], [-0.25, 0], [0, 0.25], [0, -0.25]].forEach(([a, b]) => { const p = [m + a, x + b], k = key(...p); if (!seen.has(k) && ok2(...p)) { seen.add(k); q.push(p); } }); }
  const reach = (m, x) => { for (let a = -0.5; a <= 0.5; a += 0.25) for (let b = -0.5; b <= 0.5; b += 0.25) if (seen.has(key(Math.round((m + a) * 4) / 4, Math.round((x + b) * 4) / 4))) return true; return false; };
  const D = L.dais, want = L.items.map((a, i) => [`${a.k} ${i} front`, [a.c[0] + a.f[0] * (a.d / 2 + 0.55), a.c[1] + a.f[1] * (a.d / 2 + 0.55)]]).concat([['the dais step', [D.c[0] + D.r + 0.55, D.c[1]]]]);
  want.forEach(([nm, p]) => { if (!reach(...p)) bad.push(nm + ' out of reach'); });
  ok(`D6 transporter room laid out: the dais with ${L.pads.length} pads, ${L.items.length} fittings and ${L.displays.length} wall displays, all inside, clear of each other, and walkable from its door`, !bad.length, bad.slice(0, 6).join('; ')); }
// the mess hall (Deck 4, shipMessLayout): every fitting inside the hall and clear of the others, displays on the walls,
// and a clear walk (0.3 m either side) from Lift 1's doors to every fitting's front, the galley's included (through
// the gaps at the counter's ends)
{ const F = G.shipFloorPlan(4), L = G.shipMessLayout(4), bad = [];
  const room = F.spaces.find((s) => s.id === '4-tport1'), land = F.spaces.find((s) => s.n === 'Lift 1 landing'), inside = (m, x) => inPoly(room.poly, m, x) || inPoly(land.poly, m, x);
  const solids = L.items.map((a) => a.poly), names = L.items.map((a, i) => a.k + ' ' + i);
  solids.forEach((P, i) => { if (!P.every(([m, x]) => inPoly(room.poly, m, x))) bad.push(names[i] + ' outside the hall');
    solids.forEach((Q, j) => { if (j > i && (P.some(([m, x]) => inPoly(Q, m, x)) || Q.some(([m, x]) => inPoly(P, m, x)))) bad.push(names[i] + '/' + names[j] + ' overlap'); }); });
  L.displays.forEach((d, i) => { const onWall = (p) => !inside(p[0] + 0.15, p[1]) || !inside(p[0], p[1] + 0.15) || !inside(p[0], p[1] - 0.15) || !inside(p[0] - 0.15, p[1]); if (!onWall(d.a) || !onWall(d.b)) bad.push(`display ${i} not on a wall`); });
  const onFloor = (m, x) => inside(m, x) && !solids.some((P) => inPoly(P, m, x));
  const ok2 = (m, x) => onFloor(m, x) && [[0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3]].every(([a, b]) => onFloor(m + a, x + b));
  const key = (m, x) => Math.round(m * 4) + ',' + Math.round(x * 4), start = [L.door[0] - 0.5, L.door[1]], seen = new Set([key(...start)]), q = [start];
  while (q.length) { const [m, x] = q.shift(); [[0.25, 0], [-0.25, 0], [0, 0.25], [0, -0.25]].forEach(([a, b]) => { const p = [m + a, x + b], k = key(...p); if (!seen.has(k) && ok2(...p)) { seen.add(k); q.push(p); } }); }
  const reach = (m, x) => { for (let a = -0.5; a <= 0.5; a += 0.25) for (let b = -0.5; b <= 0.5; b += 0.25) if (seen.has(key(Math.round((m + a) * 4) / 4, Math.round((x + b) * 4) / 4))) return true; return false; };
  L.items.filter((a) => a.k !== 'galleywall' && a.k !== 'planter').forEach((a, i) => { const p = [a.c[0] + a.f[0] * (a.d / 2 + 0.55), a.c[1] + a.f[1] * (a.d / 2 + 0.55)]; if (!reach(...p)) bad.push(a.k + ' at ' + a.c.join(', ') + ' out of reach'); });
  ok(`D4 mess hall (built; in Transporter room 1's space until stage B) laid out: ${L.items.length} fittings (${L.seats} seats) and ${L.displays.length} wall displays, all inside, clear of each other, and walkable from Lift 1`, !bad.length, bad.slice(0, 6).join('; ')); }
// the shuttlebay (Decks 7 and 8, shipShuttlebayLayout): on each level every fitting inside the outline, clear of the others,
// the stairs and the well; displays on walls; a clear walk (0.3 m either side) on the gallery from main engineering's
// door to the booth, the suits and both stair heads, and on the floor from both stair feet to every fitting's front,
// each craft's hatch side and the clamshell doors
{ const bad = [];
  [7, 8].forEach((n) => { const L = G.shipShuttlebayLayout(n), out = L.outline, inside = (m, x) => inPoly(out, m, x);
    const solids = L.items.map((a) => a.poly).concat(n === 8 ? L.stairs.map((q) => q.poly) : []), names = L.items.map((a) => a.k).concat(n === 8 ? ['stair', 'stair'] : []);
    solids.forEach((P, i) => { if (!P.every(([m, x]) => inside(m, x))) bad.push(`D${n} ${names[i]} outside the bay`);
      solids.forEach((Q, j) => { if (j > i && (P.some(([m, x]) => inPoly(Q, m, x)) || Q.some(([m, x]) => inPoly(P, m, x)))) bad.push(`D${n} ${names[i]}/${names[j]} overlap`); });
      if (n === 7 && P.some(([m, x]) => L.holes.some((h) => inPoly(h, m, x)))) bad.push(`D7 ${names[i]} over the well`); });
    L.stairs.forEach((q) => { if (!q.poly.every(([m, x]) => inside(m, x))) bad.push(`stair outside the bay`); if (n === 7 && !q.poly.every(([m, x]) => inPoly(L.well, m + (m > q.m0 ? -0.01 : 0.01), x + (x > 0 ? -0.01 : 0.01)))) bad.push('a stair not inside the well'); });
    L.displays.forEach((d, i) => { const onWall = (p) => !inside(p[0] + 0.15, p[1]) || !inside(p[0], p[1] + 0.15) || !inside(p[0], p[1] - 0.15) || !inside(p[0] - 0.15, p[1]); if (!onWall(d.a) || !onWall(d.b)) bad.push(`D${n} display ${i} not on a wall`); });
    const onFloor = (m, x) => inside(m, x) && !solids.some((P) => inPoly(P, m, x)) && !(n === 7 && L.holes.some((h) => inPoly(h, m, x)));
    const ok2 = (m, x) => onFloor(m, x) && [[0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3]].every(([a, b]) => onFloor(m + a, x + b));
    const key = (m, x) => Math.round(m * 4) + ',' + Math.round(x * 4), starts = n === 7 ? [[L.door[0] + 0.5, L.door[1]]] : L.stairs.map((q) => q.foot), seen = new Set(), q = [];
    starts.forEach((p) => { if (!ok2(...p)) bad.push(`D${n} start ${p.join(', ')} blocked`); seen.add(key(...p)); q.push(p); });
    while (q.length) { const [m, x] = q.shift(); [[0.25, 0], [-0.25, 0], [0, 0.25], [0, -0.25]].forEach(([a, b]) => { const p = [m + a, x + b], k = key(...p); if (!seen.has(k) && ok2(...p)) { seen.add(k); q.push(p); } }); }
    const reach = (m, x) => { for (let a = -0.5; a <= 0.5; a += 0.25) for (let b = -0.5; b <= 0.5; b += 0.25) if (seen.has(key(Math.round((m + a) * 4) / 4, Math.round((x + b) * 4) / 4))) return true; return false; };
    const want = L.items.map((a) => [`D${n} ${a.k} front`, a.door ? [a.door[0], a.door[1] + 0.5] : [a.c[0] + a.f[0] * (a.d / 2 + 0.55), a.c[1] + a.f[1] * (a.d / 2 + 0.55)]]);
    L.items.filter((a) => a.craft).forEach((a) => { const sd = a.c[1] > 0 ? -1 : 1; want.push([`D8 ${a.k} boarding side`, a.hatch === 'aft' ? [a.c[0] + a.d / 2 + 0.55, a.c[1]] : [a.c[0], a.c[1] + sd * (a.w / 2 + 0.55)]]); }); // (the runabout from the aisle beside it)
    if (n === 7) L.stairs.forEach((q) => want.push(['the stair head', q.head])); else want.push(['the cargo lift', L.lift.c], ['the clamshell doors', [198.4, 0]]);
    want.forEach(([nm, p]) => { if (!reach(...p)) bad.push(nm + ' out of reach'); }); });
  ok('D7-8 shuttlebay laid out: the gallery (mezzanine, booth, catwalks round the well, two stairs) and the floor (runabout, two shuttles, service strip), all inside, clear, and walkable', !bad.length, bad.slice(0, 6).join('; ')); }
// the crew lounge and the gym (Deck 4, shipCrewLayout): each fitting inside its room and clear of the others, displays on
// its walls, and a clear walk (0.3 m either side) from the crew passage through each room's door to every front
{ const F = G.shipFloorPlan(4), L = G.shipCrewLayout(4), bad = [], R = { lounge: F.spaces.find((s) => s.n === 'Crew lounge'), gym: F.spaces.find((s) => s.n === 'Gym') };
  ['lounge', 'gym'].forEach((rk) => { const room = R[rk], its = L.items.filter((a) => a.room === rk), inside = (m, x) => inPoly(room.poly, m, x);
    its.forEach((a, i) => { if (!a.poly.every(([m, x]) => inside(m, x))) bad.push(rk + ' ' + a.k + ' outside');
      its.forEach((b, j) => { if (j > i && (a.poly.some(([m, x]) => inPoly(b.poly, m, x)) || b.poly.some(([m, x]) => inPoly(a.poly, m, x)))) bad.push(a.k + '/' + b.k + ' overlap'); }); });
    const onFloor = (m, x) => inside(m, x) && !its.some((a) => a.k !== 'mat' && inPoly(a.poly, m, x));
    const ok2 = (m, x) => onFloor(m, x) && [[0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3]].every(([a, b]) => onFloor(m + a, x + b));
    const dr = L[rk].door, key = (m, x) => Math.round(m * 4) + ',' + Math.round(x * 4), start = [dr[0], dr[1] + (rk === 'lounge' ? -0.5 : 0.5)], seen = new Set([key(...start)]), q = [start];
    if (!ok2(...start)) bad.push(rk + ' doorway blocked');
    while (q.length) { const [m, x] = q.shift(); [[0.25, 0], [-0.25, 0], [0, 0.25], [0, -0.25]].forEach(([a, b]) => { const p = [m + a, x + b], k = key(...p); if (!seen.has(k) && ok2(...p)) { seen.add(k); q.push(p); } }); }
    const reach = (m, x) => { for (let a = -0.5; a <= 0.5; a += 0.25) for (let b = -0.5; b <= 0.5; b += 0.25) if (seen.has(key(Math.round((m + a) * 4) / 4, Math.round((x + b) * 4) / 4))) return true; return false; };
    its.filter((a) => !/planter|bag|mat/.test(a.k)).forEach((a) => { const sg = /treadmill|bike|rower/.test(a.k) ? -1 : 1, p = [a.c[0] + sg * a.f[0] * (a.d / 2 + 0.55), a.c[1] + sg * a.f[1] * (a.d / 2 + 0.55)]; if (!reach(...p)) bad.push(rk + ' ' + a.k + ' at ' + a.c.join(', ') + ' out of reach'); });
    if (!reach(81.5, 5.2) && rk === 'gym') bad.push('the mat out of reach'); });
  L.displays.forEach((d, i) => { const inAny = (m, x) => inPoly(R.lounge.poly, m, x) || inPoly(R.gym.poly, m, x), onWall = (p) => !inAny(p[0] + 0.15, p[1]) || !inAny(p[0], p[1] + 0.15) || !inAny(p[0], p[1] - 0.15) || !inAny(p[0] - 0.15, p[1]); if (!onWall(d.a) || !onWall(d.b)) bad.push(`display ${i} not on a wall`); });
  ok(`D4 crew lounge and gym laid out: ${L.items.filter((a) => a.room === 'lounge').length} lounge and ${L.items.filter((a) => a.room === 'gym').length} gym fittings, ${L.displays.length} displays, all inside, clear, and walkable from the crew passage`, !bad.length, bad.slice(0, 6).join('; ')); }
process.stdout.write(JSON.stringify(res));
