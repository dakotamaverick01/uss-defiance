// USS Santa Fe · deckshell.js
// The generic deck builder (ship-build-plan stage B, Nov 29): any planned deck (SHIPGEO.plans[n], worked out by
// shipFloorPlan) built as its framework from the plan alone:
//   - corridor floors and ceilings, one merged mesh each for the whole deck;
//   - corridor walls wherever a corridor's edge doesn't open onto another corridor (kit.js parts: kitQuad, kitGeo,
//     kitSeg), with a lit kick strip along their foot;
//   - a glowing light panel every 3.6 m down every corridor (one instanced set);
//   - every room sealed (level 0): its corridor wall with a door that doesn't open, all of a deck's doors one instanced
//     set, all their signs one image (the door-label atlas, kitAtlas);
//   - the landing doors of the lifts that open onto the deck (opts.lifts; lift.js slides them), the others sealed;
//   - collision (looked up through a coarse grid, so a big deck costs no more per step than a small one) and the
//     location readout (the corridor's name, and the nearest door's room);
//   - light: one simple, even recipe for the whole deck (deckShellLight), nothing worked out per point.
// Hand-built rooms plug in by keeping their zone (opts.hand: plan boxes [m0, m1, x0, x1]) for their own builder.
// Plan [m, x] is the deck's own [x, z = m - 64], as on every deck.
// Files share one global scope and load in order (see index.html).
'use strict';

const SHELL = {}; // per deck: { F, doors, pieces (for the readout), grid }
const shellW = (p) => [p[1], p[0] - 64];
// the corridors' own floor and ceiling: the bridge's dark carpet, and its ceiling tile taken down to a warm mid grey
const SHELL_FLOOR = uvSet(new THREE.MeshStandardMaterial({ envMapIntensity: 0.08 }), 'carpet', 0.9); SHELL_FLOOR.color.setRGB(0.50, 0.54, 0.65); // (softer low-glare carpet finish, edge pools read cleanly)
const SHELL_CEIL = MAT.ceiling.clone(); SHELL_CEIL.color.multiplyScalar(0.5);
// ---------- the door (light pass part 2, Nov 30) ----------
// One door for every room on the planned decks, in two finishes: the saucer's (warm greys, a peach line) and the
// engineering hull's (gunmetal, an amber line, a hazard edge to its threshold; plan m >= 100, as the corridors).
//   - a frame: dark jambs and head with a lighter strip down each jamb and a bead round the opening, a black plate on
//     the head for the room's name, a ribbed threshold, a lit line under the head that washes the leaves;
//   - a two-tone leaf: a pale upper panel and a darker lower one (each raised a little), a dark band between them
//     with the finish's line of colour, dark stiles down both edges, a kick plate; lighter at the top, under the light;
//   - a status light on the right-hand jamb: green where the door opens for you, red where the room is sealed;
//   - the name plate: the room's number in a tab, its name beside it (drawn in deckShellBuild's door-label atlas).
// Every part's colour is a vertex colour, so a deck's frames are one instanced mesh a finish (with their lit lines a
// second), its sealed leaves one more and the status lights one each: as many draws as the plain door took.
// (Colours are raw values: core.js turns colour management off.)
const SHELL_DOORM = triSurface(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.52, metalness: 0.35, envMapIntensity: 0.45 }), { set: 'paint', metres: 0.7, ns: 1.0, rv: 0.7 });
const SHELL_OPENL = new THREE.MeshBasicMaterial({ color: 0x6fe3a2, toneMapped: false }); // an opening door's status light
const SHELL_DOOR_PAL = {
  c: { A: [[0.31, 0.295, 0.265], [0.25, 0.237, 0.213]], B: [[0.16, 0.152, 0.139], [0.12, 0.113, 0.103]], band: [0.06, 0.058, 0.055], line: [0.62, 0.36, 0.19], stile: [0.075, 0.072, 0.068], kick: [0.07, 0.07, 0.07],
    F1: [0.075, 0.07, 0.064], F2: [0.26, 0.245, 0.22], thr: [0.12, 0.115, 0.11], trim: [0.16, 0.15, 0.135], ink: '#E8A06A' },
  e: { A: [[0.13, 0.135, 0.145], [0.105, 0.11, 0.118]], B: [[0.065, 0.068, 0.074], [0.05, 0.052, 0.057]], band: [0.028, 0.029, 0.032], line: [0.72, 0.42, 0.08], stile: [0.035, 0.036, 0.04], kick: [0.03, 0.03, 0.032],
    F1: [0.045, 0.047, 0.052], F2: [0.5, 0.29, 0.055], thr: [0.07, 0.07, 0.075], trim: [0.1, 0.104, 0.112], ink: '#F29A3C', eng: true },
};
// boxes [w, h, d, x, y, z, colour, colour at its foot (if it shades down)] merged into one geometry with vertex colours
function shellBoxes(list, dx, dy, dz) {
  const pos = [], nor = [], uv = [], col = [];
  list.forEach(([w, h, d, x, y, z, c, c2]) => { const g = BOX(w, h, d).toNonIndexed(), P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv;
    for (let i = 0; i < P.count; i++) { const py = P.getY(i), k = c2 && py < 0 ? c2 : c; pos.push(P.getX(i) + x + (dx || 0), py + y + (dy || 0), P.getZ(i) + z + (dz || 0)); nor.push(N.getX(i), N.getY(i), N.getZ(i)); uv.push(U.getX(i), U.getY(i)); col.push(k[0], k[1], k[2]); }
    g.dispose(); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeBoundingSphere(); return g;
}
// one leaf's boxes, w wide and 2.3 m high, about its own middle (x0: its middle's place across the doorway)
function shellLeafBoxes(P, w, x0) {
  const up = (c, f) => c.map((v) => v * f);
  return [[w, 1.25, 0.06, x0, 0.525, 0, P.A[0], P.A[1]], [w, 0.93, 0.06, x0, -0.565, 0, P.B[0], P.B[1]], [w, 0.12, 0.064, x0, -1.09, 0, P.kick],
    [w - 0.16, 0.95, 0.066, x0, 0.53, 0, up(P.A[0], 1.1), up(P.A[1], 1.1)], [w - 0.16, 0.62, 0.066, x0, -0.59, 0, up(P.B[0], 0.82), up(P.B[1], 0.82)],
    [w, 0.11, 0.068, x0, -0.1, 0, P.band], [w - 0.1, 0.014, 0.071, x0, -0.1, 0, P.line],
    [0.032, 2.304, 0.066, x0 - w / 2 + 0.015, 0, 0, P.stile], [0.032, 2.304, 0.066, x0 + w / 2 - 0.015, 0, 0, P.stile]];
}
const SHELL_DOORG = {};
// a single leaf about its own middle (the sliding doors: roomkit.js; any hand-built door can use it with SHELL_DOORM)
function shellLeafGeo(look, w) { const k = 'leaf' + look + w.toFixed(2); return SHELL_DOORG[k] || (SHELL_DOORG[k] = shellBoxes(shellLeafBoxes(SHELL_DOOR_PAL[look], w, 0))); }
// a sealed door's two leaves, shut, in the frame's own place (floor at 0, 3 cm behind the frame's middle)
function shellLeavesGeo(look) { const k = 'pair' + look, P = SHELL_DOOR_PAL[look]; return SHELL_DOORG[k] || (SHELL_DOORG[k] = shellBoxes(shellLeafBoxes(P, 0.58, -0.295).concat(shellLeafBoxes(P, 0.58, 0.295)), 0, 1.15, -0.03)); }
// the frame, standing on the floor with +z into the corridor (HC: the corridor's height, for the panel over its head)
function shellFrameGeo(look, HC) {
  const k = 'frame' + look + HC.toFixed(2); if (SHELL_DOORG[k]) return SHELL_DOORG[k];
  const P = SHELL_DOOR_PAL[look], up = (c, f) => c.map((v) => v * f), top = HC - 2.46, black = [0.015, 0.015, 0.017], L = [];
  [-1, 1].forEach((s) => { L.push([0.12, 2.46, 0.18, s * 0.64, 1.23, 0, P.F1, up(P.F1, 0.75)], [0.03, 2.3, 0.014, s * 0.685, 1.15, 0.092, P.trim], [0.016, 2.3, 0.016, s * 0.587, 1.15, 0.084, P.F2]);
    if (P.eng) [0.5, 1.1, 1.7, 2.24].forEach((y) => L.push([0.03, 0.03, 0.008, s * 0.635, y, 0.094, [0.16, 0.165, 0.175]])); });
  L.push([1.4, 0.16, 0.18, 0, 2.38, 0, P.F1], [1.26, 0.17, 0.012, 0, 2.38, 0.096, black], [1.4, top + 0.01, 0.05, 0, 2.46 + top / 2, -0.01, up(P.F1, 0.7)],
    [0.05, 0.15, 0.012, 0.64, 1.38, 0.096, black], [1.16, 0.014, 0.2, 0, 0.007, 0, P.thr]);
  [-0.055, 0, 0.055].forEach((z) => L.push([1.1, 0.004, 0.014, 0, 0.0155, z, up(P.thr, 1.7)]));
  if (P.eng) for (let i = 0; i < 8; i++) L.push([0.145, 0.012, 0.05, -0.5075 + i * 0.145, 0.006, 0.126, i % 2 ? [0.03, 0.03, 0.032] : [0.62, 0.47, 0.06]]);
  return (SHELL_DOORG[k] = shellBoxes(L));
}
// the small lit parts: the status light's lens on the right-hand jamb, the line under the head
function shellDoorLens() { return SHELL_DOORG.lens || (SHELL_DOORG.lens = BOX(0.022, 0.1, 0.008).translate(0.64, 1.38, 0.105)); }
function shellDoorStrip() { return SHELL_DOORG.strip || (SHELL_DOORG.strip = BOX(1.0, 0.012, 0.03).translate(0, 2.294, 0.06)); }
const shellDoorEng = (d) => typeof CK_ENG_M !== 'undefined' && d.p[0] >= CK_ENG_M; // which finish: the engineering hull's from plan m 100 aft
const SHELL_PIPE = new THREE.MeshStandardMaterial({ color: 0x8a5a3a, metalness: 0.85, roughness: 0.35, envMapIntensity: 0.9 });
const SHELL_SEAL = new THREE.MeshBasicMaterial({ color: 0xff4a2a, toneMapped: false }); // a sealed door's status light

function deckShellBuild(n, K, opts) {
  opts = opts || {};
  const F = shipFloorPlan(n), pcs = F.corr.pieces, [cm, cx] = F.P.c, HC = STD.corridor.h, R = K.root, HW = 0.7; // HW: half a door's opening with its frame
  const S = SHELL[n] = { F, doors: [], K }, before = new Set(R.children), T0 = performance.now(), TT = {};
  const hand = opts.hand || [], inHand = (m, x) => hand.some(([a, b, c, d]) => m > a && m < b && x > c && x < d);
  // (both allocate nothing: they run hundreds of thousands of times a deck, and the garbage a closure per call made cost
  // the sector raster three times its time, Nov 29)
  const inPl = (Q, m, x) => { let c = false; for (let i = 0, j = Q.length - 1; i < Q.length; j = i++) { const A = Q[i], B = Q[j], am = A[0], ax = A[1], bm = B[0], bx = B[1]; if ((ax > x) !== (bx > x) && m < (bm - am) * (x - ax) / (bx - ax) + am) c = !c; } return c; };
  const inQ = (q, m, x) => { const bb = q.bb; if (m < bb[0] - 0.01 || m > bb[1] + 0.01 || x < bb[2] - 0.01 || x > bb[3] + 0.01) return false;
    if (q.ring) { const r = Math.hypot(m - cm, x - cx); return r >= q.ring[0] && r <= q.ring[1]; } return inPl(q.poly, m, x); };
  const corrAt = (m, x) => pcs.some((q) => inQ(q, m, x));
  S.inQ = inQ; S.inHand = inHand; S.hand = hand;

  // ---------- doors: every room's, on the corridor side of the room's wall nearest its door point ----------
  F.spaces.forEach((s) => {
    if (!s.door || s.t === 'c' || s.t === 'v' || s.via || s.poly.length < 3) return; // (via: it opens off another room, sealed behind it)
    const [dm, dx] = s.door; if (inHand(dm, dx)) return;
    let best = null; s.poly.forEach((a, k) => { const b = s.poly[(k + 1) % s.poly.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 1e-6) return;
      const u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], t = Math.max(0, Math.min(L, (dm - a[0]) * u[0] + (dx - a[1]) * u[1])), d = Math.hypot(dm - a[0] - u[0] * t, dx - a[1] - u[1] * t);
      if (!best || d < best.d) best = { d, u }; });
    const nr = [-best.u[1], best.u[0]]; let out = null;
    for (const sg of [1, -1]) if (corrAt(dm + nr[0] * sg * 0.3, dx + nr[1] * sg * 0.3)) { out = [nr[0] * sg, nr[1] * sg]; break; }
    if (!out) return;
    const lift = s.t === 'lift' ? +(String(s.id || s.n).match(/L(\d)$/) || [0, 0])[1] : 0, num = s.tag && s.id ? s.id.split('-')[1] : '';
    // Lift 2 stands on one line all the way down (ENG_LIFT2): its doorway in the wall goes exactly there
    S.doors.push({ s, p: lift === 2 ? [ENG_LIFT2[1] + 64, dx] : s.door, u: best.u, n: out, lift, open: !!lift && (opts.lifts || []).includes(lift), auto: !lift && typeof rkLive === 'function' && rkLive(s), name: s.n + (num ? ' ' + num : ''),
      sign: (num ? num + ' · ' : '') + s.n.toUpperCase() });
  });

  // ---------- walls: each corridor piece's outline in short steps; a step is wall unless it opens onto a corridor ----------
  // (or it is a door, or in a hand-built zone, or an earlier piece already has its wall on the same line)
  const loops = [];
  // a wall step is wall where the point just behind it (WT out) isn't corridor: 2 cm, so where two corridors meet at an angle
  // (a ring and a straight run) both walls stop at the same corner (at 12 cm they stopped up to 12 cm apart: Designer, Nov 29)
  const WT = 0.02;
  pcs.forEach((q, i) => {
    if (q.ring) q.ring.forEach((r) => { const N = Math.max(48, Math.ceil(2 * Math.PI * r / 0.5)), pts = [];
      for (let k = 0; k < N; k++) { const a = 2 * Math.PI * k / N; pts.push([cm + r * Math.cos(a), cx + r * Math.sin(a)]); } loops.push({ i, pts }); });
    else if (q.poly && q.poly.length > 2) loops.push({ i, pts: q.poly });
  });
  const runs = [];
  loops.forEach(({ i, pts }) => {
    const q = pcs[i], subs = [];
    for (let k = 0; k < pts.length; k++) {
      const A = pts[k], B = pts[(k + 1) % pts.length], L = Math.hypot(B[0] - A[0], B[1] - A[1]); if (L < 1e-4) continue;
      const u = [(B[0] - A[0]) / L, (B[1] - A[1]) / L]; let nr = [-u[1], u[0]]; const mid = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2];
      if (inQ(q, mid[0] + nr[0] * 0.05, mid[1] + nr[1] * 0.05)) nr = [-nr[0], -nr[1]]; // nr: out of the piece
      const holes = []; S.doors.forEach((d) => { const pe = (d.p[0] - A[0]) * nr[0] + (d.p[1] - A[1]) * nr[1], t = (d.p[0] - A[0]) * u[0] + (d.p[1] - A[1]) * u[1];
        if (Math.abs(pe) < 0.3 && t > -HW && t < L + HW && d.n[0] * nr[0] + d.n[1] * nr[1] < -0.5) holes.push([Math.max(0, t - HW), Math.min(L, t + HW)]); });
      const cuts = [0, L]; holes.forEach(([a, b]) => cuts.push(a, b)); cuts.sort((a, b) => a - b);
      for (let c = 0; c + 1 < cuts.length; c++) { const t0 = cuts[c], t1 = cuts[c + 1], span = t1 - t0; if (span < 1e-4) continue;
        const steps = Math.max(1, Math.ceil(span / 0.5)), loc = [];
        const wallAt = (tm) => { const c0 = [A[0] + u[0] * tm, A[1] + u[1] * tm]; return !corrAt(c0[0] + nr[0] * WT, c0[1] + nr[1] * WT) && !inHand(...c0) && !pcs.some((p, j2) => j2 < i && inQ(p, c0[0] - nr[0] * 0.06, c0[1] - nr[1] * 0.06)); };
        for (let j = 0; j < steps; j++) { const a = t0 + span * j / steps, b = t0 + span * (j + 1) / steps, tm = (a + b) / 2;
          const door = holes.some(([h0, h1]) => tm > h0 && tm < h1);
          loc.push({ a, b, tm, door, wall: !door && wallAt(tm) }); }
        // where wall turns to opening between two steps, find the edge to a centimetre (an opening onto another corridor
        // rarely falls on the half-metre steps: the gap left at the corner showed the stars)
        for (let j = 0; j + 1 < loc.length; j++) { const p = loc[j], q = loc[j + 1]; if (p.wall === q.wall || p.door || q.door) continue;
          let lo = p.tm, hi = q.tm; for (let k = 0; k < 7; k++) { const md = (lo + hi) / 2; if (wallAt(md) === p.wall) lo = md; else hi = md; } p.b = q.a = (lo + hi) / 2; }
        loc.forEach((q) => { if (q.b - q.a > 1e-4) subs.push({ a: [A[0] + u[0] * q.a, A[1] + u[1] * q.a], b: [A[0] + u[0] * q.b, A[1] + u[1] * q.b], u, nr, wall: q.wall, door: q.door }); }); }
    }
    // the same where wall turns to opening across two of the loop's edges (a ring's half-metre steps, a polygon's corner):
    // the wall trimmed back, or carried on along the next edge, to the centimetre (Designer, Nov 29: slits of stars at ring
    // corners on Decks 4 and 5)
    { const wAt = (p, nr) => !corrAt(p[0] + nr[0] * WT, p[1] + nr[1] * WT) && !inHand(...p) && !pcs.some((p2, j2) => j2 < i && inQ(p2, p[0] - nr[0] * 0.06, p[1] - nr[1] * 0.06));
      const mid = (q) => [(q.a[0] + q.b[0]) / 2, (q.a[1] + q.b[1]) / 2], add = new Map();
      for (let k = 0; subs.length > 1 && k < subs.length; k++) { const s1 = subs[k], s2 = subs[(k + 1) % subs.length];
        if (s1.wall === s2.wall || s1.door || s2.door || Math.hypot(s1.b[0] - s2.a[0], s1.b[1] - s2.a[1]) > 1e-6 || s1.u[0] * s2.u[0] + s1.u[1] * s2.u[1] > 0.99999) continue;
        const m1 = mid(s1), m2 = mid(s2), C = s1.b, at = (f) => f <= 1 ? [m1[0] + (C[0] - m1[0]) * f, m1[1] + (C[1] - m1[1]) * f, s1] : [C[0] + (m2[0] - C[0]) * (f - 1), C[1] + (m2[1] - C[1]) * (f - 1), s2];
        const w = (f) => { const [x, y, q] = at(f); return wAt([x, y], q.nr); }; if (w(0) !== s1.wall || w(2) !== s2.wall) continue;
        let lo = 0, hi = 2; for (let it = 0; it < 14; it++) { const md = (lo + hi) / 2; if (w(md) === s1.wall) lo = md; else hi = md; }
        const f = (lo + hi) / 2, P = at(f).slice(0, 2); if (Math.abs(f - 1) < 1e-3) continue;
        if (f < 1) { if (s1.wall) s1.b = P; else { add.set(k, { a: P, b: C, u: s1.u, nr: s1.nr, wall: true }); s1.b = P; } } // the wall's end is on s1
        else if (s2.wall) s2.a = P; else add.set(k, { a: C, b: P, u: s2.u, nr: s2.nr, wall: true, s2 }); } // ... or on s2
      if (add.size) { const o = []; subs.forEach((q, k) => { o.push(q); const e = add.get(k); if (e) { if (e.s2) { e.s2.a = e.b; delete e.s2; } o.push(e); } }); subs.length = 0; subs.push(...o); } }
    // runs of wall, in order round the loop (joined across its start)
    let cur = null; const mine = [];
    subs.forEach((s) => { if (!s.wall) { cur = null; return; } if (!cur) { cur = []; mine.push(cur); } cur.push(s); });
    if (mine.length > 1 && subs[0].wall && subs[subs.length - 1].wall) mine[0] = mine.pop().concat(mine[0]);
    mine.forEach((r) => { r.piece = i; }); runs.push(...mine);
    mine.forEach((r) => { const cl = Math.hypot(r[0].a[0] - r[r.length - 1].b[0], r[0].a[1] - r[r.length - 1].b[1]) < 1e-6; if (!cl) (S.runEnds || (S.runEnds = [])).push(shellW(r[0].a), shellW(r[r.length - 1].b)); });
  });
  // corner posts: where two walls' open ends meet at a junction (including tight < 1 cm corners between distinct
  // corridor pieces and angled ring/radial joins), a solid architectural pilaster seals the vertical seam cleanly
  // (S.cornerGaps keeps the original 0.01..0.6 m diagnostic list for plan checks)
  { const E = [], isDoor = (p) => S.doors.some((d) => Math.hypot(d.p[0] - p[0], d.p[1] - p[1]) < 0.95), posts = [];
    runs.forEach((r, ri) => { const a = r[0].a, b = r[r.length - 1].b; if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-6) return; [a, b].forEach((p) => { if (!isDoor(p)) E.push({ p, ri }); }); });
    S.cornerGaps = []; E.forEach((ei, i) => E.forEach((ej, j) => { if (j <= i) return; const e = ei.p, f = ej.p, g = Math.hypot(e[0] - f[0], e[1] - f[1]);
      if (g >= 0.01 && g <= 0.6) S.cornerGaps.push(+g.toFixed(3));
      if (g > 0.42 || (g < 0.01 && ei.ri === ej.ri)) return;
      const [ax, az] = shellW(e), [bx, bz] = shellW(f), ry = g > 1e-4 ? Math.atan2(-(bz - az), bx - ax) : 0;
      posts.push([BOX(g + 0.20, HC + 0.02, 0.20), new THREE.Matrix4().makeRotationY(ry).setPosition((ax + bx) / 2, HC / 2, (az + bz) / 2)]); }));
    if (posts.length) mesh(kitGeo(posts), MAT.gun, 0, 0, 0, R).name = 'shell corner posts'; S.cornerPosts = posts.length; }
  // straight stretches merged, then one merged mesh for every wall and one for their kick strips
  const wallMat = roomWallMat(HC, 'shell'), wl = [], sl = [];
  // relief along every wall: a dark soffit under the ceiling with a lit cove below it, a copper pipe run, a rib every 2.4 m
  const trim = { soffit: [], cove: [], pipe: [] }, ribs = [];
  const along = (list, A, B, nI, w, h, y, off) => { const dx = B[0] - A[0], dz = B[1] - A[1], L = Math.hypot(dx, dz);
    list.push([BOX(L + 0.01, h, w), new THREE.Matrix4().makeRotationY(Math.atan2(-dz, dx)).setPosition((A[0] + B[0]) / 2 + nI[0] * off, y, (A[1] + B[1]) / 2 + nI[1] * off)]); };
  let nWall = 0; const wallsW = [], kitRuns = []; // (opts.kit: the corridor module kit, corrkit.js, builds the walls' faces and trim)
  runs.forEach((run) => {
    const segs = []; run.forEach((s) => { const l = segs[segs.length - 1]; if (l && l.u[0] * s.u[0] + l.u[1] * s.u[1] > 0.99999 && Math.hypot(l.b[0] - s.a[0], l.b[1] - s.a[1]) < 1e-6) l.b = s.b; else segs.push(Object.assign({}, s)); });
    let us = 0; const kr = []; kr.piece = run.piece; kitRuns.push(kr);
    segs.forEach((s) => { const A = shellW(s.a), B = shellW(s.b), L = Math.hypot(B[0] - A[0], B[1] - A[1]), nI = [-s.nr[1], -s.nr[0]], n3 = [nI[0], 0, nI[1]], u0 = us / 1.2, u1 = (us + L) / 1.2; us += L;
      kitSeg(K, A[0], A[1], B[0], B[1]); nWall++; wallsW.push({ A, B, nI, L }); if (opts.kit) { kr.push({ A, B, nI, L }); return; }
      wl.push([kitQuad([[A[0], 0, A[1]], [B[0], 0, B[1]], [B[0], HC, B[1]], [A[0], HC, A[1]]], [[u0, 0], [u1, 0], [u1, 1], [u0, 1]], n3), null]);
      const o = 0.012, a = [A[0] + nI[0] * o, A[1] + nI[1] * o], b = [B[0] + nI[0] * o, B[1] + nI[1] * o];
      sl.push([kitQuad([[a[0], 0.045, a[1]], [b[0], 0.045, b[1]], [b[0], 0.07, b[1]], [a[0], 0.07, a[1]]], [[0, 0], [1, 0], [1, 1], [0, 1]], n3), null]);
      along(trim.soffit, A, B, nI, 0.16, 0.12, HC - 0.06, 0.08); along(trim.cove, A, B, nI, 0.03, 0.025, HC - 0.135, 0.11); along(trim.pipe, A, B, nI, 0.045, 0.045, HC - 0.36, 0.05);
      for (let t = Math.ceil((us - L - 1.2) / 2.4) * 2.4 + 1.2; t < us; t += 2.4) { const k = (t - (us - L)) / L, x = A[0] + (B[0] - A[0]) * k, z = A[1] + (B[1] - A[1]) * k;
        if (!S.doors.some((d) => Math.hypot(d.p[1] - x, d.p[0] - 64 - z) < 0.95)) ribs.push({ x, z, ry: Math.atan2(nI[0], nI[1]) }); } });
  });
  TT.walls = Math.round(performance.now() - T0);
  const fit = opts.kit ? [] : deckShellDress(n, K, S, wallsW, opts, inHand);
  if (opts.kit) S.kit = corrKitBuild(n, K, S, kitRuns, opts, inHand);
  if (fit.length) for (let i = ribs.length - 1; i >= 0; i--) if (fit.some((q) => Math.hypot(q.x - ribs[i].x, q.z - ribs[i].z) < q.w / 2 + 0.16)) ribs.splice(i, 1); // no rib through a fitting
  for (let i = ribs.length - 1; i >= 0; i--) if ((opts.keep || []).some(([x, z, r]) => Math.hypot(x - ribs[i].x, z - ribs[i].z) < r)) ribs.splice(i, 1); // nor through a deck sign
  if (wl.length) { mesh(kitGeo(wl), wallMat, 0, 0, 0, R).name = 'shell walls'; mesh(kitGeo(sl), STRIP, 0, 0, 0, R).name = 'shell kick strips';
    [['soffit', MAT.gunDark], ['cove', SLOT], ['pipe', SHELL_PIPE]].forEach(([k, m]) => { mesh(kitGeo(trim[k]), m, 0, 0, 0, R).name = 'shell ' + k; }); }
  if (ribs.length) kitProps(K, [engPart(BOX(0.2, HC - 0.12, 0.09), MAT.gun, 0, (HC - 0.12) / 2, 0.045), engPart(BOX(0.26, 0.2, 0.12), MAT.gunDark, 0, 0.1, 0.06),
    engPart(BOX(0.26, 0.14, 0.22), MAT.gunDark, 0, HC - 0.07, 0.11), engPart(BOX(0.025, 1.0, 0.008), SLOT, 0, 1.6, 0.094)], ribs, 'shell ribs');

  // ---------- floors and ceilings: each piece's outline (cut back out of a hand-built zone), triangulated ----------
  const fp = [], fn = [], fu = [], cp = [], cn = [], cu = [], efc = [[], [], [], [], [], []];
  const clipM = (P, aft) => { const o = [], M = CK_ENG_M, inS = (p) => aft ? p[0] >= M : p[0] < M; // the outline's part forward of (or aft of) m 100
    for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; if (inS(a)) o.push(a); if (inS(a) !== inS(b)) { const t = (M - a[0]) / (b[0] - a[0]); o.push([M, a[1] + (b[1] - a[1]) * t]); } } return o; };
  const circle = (r) => { const N = Math.max(48, Math.ceil(2 * Math.PI * r / 0.5)), o = []; for (let k = 0; k < N; k++) { const a = 2 * Math.PI * k / N; o.push([cm + r * Math.cos(a), cx + r * Math.sin(a)]); } return o; };
  pcs.forEach((q) => {
    let outer, holes = [];
    if (q.ring) { outer = circle(q.ring[1]); holes = [circle(q.ring[0])]; }
    else {
      const b = q.bb; if (hand.some(([a, b1, c, d]) => b[0] >= a - 0.05 && b[1] <= b1 + 0.05 && b[2] >= c - 0.05 && b[3] <= d + 0.05)) return; // inside a hand-built zone
      outer = q.poly;
      // an axis-aligned box run part way into a zone that spans its width: cut back to the zone's edge
      if (q.poly.length === 4 && q.poly.every(([m, x]) => (Math.abs(m - b[0]) < 1e-6 || Math.abs(m - b[1]) < 1e-6) && (Math.abs(x - b[2]) < 1e-6 || Math.abs(x - b[3]) < 1e-6))) {
        let [m0, m1] = [b[0], b[1]];
        hand.forEach(([a, b1, c, d]) => { if (c <= b[2] && d >= b[3] && a < m1 && b1 > m0) { if (a <= m0 + 0.05) m0 = Math.max(m0, b1); else if (b1 >= m1 - 0.05) m1 = Math.min(m1, a); } });
        let [x0, x1] = [b[2], b[3]]; // (and sideways, where a zone spans its length: Deck 6's port passage into the lobby)
        hand.forEach(([a, b1, c, d]) => { if (a <= m0 + 0.05 && b1 >= m1 - 0.05 && c < x1 && d > x0) { if (c <= x0 + 0.05) x0 = Math.max(x0, d); else if (d >= x1 - 0.05) x1 = Math.min(x1, c); } });
        if (m1 - m0 < 0.05 || x1 - x0 < 0.05) return; outer = [[m0, x0], [m1, x0], [m1, x1], [m0, x1]];
      }
    }
    // (the corridor kit's engineering look: deck plate and a gunmetal ceiling aft of m 100, a piece that runs across the
    // line cut there)
    const look = opts.kit ? ckPieceLook(q) : 'crew';
    const parts = look === 'split' ? [[clipM(outer, false), false], [clipM(outer, true), true]] : [[outer, look === 'eng']];
    parts.forEach(([ol, eng]) => { if (ol.length < 3) return; const [P, N, U, Pc, Nc, Uc] = eng ? efc : [fp, fn, fu, cp, cn, cu];
      const V = (p) => { const [x, z] = shellW(p); return new THREE.Vector2(x, z); }, C = ol.map(V), Hs = (ol === outer ? holes : []).map((h) => h.map(V)), all = C.concat(...Hs);
      THREE.ShapeUtils.triangulateShape(C, Hs).forEach(([i0, i1, i2]) => {
        let a = all[i0], b = all[i1], c = all[i2]; const cr = (b.y - a.y) * (c.x - a.x) - (b.x - a.x) * (c.y - a.y); if (cr < 0) [b, c] = [c, b]; // floor faces up
        // (where an engineering piece overlaps a saucer one at a junction, its deck plate sits 2 mm over the carpet and its
        // ceiling 3 mm under, so the two don't flicker against each other)
        [a, b, c].forEach((v) => { P.push(v.x, eng ? 0.004 : 0.002, v.y); N.push(0, 1, 0); U.push(v.x, -v.y); });
        [a, c, b].forEach((v) => { Pc.push(v.x, eng ? HC - 0.003 : HC, v.y); Nc.push(0, -1, 0); Uc.push(v.x / 1.2, v.y / 1.2); });
      }); });
  });
  const flatGeo = (P, N, U) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.computeBoundingSphere(); return g; };
  if (fp.length) { mesh(flatGeo(fp, fn, fu), SHELL_FLOOR, 0, 0, 0, R).name = 'shell floors'; mesh(flatGeo(cp, cn, cu), opts.kit ? corrKitCeil(false) : SHELL_CEIL, 0, 0, 0, R).name = 'shell ceilings'; }
  if (efc[0].length) { mesh(flatGeo(efc[0], efc[1], efc[2]), ENGM.floor, 0, 0, 0, R).name = 'shell floors eng'; mesh(flatGeo(efc[3], efc[4], efc[5]), corrKitCeil(true), 0, 0, 0, R).name = 'shell ceilings eng'; }

  // ---------- light panels down every corridor's centreline ----------
  const lp = [];
  if (!opts.kit) pcs.forEach((q) => { const L = q.line; if (!L || L.length < 2) return; let carry = 1.8;
    for (let i = 0; i + 1 < L.length; i++) { const a = L[i], b = L[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 1e-6) continue; let t = carry;
      for (; t < l; t += 3.6) { const p = [a[0] + (b[0] - a[0]) * t / l, a[1] + (b[1] - a[1]) * t / l];
        if (inHand(...p) || lp.some((o) => Math.hypot(o.p[0] - p[0], o.p[1] - p[1]) < 1.6)) continue;
        const [x, z] = shellW(p); lp.push({ p, x, z, ry: Math.atan2(b[1] - a[1], b[0] - a[0]) }); }
      carry = t - l; } });
  if (lp.length) kitProps(K, [engPart(RBOX(1.02, 0.04, 0.48, 0.015), MAT.steel, 0, HC - 0.02, 0), engPart(new THREE.PlaneGeometry(0.9, 0.36), downlightMat, 0, HC - 0.045, 0, Math.PI / 2)], lp, 'shell light panels');

  // ---------- doors: every room door's frame one instanced set; the sealed ones' leaves another (a standard room's
  // leaves slide, roomkit.js); their signs one atlas; open lifts get their landing doors ----------
  const shut = S.doors.filter((d) => !d.open), sealed = shut.filter((d) => !d.auto), pl = (L) => L.map((d) => { const [x, z] = shellW(d.p); return { x, z, ry: Math.atan2(d.n[1], d.n[0]) }; });
  // (the prop's +z faces into the corridor: world (x, z) = plan (n[1], n[0]), so ry = atan2(n[1], n[0]))
  // (the door: see SHELL_DOORM above. Frames, a finish at a time, with their lit lines; the sealed doors' leaves and red
  // lights; the opening doors' green lights. Their leaves slide: roomkit.js.)
  [false, true].forEach((e) => { const lk = e ? 'e' : 'c', F = shut.filter((d) => shellDoorEng(d) === e), Sd = F.filter((d) => !d.auto), Au = F.filter((d) => d.auto);
    if (F.length) kitProps(K, [{ geo: shellFrameGeo(lk, HC), mat: SHELL_DOORM }, { geo: shellDoorStrip(), mat: SLOT }], pl(F), 'shell doors');
    if (Sd.length) kitProps(K, [{ geo: shellLeavesGeo(lk), mat: SHELL_DOORM }, { geo: shellDoorLens(), mat: SHELL_SEAL }], pl(Sd), 'shell doors sealed');
    if (Au.length) kitProps(K, [{ geo: shellDoorLens(), mat: SHELL_OPENL }], pl(Au), 'shell door lights'); });
  sealed.forEach((d) => { const [x, z] = shellW(d.p), uW = [d.u[1], d.u[0]]; kitSeg(K, x - uW[0] * HW, z - uW[1] * HW, x + uW[0] * HW, z + uW[1] * HW, 0.3); });
  // door reveals (Nov 29, Designer: "gaps in the doorways where you can see stars"): where a room's wall stands back from the
  // corridor's (a door up to 0.3 m behind the corridor wall's line), the opening gets its jambs, a head under the
  // ceiling and a threshold, from the door frame out to the corridor's wall, so nothing beyond shows round the frame
  { const rv = [], rf = []; S.doors.filter((d) => !d.open).forEach((d) => { if (corrAt(d.p[0] + d.n[0] * 0.03, d.p[1] + d.n[1] * 0.03) || !corrAt(d.p[0] + d.n[0] * 0.36, d.p[1] + d.n[1] * 0.36)) return; // (most doors sit on the corridor's wall)
      let lo = 0.03, hi = 0.36; for (let k = 0; k < 7; k++) { const md = (lo + hi) / 2; if (corrAt(d.p[0] + d.n[0] * md, d.p[1] + d.n[1] * md)) hi = md; else lo = md; } const e = hi;
      const [x, z] = shellW(d.p), ry = Math.atan2(d.n[1], d.n[0]), M = (lx, ly, lz) => new THREE.Matrix4().makeTranslation(x, 0, z).multiply(new THREE.Matrix4().makeRotationY(ry)).multiply(new THREE.Matrix4().makeTranslation(lx, ly, lz));
      [-1, 1].forEach((s) => { const m4 = M(s * (HW + 0.03), HC / 2, e / 2), w = new THREE.Vector3().setFromMatrixPosition(m4); if (!inHand(w.z + 64, w.x)) rv.push([BOX(0.06, HC, e + 0.01), m4]); }); // (not inside a hand-built room: Fable's note, a jamb stood in main engineering on Deck 7) rv.push([BOX(2 * HW + 0.12, 0.03, e + 0.01), M(0, HC + 0.005, e / 2)]);
      rf.push([BOX(2 * HW, 0.006, e + 0.01), M(0, 0.003, e / 2)]); });
    if (rv.length) { mesh(kitGeo(rv), MAT.gun, 0, 0, 0, R).name = 'shell door reveals'; mesh(kitGeo(rf), MAT.gunDark, 0, 0, 0, R).name = 'shell door thresholds'; S.reveals = rf.length; } }
  // the name plates, one image for the deck: the room's number in a tab of the finish's colour, its name beside it in
  // warm white over a thin rule (a room with no number gets a small tab alone)
  const CW = 320, CH = 40;
  kitAtlas(K, shut.map((d) => { const nW = [d.n[1], d.n[0]], [x, z] = shellW(d.p), eng = shellDoorEng(d), ink = SHELL_DOOR_PAL[eng ? 'e' : 'c'].ink, sec = eng ? '#6FB4FF' : '#B693C4', cut = d.sign.indexOf(' · '), num = cut > 0 ? d.sign.slice(0, cut) : '', name = cut > 0 ? d.sign.slice(cut + 3) : d.sign;
    return { w: CW, h: CH, quads: [{ c: [x + nW[0] * 0.104, 2.38, z + nW[1] * 0.104], n: [nW[0], 0, nW[1]], w: 1.2, h: 0.15 }],
      draw: (g, px, py) => { g.fillStyle = '#060508'; g.fillRect(px, py, CW, CH); g.textBaseline = 'middle'; let fs = 19, tx = px + 36; g.fillStyle = ink;
        if (num) { g.font = `700 ${fs}px ${DISP}`; const tw = Math.max(44, g.measureText(num).width + 20); g.beginPath(); g.roundRect(px + 6, py + 6, tw, 28, 14); g.fill(); g.fillStyle = '#0d0907'; g.textAlign = 'center'; g.fillText(num, px + 6 + tw / 2, py + CH / 2 + 1); tx = px + 6 + tw + 12; }
        else { g.beginPath(); g.roundRect(px + 6, py + 6, 20, 28, 10); g.fill(); g.fillStyle = sec; g.fillRect(px + 29, py + 6, 4, 28); }
        g.textAlign = 'left'; fs = 22; g.font = `600 ${fs}px ${DISP}`; while (fs > 12 && g.measureText(name).width > px + CW - 24 - tx) { fs -= 1; g.font = `600 ${fs}px ${DISP}`; }
        g.fillStyle = '#F5E6CF'; g.fillText(name, tx, py + CH / 2 - 2);
        const uw = px + CW - 22 - tx; g.fillStyle = ink; g.fillRect(tx, py + CH - 7, uw * 0.68, 2.5); g.fillStyle = sec; g.fillRect(tx + uw * 0.68 + 3, py + CH - 7, uw * 0.32 - 3, 2.5);
        g.fillStyle = d.auto ? '#8DBF84' : '#B85A4A'; g.beginPath(); g.arc(px + CW - 12, py + CH / 2, 4, 0, 7); g.fill(); } }; }), 'door-label atlas');
  S.doors.filter((d) => d.open).forEach((d) => {
    const nW = [d.n[1], d.n[0]], [px, z] = shellW(d.p), rot = Math.atan2(nW[0], nW[1]), x = d.lift === 1 ? LIFT_DX : d.lift === 2 ? ENG_LIFT2[0] : px; // Lifts 1 and 2's doors line up with the car exactly
    if (d.lift === 1 && Math.abs(LIFT_DX - px) > 0.05) console.warn('Deck ' + n + ': Lift 1 door in the plan at x ' + px + ', the car at ' + LIFT_DX);
    const g = group(x, 0, z, rot, R);
    [-1, 1].forEach((sd) => mesh(RBOX(0.22, 2.6, 0.3, 0.03), MAT.gun, sd * 0.71, 1.3, 0.12, g));
    mesh(RBOX(1.64, 0.3, 0.3, 0.03), MAT.gun, 0, 2.45, 0.12, g); mesh(BOX(1.2, 0.004, 0.1), MAT.hazard, 0, 0.003, 0.16, g);
    const L = mesh(RBOX(0.6, 2.3, 0.06, 0.015), MAT.panel, -0.3, 1.15, 0.06, g), Rr = mesh(RBOX(0.6, 2.3, 0.06, 0.015), MAT.panel, 0.3, 1.15, 0.06, g);
    [L, Rr].forEach((dd, k) => { mesh(BOX(0.02, 1.9, 0.02), SLOT, k ? -0.27 : 0.27, 0, 0.04, dd); mesh(BOX(0.4, 0.05, 0.02), MAT.steel, 0, 0.1, 0.04, dd); });
    addHit(BOX(1.6, 2.6, 0.8), { station: 'lift' }, g, 0, 1.3, 0.45);
    K[d.lift === 1 ? 'door' : 'door' + d.lift] = { L, Rr, x, z };
    kitLabel(K, 'LIFT ' + d.lift, x + nW[0] * 0.28, 2.42, z + nW[1] * 0.28, rot, 0.7);
  });

  // ---------- the location readout: the corridor you're in (named spaces first), and the room whose door you're by ----------
  const nRing = pcs.filter((q) => q.ring).length;
  const pname = (q) => q.space ? q.space.n : q.ring ? (nRing > 1 ? 'Ring corridor' : 'Inner ring') : q.minor ? 'Escape-pod passage' : q.line && q.line.length > 6 ? 'Outer ring' : 'Corridor';
  S.pieces = pcs.map((q) => ({ q, name: pname(q), named: !!q.space })).sort((a, b) => b.named - a.named);
  let at = null;
  K.rooms.push({ test: (x, z) => { const m = z + 64; const p = S.pieces.find((e) => inQ(e.q, m, x)); at = p ? [p, m, x] : null; return !!p; },
    get label() { if (!at) return 'Corridor'; const [p, m, x] = at; if (p.named) return p.name;
      let best = null, bd = 2.4; S.doors.forEach((d) => { const dd = Math.hypot(d.p[0] - m, d.p[1] - x); if (dd < bd) { bd = dd; best = d; } });
      return best ? p.name + ', by ' + best.name : p.name; } });
  TT.preSec = Math.round(performance.now() - T0);
  deckShellSectors(n, K, S, before);
  S.stats = { t: TT, sectors: S.sec.groups.size, secMs: S.sec.ms, fittings: fit.length, walls: nWall, doors: S.doors.length, sealed: sealed.length, auto: shut.length - sealed.length, reveals: S.reveals || 0, panels: lp.length, floorTris: (fp.length + efc[0].length) / 9, kit: S.kit || null };
  if (typeof rkDeck === 'function') rkDeck(n, K, S); // the standard rooms (roomkit.js): door leaves, rooms built as you come near, the readout
  return S;
}

// Sectors (ship-build-plan Performance): draw only the part of a deck you can see. Everything the shell built is sorted
// into sectors: the saucer (plan m < 100) in eight slices round its centre, each split into an inner and an outer part,
// the engineering hull in 15 m sections. Merged meshes are cut triangle by triangle (one that crosses sectors goes to
// 'all', always drawn: long floors and straight wall runs); instanced sets are split by instance. Then which sectors can
// see which is worked out once: a 0.5 m raster of the floor you can stand on (corridors and hand-built zones), and
// straight lines between sample points of each pair of sectors that stay on it. Each frame (deckShellCull, render.js)
// only your sector and those it can see are shown. Hand-built rooms aren't sectored (they're small and always drawn).
const SECTOR_KEY = (m, x) => { if (m >= 100) return 'e' + Math.floor((m - 100) / 15);
  const dm = m - 58, a = Math.floor((Math.atan2(x, dm) + Math.PI) / (2 * Math.PI) * 8 + 0.5) % 8; return (Math.hypot(dm, x) < 24 ? 'i' : 'o') + a; };
function deckShellSectors(n, K, S, before) {
  const t0 = performance.now(), R = K.root, groups = new Map(), v = new THREE.Vector3(), m4 = new THREE.Matrix4(), keyW = (x, z) => SECTOR_KEY(z + 64, x);
  const grp = (k) => { if (!groups.has(k)) { const g = new THREE.Group(); g.name = 'shell sector ' + k; g.userData.noBatch = true; R.add(g); groups.set(k, g); } return groups.get(k); };
  R.children.filter((o) => !before.has(o) && o.isMesh && o.visible).forEach((o) => {
    o.updateMatrix(); const by = new Map(), put = (k, i) => { if (!by.has(k)) by.set(k, []); by.get(k).push(i); };
    if (o.isInstancedMesh) {
      for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m4); v.setFromMatrixPosition(m4).applyMatrix4(o.matrix); put(keyW(v.x, v.z), i); }
      if (by.size === 1) { grp([...by.keys()][0]).add(o); return; }
      by.forEach((ids, k) => { const im = new THREE.InstancedMesh(o.geometry, o.material, ids.length); im.name = o.name; im.userData = Object.assign({}, o.userData); im.layers.mask = o.layers.mask; im.matrix.copy(o.matrix); im.matrix.decompose(im.position, im.quaternion, im.scale);
        ids.forEach((id, j) => { o.getMatrixAt(id, m4); im.setMatrixAt(j, m4); }); im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); grp(k).add(im); });
      R.remove(o); return;
    }
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry, P = g.attributes.position;
    if (Object.values(g.attributes).some((A) => A.isInterleavedBufferAttribute)) { grp('all').add(o); return; }
    for (let t = 0; t < P.count; t += 3) { let k = null;
      for (let j = 0; j < 3; j++) { v.fromBufferAttribute(P, t + j).applyMatrix4(o.matrix); const kk = keyW(v.x, v.z); if (k === null) k = kk; else if (k !== kk) { k = 'all'; break; } }
      put(k, t); }
    if (by.size === 1) { grp([...by.keys()][0]).add(o); return; }
    by.forEach((tris, k) => { const ng = new THREE.BufferGeometry();
      for (const nm in g.attributes) { const A = g.attributes[nm], s = A.itemSize, arr = new A.array.constructor(tris.length * 3 * s); tris.forEach((t, j) => arr.set(A.array.subarray(t * s, (t + 3) * s), j * 3 * s)); ng.setAttribute(nm, new THREE.BufferAttribute(arr, s, A.normalized)); }
      ng.computeBoundingSphere(); const m = o.clone(); m.geometry = ng; grp(k).add(m); });
    R.remove(o);
  });
  const tCut = Math.round(performance.now() - t0);
  // the floor raster and which sector each cell is in
  const pcs = S.F.corr.pieces, C = 0.5; let b = [1e9, -1e9, 1e9, -1e9]; pcs.forEach((q) => { b = [Math.min(b[0], q.bb[0]), Math.max(b[1], q.bb[1]), Math.min(b[2], q.bb[2]), Math.max(b[3], q.bb[3])]; });
  b = [b[0] - 1, b[1] + 1, b[2] - 1, b[3] + 1];
  const I = Math.ceil((b[1] - b[0]) / C), J = Math.ceil((b[3] - b[2]) / C), cell = new Int16Array(I * J).fill(-1), keys = [], kidx = new Map(), cells = [];
  const open = new Uint8Array(I * J), fill = (bb, test) => { for (let i = Math.max(0, Math.floor((bb[0] - b[0]) / C)); i < Math.min(I, Math.ceil((bb[1] - b[0]) / C)); i++)
    for (let j = Math.max(0, Math.floor((bb[2] - b[2]) / C)); j < Math.min(J, Math.ceil((bb[3] - b[2]) / C)); j++) if (!open[i * J + j] && test(b[0] + (i + 0.5) * C, b[2] + (j + 0.5) * C)) open[i * J + j] = 1; };
  pcs.forEach((q) => fill(q.bb, (m, x) => S.inQ(q, m, x))); (S.hand || []).forEach((h) => fill(h, () => true));
  for (let i = 0; i < I; i++) for (let j = 0; j < J; j++) { if (!open[i * J + j]) continue; const m = b[0] + (i + 0.5) * C, x = b[2] + (j + 0.5) * C;
    const k = SECTOR_KEY(m, x); if (!kidx.has(k)) { kidx.set(k, keys.length); keys.push(k); cells.push([]); } const a = kidx.get(k); cell[i * J + j] = a; cells[a].push(i * J + j); }
  const tFill = Math.round(performance.now() - t0);
  const K2 = keys.length, see = keys.map((k, a) => new Set([a]));
  for (let i = 0; i < I; i++) for (let j = 0; j < J; j++) { const a = cell[i * J + j]; if (a < 0) continue; // touching sectors always see each other
    [[1, 0], [0, 1], [1, 1], [1, -1]].forEach(([di, dj]) => { const i2 = i + di, j2 = j + dj; if (i2 >= I || j2 < 0 || j2 >= J) return; const c2 = cell[i2 * J + j2]; if (c2 >= 0 && c2 !== a) { see[a].add(c2); see[c2].add(a); } }); }
  const samp = cells.map((L) => { const st = Math.max(1, Math.ceil(L.length / 24)), o = []; for (let k = Math.floor(st / 2); k < L.length; k += st) o.push(L[k]); return o; });
  const clear = (p, q) => { const i0 = Math.floor(p / J), j0 = p % J, i1 = Math.floor(q / J), j1 = q % J, N = Math.max(Math.abs(i1 - i0), Math.abs(j1 - j0));
    for (let s = 1; s < N; s++) if (cell[Math.round(i0 + (i1 - i0) * s / N) * J + Math.round(j0 + (j1 - j0) * s / N)] < 0) return false; return true; };
  for (let a = 0; a < K2; a++) for (let c = a + 1; c < K2; c++) { if (see[a].has(c)) continue;
    const pa = samp[a][0], pc = samp[c][0], d = Math.hypot(Math.floor(pa / J) - Math.floor(pc / J), pa % J - pc % J) * C; if (d > 140) continue;
    if (samp[a].some((p) => samp[c].some((q) => clear(p, q)))) { see[a].add(c); see[c].add(a); } }
  S.sec = { tCut, tFill, groups, b, C, I, J, cell, pvs: see.map((s) => new Set([...s].map((a) => keys[a]))), cur: null, ms: Math.round(performance.now() - t0) };
}
// each frame (render.js): show the sector you're in and those it can see; in a lift car everything; off the raster for a
// moment (brushing a wall) keep what's shown
function deckShellCull() {
  if (typeof rkFrame === 'function') rkFrame(); // the standard rooms: built as you come near, drawn while open or occupied, door leaves (roomkit.js)
  if (typeof ckAlertFrame === 'function') ckAlertFrame(); // red alert: floor guides, the strips breathing (corrkit.js)
  const S = SHELL[LIFT.deck], Q = S && S.sec; if (!Q) return;
  let k = -2; if (LIFT.inside) k = -1;
  else { const i = Math.floor((player.z + 64 - Q.b[0]) / Q.C), j = Math.floor((player.x - Q.b[2]) / Q.C); if (i >= 0 && j >= 0 && i < Q.I && j < Q.J && Q.cell[i * Q.J + j] >= 0) k = Q.cell[i * Q.J + j]; }
  if (k === -2) { if (Q.cur !== null) return; k = -1; }
  if (k === Q.cur) return; Q.cur = k; const vis = k >= 0 ? Q.pvs[k] : null;
  Q.groups.forEach((g, key) => { g.visible = key === 'all' || !vis || vis.has(key); });
}

// Collision lines near you (decks.js segs()): the deck's lines sorted into 6 m cells once, each line in every cell it
// comes within a metre of, so a step tests only the lines round it.
const SHELL_NONE = [];
function deckShellSegs(n, K) {
  const S = SHELL[n]; if (!S) return K.segs;
  const C = 6;
  if (!S.grid || S.gridN !== K.segs.length) { const G = new Map();
    K.segs.forEach((sg) => { for (let i = Math.floor((Math.min(sg[0], sg[2]) - 1) / C); i <= Math.floor((Math.max(sg[0], sg[2]) + 1) / C); i++)
      for (let j = Math.floor((Math.min(sg[1], sg[3]) - 1) / C); j <= Math.floor((Math.max(sg[1], sg[3]) + 1) / C); j++) { const k = i + ',' + j; if (!G.has(k)) G.set(k, []); G.get(k).push(sg); } });
    S.grid = G; S.gridN = K.segs.length; }
  return S.grid.get(Math.floor(player.x / C) + ',' + Math.floor(player.z / C)) || SHELL_NONE;
}

// The deck's light (decks.js light()): one even recipe instead of a light grid: soft light from above, a little less
// from the sides, a little bounce up onto the ceilings; the glowing panels and strips do the rest.
// SHELL_EVEN: that recipe (light on faces turned +x, -x, +y (up), -y, +z, -z; its colour). A deck inside another's light
// grid (Deck 5's saucer, round engineering's) gets it as the fallback outside that grid instead (bake.js bkOut).
const SHELL_EVEN = { E: [0.48, 0.34, 0.82, 0.24, 0.42, 0.42], COL: [1.0, 0.91, 0.8] };
function deckShellLight(n) {
  const S = SHELL[n] || (SHELL[n] = {}); if (S.L) return S.L;
  const PW = 2.4, E = SHELL_EVEN.E, COL = SHELL_EVEN.COL, data = new Uint8Array(6 * 4);
  E.forEach((e, f) => { const w = Math.min(1, e / PW); for (let j = 0; j < 3; j++) data[f * 4 + j] = Math.round(255 * Math.sqrt(w * COL[j])); data[f * 4 + 3] = 0; });
  return (S.L = { origin: [0, deckY(n) + 1.4, 0], step: 1000, dims: [1, 1, 1], data, pr_max: [PW, 0.3], lm: 140 });
}

// Corridor dressing (ship-build-plan stage G, Nov 29): the wall slots (shipCorridorGraph's slots) filled with flat-fronted
// fittings: maintenance panels, extinguishers, maintenance terminals, ship-systems displays, fire alarms and small-arms
// lockers. Each is a thin box on the wall (one instanced set) with its face drawn on one shared image (one merged mesh),
// so a whole deck's dressing is two draw calls and about 14 triangles a fitting. No light of its own. A slot is used only
// where the shell built a wall: snapped onto it, its whole width on wall, clear of every door and the opts.keep spots
// ([x, z, r] world), outside the hand-built zones. Returns the fittings [{ x, z, w, k }] (world).
const DRESS_KINDS = ['panel', 'extinguisher', 'terminal', 'display', 'alarm', 'arms'];
const DRESS_SIZE = { panel: [0.8, 0.8, 1.25], extinguisher: [0.36, 0.62, 1.2], terminal: [0.62, 0.5, 1.5], display: [1.0, 0.62, 1.62], alarm: [0.24, 0.24, 1.55], arms: [0.62, 0.8, 1.3] }; // w, h, centre height
let DRESS_MAT = null;
function deckShellDressMat() {
  if (DRESS_MAT) return DRESS_MAT;
  const C = 256, cv = cnv(C * 3, C * 2), g = cv.getContext('2d');
  const R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); }, T = (t, x, y, c, sz) => { g.fillStyle = c; g.font = `600 ${sz}px ${DISP}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, x, y); };
  const bolts = () => [18, 238].forEach((x) => [18, 238].forEach((y) => R(x - 4, y - 4, 8, 8, '#2a2622')));
  const art = {
    panel: () => { R(8, 8, 240, 240, '#8d867c'); for (let y = 30; y < 150; y += 22) R(30, y, 196, 9, '#4a443e'); R(30, 170, 196, 48, '#E8A06A'); T('EPS ACCESS', 128, 195, '#14110f', 30); bolts(); },
    extinguisher: () => { R(8, 8, 240, 240, '#8d867c'); R(66, 20, 124, 216, '#171310'); R(96, 70, 64, 150, '#b8321f'); R(110, 44, 36, 28, '#c9c4bb'); R(146, 50, 26, 9, '#c9c4bb'); T('FIRE', 128, 146, '#f6e6d0', 26); },
    terminal: () => { R(6, 6, 244, 244, '#0b0a0c'); R(20, 20, 60, 26, '#E8A06A'); R(88, 20, 148, 26, '#B693C4'); for (let j = 0; j < 6; j++) { R(20, 60 + j * 28, 34, 20, j % 2 ? '#B693C4' : '#E8A06A'); R(64, 66 + j * 28, 60 + (j * 47) % 110, 8, '#cdbfa8'); } T('MAINT', 186, 230, '#E8A06A', 28); },
    display: () => { R(4, 4, 248, 248, '#0b0a0c'); R(16, 16, 224, 24, '#E8A06A'); g.strokeStyle = '#E8A06A'; g.lineWidth = 5;
      g.beginPath(); g.ellipse(128, 102, 98, 40, 0, 0, 7); g.stroke(); g.beginPath(); g.ellipse(128, 102, 54, 21, 0, 0, 7); g.stroke(); R(32, 100, 192, 4, '#B693C4');
      for (let j = 0; j < 4; j++) { R(24, 166 + j * 18, 60, 10, '#B693C4'); R(96, 166 + j * 18, 50 + (j * 61) % 90, 10, '#8ECFD0'); } },
    alarm: () => { R(8, 8, 240, 240, '#a3291a'); R(36, 34, 184, 112, '#f6e6d0'); R(88, 66, 80, 48, '#a3291a'); T('FIRE ALARM', 128, 196, '#f6e6d0', 32); },
    arms: () => { R(8, 8, 240, 240, '#5d574f'); R(22, 22, 212, 212, '#47423c'); R(124, 22, 8, 212, '#1c1916');
      g.save(); g.beginPath(); g.rect(22, 22, 212, 28); g.clip(); for (let x = -40; x < 256; x += 44) { g.fillStyle = '#d8a728'; g.beginPath(); g.moveTo(x + 24, 22); g.lineTo(x + 46, 22); g.lineTo(x + 22, 50); g.lineTo(x, 50); g.fill(); } g.restore();
      T('SIDEARMS', 128, 128, '#f0e2cc', 34); R(108, 164, 40, 28, '#ff4a2a'); },
  };
  DRESS_KINDS.forEach((k, i) => { g.save(); g.translate(i % 3 * C, Math.floor(i / 3) * C); R(0, 0, C, C, '#34302c'); art[k](); g.restore(); });
  return (DRESS_MAT = new THREE.MeshBasicMaterial({ map: tex(cv), toneMapped: false, color: 0xcfc8bd }));
}
function deckShellDress(n, K, S, walls, opts, inHand) {
  const G = shipCorridorGraph(n); if (!G || !walls.length) return [];
  const keep = opts.keep || [], fit = [];
  // the nearest wall stretch to a world point that faces the same way: [distance, along (m), stretch]
  const onWall = (x, z, f) => { let best = null;
    walls.forEach((w) => { if (w.nI[0] * f[0] + w.nI[1] * f[1] < 0.95) return; const ux = (w.B[0] - w.A[0]) / w.L, uz = (w.B[1] - w.A[1]) / w.L, t = Math.max(0, Math.min(w.L, (x - w.A[0]) * ux + (z - w.A[1]) * uz));
      const d = Math.hypot(x - w.A[0] - ux * t, z - w.A[1] - uz * t); if (!best || d < best[0]) best = [d, t, w]; }); return best; };
  G.slots.forEach((sl) => {
    if (inHand(sl.p[0], sl.p[1])) return;
    const [w, h, y] = DRESS_SIZE[sl.k], p = shellW(sl.p), f = [sl.f[1], sl.f[0]], hit = onWall(p[0], p[1], f); if (!hit || hit[0] > 0.35) return;
    const W = hit[2], ux = (W.B[0] - W.A[0]) / W.L, uz = (W.B[1] - W.A[1]) / W.L, x = W.A[0] + ux * hit[1], z = W.A[1] + uz * hit[1];
    for (const k of [-0.5, -0.25, 0.25, 0.5]) { const q = onWall(x + ux * k * w, z + uz * k * w, W.nI); if (!q || q[0] > 0.04) return; } // its whole width on wall
    if (S.doors.some((d) => { const [dx, dz] = shellW(d.p); return Math.hypot(dx - x, dz - z) < (d.open ? 0.85 : 0.72) + w / 2 + 0.08; })) return;
    if (keep.some(([kx, kz, r]) => Math.hypot(kx - x, kz - z) < r + w / 2)) return;
    if (fit.some((q) => Math.hypot(q.x - x, q.z - z) < (q.w + w) / 2 + 0.3)) return;
    fit.push({ x, z, w, h, y, k: sl.k, nI: W.nI });
  });
  if (!fit.length) return fit;
  const P = [], U = [], N = [], im = new THREE.InstancedMesh(BOX(1, 1, 1), MAT.gun, fit.length), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), D = 0.045;
  fit.forEach((F, i) => {
    const j = DRESS_KINDS.indexOf(F.k), u0 = (j % 3) / 3, u1 = u0 + 1 / 3, v1 = 1 - Math.floor(j / 3) / 2, v0 = v1 - 0.5, [nx, nz] = F.nI, o = D + 0.003, r = [nz, -nx]; // r: to your right as you face the fitting
    const c = (a, b) => [F.x + nx * o + r[0] * a * F.w / 2, F.y + b * F.h / 2, F.z + nz * o + r[1] * a * F.w / 2];
    [[-1, -1, u0, v0], [1, -1, u1, v0], [1, 1, u1, v1], [-1, -1, u0, v0], [1, 1, u1, v1], [-1, 1, u0, v1]].forEach(([a, b, uu, vv]) => { P.push(...c(a, b)); U.push(uu, vv); N.push(nx, 0, nz); });
    q.setFromAxisAngle(up, Math.atan2(nx, nz)); m4.compose(new THREE.Vector3(F.x + nx * D / 2, F.y, F.z + nz * D / 2), q, new THREE.Vector3(F.w + 0.06, F.h + 0.06, D)); im.setMatrixAt(i, m4);
  });
  im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); im.name = 'shell fitting backs'; K.root.add(im);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  mesh(g, deckShellDressMat(), 0, 0, 0, K.root).name = 'shell fittings';
  return fit;
}
