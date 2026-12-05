// USS Santa Fe · voids.js
// The tall rooms as real open spaces two or three decks high (Designer, Dec 2: "real open voids"): the sports hall (court on
// Deck 5, the running-track gallery on Deck 4), the fighter hangar (floor and fighters on Deck 6, the crane gallery on
// Deck 5), the main deflector (the generator on Deck 8 rising into the gallery on Deck 7; its base on Deck 9 is a room of
// its own, the plan's levels barely overlap there) and the warp core's lower shaft (the core rising from its base on
// Deck 9 through the access gallery on Deck 8).
// How: each level is the plan's own room on its own deck, with its own door off the corridor, registered with the room
// kit as a hero room (RK.hero), so it builds as you come near and shows while its door is open or you're inside. Only
// the deck you're on is ever shown (lift.js), so each level's room builds the WHOLE space, every level at its height
// (deckY), and you see the court below from the gallery and the gallery above from the court. Collision is the level's
// own: its walls, the railing round the opening on a gallery, the fittings on a floor. Each level is lit by the kit's
// light step (rkShade) with its own ceiling lights, then lifted into place.
// Upper floors have an opening (VOID hole, plan [m0, m1, x0, x1]) shrunk if need be to sit inside both levels'
// outlines; the slab between decks (STD.deck - room height) shows round it. Doors on the other levels draw as wall.
// Files share one global scope and load in order (see index.html); this one loads after fitout.js.
'use strict';

const VOIDS = [
  { key: 'sports', levels: [4, 5], ids: { 4: '4-sports', 5: '5-sports' }, holes: { 4: [35.6, 47.2, -12.4, 12.4] }, floor: { 4: 'plate', 5: 'plate' }, fill: (L, P) => vdSports(L, P) },
  { key: 'hangar', levels: [5, 6], ids: { 5: '5-hangar', 6: '6-hangar' }, holes: { 5: [54.6, 65.8, -8.3, 8.3] }, floor: { 5: 'plate', 6: 'plate' }, work: true, fill: (L, P) => vdHangar(L, P) },
  { key: 'deflector', levels: [7, 8], ids: { 7: '7-deflector', 8: '8-deflector' }, holes: { 7: [99.6, 103.4, -6.4, 6.4] }, floor: { 7: 'plate', 8: 'plate' }, work: true, fill: (L, P) => vdDeflector(L, P) },
  { key: 'core', levels: [8, 9], ids: { 8: '8-core', 9: '9-corebase' }, holes: { 8: [141.6, 150.4, -2.45, 2.45] }, floor: { 8: 'plate', 9: 'plate' }, work: true, fill: (L, P) => vdCore(L, P) },
];
const VOID_BY = {}; VOIDS.forEach((V) => V.levels.forEach((n) => { VOID_BY[V.ids[n]] = V; }));

const vdW = (m, x) => [x, m - 64]; // plan (m, x) to world (x, z)
function vdSpace(id) { const n = +id.split('-')[0], F = shipFloorPlan(n); return F.spaces.find((s) => s.id === id); }
function vdOutline(s) { const wp = rkInset(rkClean(s.poly.map(RK_W)), STD.inset); let a2 = 0; wp.forEach((p, k) => { const q = wp[(k + 1) % wp.length]; a2 += p[0] * q[1] - q[0] * p[1]; }); return { wp, sg: a2 > 0 ? 1 : -1 }; }
const vdBB = (wp) => wp.reduce((b, p) => [Math.min(b[0], p[0]), Math.max(b[1], p[0]), Math.min(b[2], p[1]), Math.max(b[3], p[1])], [1e9, -1e9, 1e9, -1e9]);
// the opening on level n's floor, in world [x0, x1, z0, z1], shrunk until its corners (with a margin) sit inside both outlines
function vdHole(V, n, wpA, wpB) {
  const h = V.holes[n]; if (!h) return null; const [M0, M1, X0, X1] = h, ins = (wp, x, z) => rkInPoly(wp, x, z) && [[0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3]].every(([a, b]) => rkInPoly(wp, x + a, z + b));
  // the largest rectangle that fits, trimming its depth (m) and its width (x) separately, each about the plan's middle
  let best = null, area = 0;
  for (let sm = 0; sm <= (M1 - M0) / 2 - 0.5; sm += 0.1) for (let sx = 0; sx <= (X1 - X0) / 2 - 0.5; sx += 0.2) {
    const m0 = M0 + sm, m1 = M1 - sm, x0 = X0 + sx, x1 = X1 - sx, a = (m1 - m0) * (x1 - x0); if (a <= area) continue;
    const c = [[m0, x0], [m0, x1], [m1, x0], [m1, x1]].map(([m, x]) => vdW(m, x)); if (c.every(([x, z]) => ins(wpA, x, z) && ins(wpB, x, z))) { best = [x0, x1, m0 - 64, m1 - 64]; area = a; } }
  return best;
}
// a flat with a rectangular hole (world [x0, x1, z0, z1]), facing up or down
function vdFlat(B, mat, P, hole, y, up, s) {
  if (!hole) return rkFlat(B, mat, P, y, up, s);
  const H = [[hole[0], hole[2]], [hole[1], hole[2]], [hole[1], hole[3]], [hole[0], hole[3]]], all = P.concat(H), D = rkBuf(B, mat);
  const tri = THREE.ShapeUtils.triangulateShape(P.map(([x, z]) => new THREE.Vector2(x, z)), [H.map(([x, z]) => new THREE.Vector2(x, z))]);
  tri.forEach(([a, b, c]) => { let t = [a, b, c]; const A = all[a], Bq = all[b], C = all[c], cr = (Bq[0] - A[0]) * (C[1] - A[1]) - (Bq[1] - A[1]) * (C[0] - A[0]); if ((cr < 0) !== (up > 0)) t = [a, c, b];
    t.forEach((k) => { D.p.push(all[k][0], y, all[k][1]); D.n.push(0, up, 0); D.u.push(all[k][0] / s, all[k][1] / s); }); });
}
const vdHoleEdges = (h) => [[[h[0], h[2]], [h[1], h[2]], [0, -1]], [[h[1], h[2]], [h[1], h[3]], [1, 0]], [[h[1], h[3]], [h[0], h[3]], [0, 1]], [[h[0], h[3]], [h[0], h[2]], [-1, 0]]]; // [a, b, outward normal into the hole's surround]
// a railing along a to b: stanchions with baseplates, a top rail, mid rail, safety glass, and toe-kick LED strip
function vdRail(B, a, b) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], ry = Math.atan2(u[0], u[1]), n = Math.max(1, Math.round(L / 1.6)), mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  for (let i = 0; i <= n; i++) {
    const t = i / n, px = a[0] + u[0] * L * t, pz = a[1] + u[1] * L * t;
    rkBox(B, 'gunDark', px, 0.53, pz, 0.06, 1.06, 0.06, ry);
    rkBox(B, 'steel', px, 0.02, pz, 0.13, 0.035, 0.13, ry);
    rkBox(B, 'chrome', px, 1.08, pz, 0.075, 0.025, 0.075, ry);
  }
  rkPlace(B, rkPiece(`vdrail:${L.toFixed(2)}`, () => [
    RKP(BOX(0.075, 0.05, L), 'chrome', 0, 1.06, 0),
    RKP(BOX(0.04, 0.04, L), 'steel', 0, 0.55, 0),
    RKP(BOX(0.09, 0.08, L), 'gunDark', 0, 0.04, 0),
    RKP(BOX(0.012, 0.82, L - 0.1), { mat: 'glass' }, 0, 0.56, 0),
    RKP(BOX(0.014, 0.018, L), 'amberLed', 0.048, 0.11, 0),
  ]), mid[0], 0, mid[1], ry);
}
// walls along an outline with openings (gaps: [x, z, width] world, door height 2.3), collision for the solid parts
function vdWallsGaps(B, wp, sg, mat, gaps, segs) {
  const H = STD.room.h; let uo = 0;
  wp.forEach((A, i) => { const Bp = wp[(i + 1) % wp.length], L = Math.hypot(Bp[0] - A[0], Bp[1] - A[1]); if (L < 1e-4) return; const u = [(Bp[0] - A[0]) / L, (Bp[1] - A[1]) / L], nI = [-u[1] * sg, u[0] * sg];
    const P = (t) => [A[0] + u[0] * t, A[1] + u[1] * t], cuts = gaps.map(([x, z, w]) => { const t = (x - A[0]) * u[0] + (z - A[1]) * u[1], off = Math.abs((x - A[0]) * u[1] - (z - A[1]) * u[0]); return off < 0.3 && t > -w / 2 && t < L + w / 2 ? [Math.max(0, t - w / 2), Math.min(L, t + w / 2)] : null; }).filter(Boolean).sort((a, b) => a[0] - b[0]);
    let t = 0; cuts.forEach(([c0, c1]) => { if (c0 > t) { rkQuad(B, mat, P(t), P(c0), 0, H, nI, uo + t, H); segs.push([...P(t), ...P(c0), 0.2]); } rkQuad(B, mat, P(c0), P(c1), 2.3, H, nI, uo + c0, H); t = Math.max(t, c1); });
    if (t < L) { rkQuad(B, mat, P(t), Bp, 0, H, nI, uo + t, H); segs.push([...P(t), ...Bp, 0.2]); } uo += L; });
}
// ceiling light coffers on a grid over the outline, not over the hole below them (lights: for the light step)
function vdLights(B, wp, bb, H, hole, lights, k) {
  for (let x = bb[0] + 2; x < bb[1] - 1; x += 3.6) for (let z = bb[2] + 2; z < bb[3] - 1; z += 3.6) {
    if (!rkInPoly(wp, x, z) || !rkInPoly(wp, x + 0.8, z) || !rkInPoly(wp, x - 0.8, z)) continue; if (hole && x > hole[0] - 0.6 && x < hole[1] + 0.6 && z > hole[2] - 0.6 && z < hole[3] + 0.6) continue;
    rkBox(B, 'gunDark', x, H - 0.015, z, 1.56, 0.036, 0.64, 0);
    rkBox(B, 'steel', x, H - 0.022, z, 1.46, 0.028, 0.56, 0);
    rkBox(B, 'glow', x, H - 0.028, z, 1.38, 0.022, 0.48, 0);
    lights.push([x, z, k || 1]); }
}
// subtle architectural wall pilasters along long uninterrupted outer walls of tall voids
function vdPilasters(B, wp, sg, H, doorPos) {
  wp.forEach((A, i) => {
    const Bp = wp[(i + 1) % wp.length], L = Math.hypot(Bp[0] - A[0], Bp[1] - A[1]);
    if (L < 4.6) return;
    const u = [(Bp[0] - A[0]) / L, (Bp[1] - A[1]) / L], nI = [-u[1] * sg, u[0] * sg], ry = Math.atan2(nI[0], nI[1]);
    const n = Math.floor(L / 4.2);
    for (let j = 1; j < n; j++) {
      const t = L * j / n, px = A[0] + u[0] * t, pz = A[1] + u[1] * t;
      if (doorPos && Math.hypot(px - doorPos[0], pz - doorPos[1]) < 1.8) continue;
      rkBox(B, 'gunDark', px + nI[0] * 0.035, H / 2, pz + nI[1] * 0.035, 0.14, H - 0.08, 0.07, ry);
      rkBox(B, 'steel', px + nI[0] * 0.072, H / 2, pz + nI[1] * 0.072, 0.025, H - 0.24, 0.012, ry);
    }
  });
}

// ---------- the build: every level of the space, lit level by level, lifted to its height ----------
function vdBuild(R, Bk, M) { return vdMake(VOID_BY[R.s.id], R.n, R, M, {}); }
// here: the deck the room is on (its levels are placed relative to it), with R its kit room; or here null and opts.fixed:
// built once at the decks' true heights (main engineering's shared group), every level's collision into opts.segs(n) and
// opts.obs(n), its openings at opts.gaps[n] ([[m, x, width], ...])
function vdMake(V, here, R, M, opts) {
  const H = STD.room.h, SL = STD.deck, levels = V.levels.slice().sort((a, b) => a - b), top = levels[0], fixed = !R;
  const info = {}; levels.forEach((n) => { const s = n === here && R ? R.s : (V.space ? V.space(n) : vdSpace(V.ids[n])), o = n === here && R ? { wp: R.wp, sg: R.sg } : vdOutline(s); info[n] = { s, wp: o.wp, sg: o.sg, bb: vdBB(o.wp) }; });
  levels.forEach((n, i) => { const below = levels[i + 1]; info[n].hole = below ? vdHole(V, n, info[n].wp, info[below].wp) : null; info[n].above = i > 0 ? info[levels[i - 1]].hole : null; });
  if (R) R.vdHole = info[here].hole; // (the opening actually cut on this level, world [x0, x1, z0, z1], for the checks)
  const wallM = V.work ? M.work : M.live, out = new Map();
  levels.forEach((n) => {
    const I = info[n], own = fixed || n === here, B = new Map(), dy = fixed ? deckY(n) : deckY(n) - deckY(here);
    const RL = fixed ? { n, s: I.s, wp: I.wp, sg: I.sg, bb: I.bb, segs: opts.segs(n), obs: opts.obs(n) } : own ? R : { n, s: I.s, wp: I.wp, sg: I.sg, bb: I.bb, dW: [1e6, 1e6], uo: 0, segs: [], obs: [] };
    RL.lights = []; RL.rects = []; RL.bb = RL.bb || I.bb;
    // walls: the kit's (the door, collision) up to the room height, then on up to the next floor where a level is above
    if (fixed) vdWallsGaps(B, I.wp, I.sg, wallM, (opts.gaps[n] || []).map(([m, x, w]) => [...vdW(m, x), w]), RL.segs); else rkWalls(RL, B, wallM);
    if (n !== top) I.wp.forEach((A, k) => { const Bp = I.wp[(k + 1) % I.wp.length], L = Math.hypot(Bp[0] - A[0], Bp[1] - A[1]); if (L < 1e-4) return; const u = [(Bp[0] - A[0]) / L, (Bp[1] - A[1]) / L]; rkQuad(B, wallM, A, Bp, H, SL, [-u[1] * I.sg, u[0] * I.sg], 0, H); });
    vdPilasters(B, I.wp, I.sg, n !== top ? SL : H, RL.dW);
    // floor (with the opening down, on an upper level), the ceiling (with the opening up, below an upper level)
    vdFlat(B, V.floor[n] || 'plate', I.wp, I.hole, 0.003, 1, 1.2);
    if (n === top) rkFlat(B, 'ceil', I.wp, H, -1, 1.2);
    else {
      vdFlat(B, 'ceil', I.wp, I.above, H, -1, 1.2);
      // slab edge around the void opening + architectural gunmetal fascia moldings & warm recessed edge strip
      vdHoleEdges(I.above).forEach(([a, b, nn]) => {
        rkQuad(B, wallM, a, b, H, SL, [-nn[0], -nn[1]], 0, H);
        const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ry = Math.atan2(b[0] - a[0], b[1] - a[1]), mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
        rkBox(B, 'gunDark', mx - nn[0] * 0.03, H + 0.035, mz - nn[1] * 0.03, 0.06, 0.07, L + 0.04, ry);
        rkBox(B, 'gunDark', mx - nn[0] * 0.03, SL - 0.035, mz - nn[1] * 0.03, 0.06, 0.07, L + 0.04, ry);
        rkBox(B, V.work ? 'amberLed' : 'glowWarm', mx - nn[0] * 0.045, (H + SL) / 2, mz - nn[1] * 0.045, 0.016, 0.026, L - 0.12, ry);
      });
    }
    // the railing round the opening, and its collision on this level
    if (I.hole) vdHoleEdges(I.hole).forEach(([a, b]) => { vdRail(B, a, b); if (own) RL.segs.push([a[0], a[1], b[0], b[1], 0.12]); });
    vdLights(B, I.wp, I.bb, H, I.above, RL.lights, 1.1);
    // under an opening, the light comes down from the ceiling over it (a deck or two up: counted a little stronger)
    if (I.above) for (let x = I.above[0] + 1.2; x < I.above[1] - 0.6; x += 3.0) for (let z = I.above[2] + 1.2; z < I.above[3] - 0.6; z += 3.0) RL.lights.push([x, z, 1.25]);
    // what stands on this level (plan-placed fittings; collision only on your own level)
    if (V.fill) V.fill(n, { B, R: RL, own, hole: I.hole, above: I.above, wp: I.wp, bb: I.bb, dy, H, SL, levels, here, info });
    rkShade(RL, B, M);
    B.forEach((D, key) => { const T = out.get(key) || out.set(key, { p: [], n: [], u: [], c: D.c ? [] : null }).get(key);
      for (let i = 0; i < D.p.length; i += 3) T.p.push(D.p[i], D.p[i + 1] + dy, D.p[i + 2]); for (let i = 0; i < D.n.length; i++) T.n.push(D.n[i]); for (let i = 0; i < D.u.length; i++) T.u.push(D.u[i]);
      if (T.c) { if (D.c) for (let i = 0; i < D.c.length; i++) T.c.push(D.c[i]); else for (let i = 0; i < D.p.length; i++) T.c.push(0.6); } });
  });
  // our own meshes, one per material, with the deck's baked light as the kit's rooms have it (bakeFor 'pr'; inside main
  // engineering's probe grid the core's shaft gets the even fallback instead: Deck 8's lightOut boxes, eng.js)
  const meshes = [], bk = BAKE.decks[fixed ? 6 : here], lit = bk && bk.ok;
  out.forEach((D, key) => { if (!D.p.length) return; const mat = typeof key === 'string' ? (key === 'fit' ? M.fit : key === 'glass' ? M.glass : M[key]) : key; if (!mat) return;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(D.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(D.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(D.u, 2));
    if (D.c) g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(D.c), 3)); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, lit && mat.isMeshStandardMaterial ? bakeFor(mat, 'pr') : mat); m.name = 'void ' + V.key + ' ' + (mat.name || key); m.userData.noBatch = true; if (mat.transparent) m.renderOrder = 1; meshes.push(m); });
  return meshes;
}
VOIDS.forEach((V) => V.levels.forEach((n) => { RK.hero[V.ids[n]] = vdBuild; }));

// ---------- what stands in each space ----------
const vdPut = (P, piece, m, x, ry, y, obs) => { const [wx, wz] = vdW(m, x); if (!rkInPoly(P.wp, wx, wz)) return; rkPlace(P.B, piece, wx, y || 0, wz, ry || 0); if (P.own && obs) obs.forEach((o) => P.R.obs.push({ x: wx + (o[0] || 0), z: wz + (o[1] || 0), r: o[2] })); if (obs && P.R.rects) P.R.rects.push([wx, wz, 1, 0, 0, 1, 0.6, 0.6]); };
// shared Starfleet LCARS engineering/tactical console (animated atlas screen + sloped touch deck, zero extra draw calls)
const vdConsole = (key, rg, led) => rkPiece(key, () => [
  RKP(BOX(1.36, 0.10, 0.56), 'gunDark', 0, 0.05, -0.02),
  RKP(BOX(1.42, 0.84, 0.60), 'cab', 0, 0.52, 0),
  RKP(BOX(1.46, 0.06, 0.72), 'gunDark', 0, 0.97, 0.05),
  RKP(BOX(0.05, 0.62, 0.24), 'steel', -0.68, 1.30, -0.22),
  RKP(BOX(0.05, 0.62, 0.24), 'steel', 0.68, 1.30, -0.22),
  RKP(BOX(1.32, 0.56, 0.06), 'gunDark', 0, 1.32, -0.26, { rx: -0.14 }),
  RKP(new THREE.PlaneGeometry(1.22, 0.46), { rg: rg || 'sys', proj: 'uv' }, 0, 1.33, -0.224, { rx: -0.14 }),
  RKP(new THREE.PlaneGeometry(1.18, 0.34), { rg: 'screen', proj: 'uv' }, 0, 1.015, 0.12, { rx: -Math.PI / 2 + 0.22 }),
  RKP(BOX(1.24, 0.024, 0.016), led || 'amberLed', 0, 0.94, 0.39),
  RKP(BOX(1.22, 0.02, 0.012), led || 'amberLed', 0, 1.59, -0.20),
]);
// the sports hall: a court on Deck 5 (wood, full markings, hoops, scoreboard, bleachers); gallery on Deck 4 (track & benches)
function vdSports(L, P) {
  if (L === 5) {
    const cm = 41.2, cx = 0, Lc = 24, Wc = 11.6; // the court: along x, its middle at m 41.2
    vdPut(P, rkPiece('vdcourt', () => {
      const Q = [
        RKP(BOX(Wc + 1.4, 0.008, Lc + 1.8), 'navy', 0, 0.006, 0),
        RKP(BOX(Wc + 0.9, 0.01, Lc + 1.2), 'woodLight', 0, 0.009, 0),
      ], ln = (w, d, x, z) => Q.push(RKP(BOX(w, 0.004, d), 'sheet', x, 0.017, z));
      ln(Wc, 0.06, 0, -Lc / 2); ln(Wc, 0.06, 0, Lc / 2); ln(0.06, Lc, -Wc / 2, 0); ln(0.06, Lc, Wc / 2, 0); ln(Wc, 0.06, 0, 0);
      // center jump circle (outer & inner ring)
      for (let i = 0; i < 40; i++) { const a = i / 40 * Math.PI * 2; Q.push(RKP(BOX(0.06, 0.004, 0.3), 'sheet', Math.sin(a) * 1.8, 0.017, Math.cos(a) * 1.8, { ry: a + Math.PI / 2 })); }
      for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2; Q.push(RKP(BOX(0.05, 0.004, 0.22), 'peach', Math.sin(a) * 0.65, 0.017, Math.cos(a) * 0.65, { ry: a + Math.PI / 2 })); }
      // painted keys, free-throw circles, and 3-point arcs at both ends
      [-1, 1].forEach((sz) => {
        const kz = sz * (Lc / 2 - 2.9), ftz = sz * (Lc / 2 - 5.8), hz = sz * (Lc / 2 - 1.25);
        Q.push(RKP(BOX(4.9, 0.005, 5.8), 'dcRed', 0, 0.013, kz), RKP(BOX(4.9, 0.004, 0.06), 'sheet', 0, 0.017, ftz));
        ln(0.06, 5.8, -2.45, kz); ln(0.06, 5.8, 2.45, kz);
        for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; Q.push(RKP(BOX(0.05, 0.004, 0.26), 'sheet', Math.sin(a) * 1.6, 0.017, ftz + Math.cos(a) * 1.6, { ry: a + Math.PI / 2 })); }
        for (let i = 0; i <= 24; i++) {
          const a = -1.18 + (2.36 * i / 24), px = Math.sin(a) * 5.0, pz = hz - sz * Math.cos(a) * 5.0;
          if (Math.abs(px) < Wc / 2 - 0.35) Q.push(RKP(BOX(0.06, 0.004, 0.42), 'sheet', px, 0.017, pz, { ry: sz > 0 ? Math.PI / 2 - a : a + Math.PI / 2 }));
        }
      });
      return Q;
    }), cm, cx, Math.PI / 2);
    // hoops at the court's ends (x = ±12.6): padded post, arm, framed acrylic backboard, rim & net ring
    [-1, 1].forEach((sx) => vdPut(P, rkPiece('vdhoop', () => [
      RKP(BOX(0.26, 3.0, 0.26), 'gunDark', 0, 1.5, -1.2),
      RKP(BOX(0.32, 1.7, 0.32), 'navy', 0, 0.9, -1.2),
      RKP(BOX(0.12, 0.12, 1.2), 'gunDark', 0, 3.0, -0.6),
      RKP(BOX(1.84, 1.09, 0.04), 'steel', 0, 3.3, 0.0),
      RKP(BOX(1.76, 1.01, 0.03), { mat: 'glass' }, 0, 3.3, 0.02),
      RKP(BOX(0.62, 0.46, 0.04), 'dcRed', 0, 3.2, 0.026),
      RKP(new THREE.TorusGeometry(0.23, 0.018, 6, 20).rotateX(Math.PI / 2), 'peach', 0, 3.05, 0.3),
      RKP(new THREE.CylinderGeometry(0.22, 0.14, 0.38, 12, 1, true), { mat: 'glass' }, 0, 2.86, 0.3),
      RKP(BOX(0.84, 0.32, 0.04), 'black', 0, 0.35, -1.2),
    ]), 41.2, sx * 12.9, sx > 0 ? -Math.PI / 2 : Math.PI / 2, 0, [[sx * 1.2, 0, 0.3]]));
    // elevated court LCARS scoreboard mounted above the forward spectator gallery fascia
    vdPut(P, rkPiece('vdscore', () => [
      RKP(BOX(3.4, 1.15, 0.14), 'gunDark', 0, 0, 0),
      RKP(BOX(3.3, 0.04, 0.16), 'amberLed', 0, 0.54, 0.01),
      RKP(BOX(3.3, 0.04, 0.16), 'amberLed', 0, -0.54, 0.01),
      RKP(new THREE.PlaneGeometry(3.15, 0.94), { rg: 'chartScr', proj: 'uv' }, 0, 0, 0.075),
    ]), 35.6, 0, 0, STD.room.h + 0.55);
    // tiered seats along the forward wall (m 33.3 - 35.2), three steps
    for (let x = -12.5; x <= 12.5; x += 5.0) vdPut(P, rkPiece('vdbleach', () => { const Q = []; [0, 1, 2].forEach((r) => { Q.push(RKP(BOX(4.8, 0.4 * (r + 1), 0.62), 'gun', 0, 0.2 * (r + 1), -0.62 * r), RKP(BOX(4.8, 0.06, 0.4), 'navy', 0, 0.4 * (r + 1) + 0.03, -0.62 * r + 0.08)); }); return Q; }),
      35.6, x, 0, 0, [[-1.8, -0.6, 0.9], [-0.6, -0.6, 0.9], [0.6, -0.6, 0.9], [1.8, -0.6, 0.9]]);
  } else {
    // the running track on the gallery: a rubber band round the opening with lane lines; warm benches by the walls
    const h = P.hole; if (!h) return; const pad = 0.15, wb = P.bb;
    [[wb[0] + 0.25, h[0] - pad, wb[2] + 0.25, wb[3] - 0.25], [h[1] + pad, wb[1] - 0.25, wb[2] + 0.25, wb[3] - 0.25], [h[0] - pad, h[1] + pad, wb[2] + 0.25, h[2] - pad], [h[0] - pad, h[1] + pad, h[3] + pad, wb[3] - 0.25]].forEach(([x0, x1, z0, z1]) => {
      if (x1 - x0 < 0.3 || z1 - z0 < 0.3) return; rkBox(P.B, 'dcRed', (x0 + x1) / 2, 0.006, (z0 + z1) / 2, x1 - x0, 0.006, z1 - z0, 0); });
    [0.75, 1.5].forEach((d) => { const r = [h[0] - d, h[1] + d, h[2] - d, h[3] + d]; vdHoleEdges(r).forEach(([a, b]) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; rkBox(P.B, 'sheet', mid[0], 0.011, mid[1], 0.05, 0.004, L, Math.atan2(b[0] - a[0], b[1] - a[1])); }); });
    // spectator / stretch benches tucked against fore wall of gallery
    [-7.5, 0, 7.5].forEach((x) => vdPut(P, rkPiece('vdbench', () => [
      RKP(BOX(1.8, 0.06, 0.42), 'woodLight', 0, 0.45, 0),
      RKP(BOX(0.08, 0.42, 0.36), 'gunDark', -0.72, 0.21, 0),
      RKP(BOX(0.08, 0.42, 0.36), 'gunDark', 0.72, 0.21, 0),
    ]), 33.4, x, 0, 0, [[-0.6, 0, 0.35], [0.6, 0, 0.35]]));
  }
}
// the fighter hangar: four fighters on cradles over the belly doors on Deck 6, a hazard-striped floor; on Deck 5 the crane
// gallery: two gantry beams across the opening with hoists, tool racks and flight-ops consoles
const vdFighter = () => rkPiece('vdfighter', () => { const Q = [];
  Q.push(
    RKP(new THREE.CylinderGeometry(0.55, 0.75, 6.0, 12).rotateX(Math.PI / 2).scale(1, 0.62, 1), 'panelGrey', 0, 1.45, 0),
    RKP(new THREE.ConeGeometry(0.55, 1.65, 12).rotateX(Math.PI / 2).scale(1, 0.62, 1), 'panelGrey', 0, 1.45, 3.82),
    RKP(new THREE.ConeGeometry(0.24, 0.65, 10).rotateX(Math.PI / 2).scale(1, 0.62, 1), 'gunDark', 0, 1.45, 4.45),
    // dorsal spine fairing & canopy with cockpit bow frame
    RKP(BOX(0.46, 0.24, 2.8), 'gun', 0, 1.82, -0.6),
    RKP(new THREE.SphereGeometry(0.5, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.8, 0.55, 1.7), 'bottle', 0, 1.75, 1.6),
    RKP(BOX(0.76, 0.05, 0.08), 'gunDark', 0, 1.94, 1.75),
    // swept delta wing & Starfleet livery striping
    RKP(BOX(4.8, 0.12, 2.2), 'panelGrey', 0, 1.35, -0.8),
    RKP(BOX(1.1, 0.08, 1.45), 'navy', 0, 1.42, -0.9),
    RKP(BOX(4.5, 0.03, 0.22), 'dcRed', 0, 1.42, -0.2),
    // canted wingtip stabilizer fins & wingtip nav lights
    RKP(BOX(0.08, 0.68, 1.35), 'panelGrey', -2.4, 1.62, -1.0, { rz: 0.22 }),
    RKP(BOX(0.08, 0.68, 1.35), 'panelGrey', 2.4, 1.62, -1.0, { rz: -0.22 }),
    RKP(BOX(0.1, 1.05, 1.25), 'panelGrey', 0, 2.12, -2.3),
    RKP(BOX(0.12, 0.26, 0.9), 'dcRed', 0, 2.42, -2.4),
    // twin under-wing tactical pulse emitters
    RKP(CYL(0.06, 0.07, 1.5, 8).rotateX(Math.PI / 2), 'gunDark', -1.25, 1.24, 0.5),
    RKP(CYL(0.06, 0.07, 1.5, 8).rotateX(Math.PI / 2), 'gunDark', 1.25, 1.24, 0.5),
    RKP(CYL(0.04, 0.04, 0.18, 8).rotateX(Math.PI / 2), 'amberLed', -1.25, 1.24, 1.28),
    RKP(CYL(0.04, 0.04, 0.18, 8).rotateX(Math.PI / 2), 'amberLed', 1.25, 1.24, 1.28),
    // twin impulse drives + glowing blue-white intake nacelles
    RKP(CYL(0.32, 0.36, 0.55, 12).rotateX(Math.PI / 2), 'gunDark', -0.55, 1.4, -3.1),
    RKP(CYL(0.32, 0.36, 0.55, 12).rotateX(Math.PI / 2), 'gunDark', 0.55, 1.4, -3.1),
    RKP(CYL(0.24, 0.24, 0.02, 12).rotateX(Math.PI / 2), 'glowWarm', -0.55, 1.4, -3.38),
    RKP(CYL(0.24, 0.24, 0.02, 12).rotateX(Math.PI / 2), 'glowWarm', 0.55, 1.4, -3.38),
    RKP(BOX(0.18, 0.14, 0.06), 'glowCool', -0.95, 1.38, 0.34),
    RKP(BOX(0.18, 0.14, 0.06), 'glowCool', 0.95, 1.38, 0.34),
    RKP(BOX(0.05, 0.03, 1.6), 'redLed', -2.44, 1.36, -0.8),
    RKP(BOX(0.05, 0.03, 1.6), 'greenLed', 2.44, 1.36, -0.8));
  // the cradle: a low frame with two struts up to the belly
  Q.push(RKP(BOX(2.6, 0.2, 5.0), 'gunDark', 0, 0.1, 0), RKP(BOX(2.4, 0.04, 4.8), 'hazard', 0, 0.21, 0)); [-1.6, 1.6].forEach((z) => Q.push(RKP(BOX(0.3, 0.9, 0.3), 'gun', 0, 0.65, z)));
  return Q; });
function vdHangar(L, P) {
  if (L === 6) {
    const pos = [[57.3, -4.1], [57.3, 4.1], [63.2, -4.1], [63.2, 4.1]];
    pos.forEach(([m, x]) => { vdPut(P, rkPiece('vdbelly', () => [RKP(BOX(3.4, 0.006, 6.6), 'black', 0, 0.006, 0), RKP(BOX(3.6, 0.008, 0.12), 'hazard', 0, 0.008, -3.3), RKP(BOX(3.6, 0.008, 0.12), 'hazard', 0, 0.008, 3.3),
      RKP(BOX(0.12, 0.008, 6.7), 'hazard', -1.75, 0.008, 0), RKP(BOX(0.12, 0.008, 6.7), 'hazard', 1.75, 0.008, 0)]), m, x, Math.PI / 2);
      vdPut(P, vdFighter(), m, x, Math.PI / 2 * (x < 0 ? 1 : 1), 0, [[0, -2.0, 0.9], [0, 0, 1.2], [0, 2.0, 0.9], [-2.4, 0, 0.8], [2.4, 0, 0.8], [3.8, 0, 0.5]]); });
    // deck guidance lead-in lights down the central hangar aisle
    for (let m = 55.2; m <= 65.2; m += 2.0) vdPut(P, rkPiece('vdguide', () => [RKP(BOX(0.08, 0.012, 0.55), 'amberLed', -0.45, 0.008, 0), RKP(BOX(0.08, 0.012, 0.55), 'amberLed', 0.45, 0.008, 0)]), m, 0, 0);
    // carts and a fuel bowser along the forward wall
    [[53.4, -6], [53.4, 6]].forEach(([m, x]) => vdPut(P, rkPiece('vdcart', () => [RKP(BOX(1.6, 0.6, 1.0), 'hazard', 0, 0.45, 0), RKP(BOX(1.4, 0.5, 0.8), 'gunDark', 0, 1.0, 0), ...[[-0.6, -0.4], [0.6, -0.4], [-0.6, 0.4], [0.6, 0.4]].map(([a, b]) => RKP(CYL(0.15, 0.15, 0.1, 10).rotateZ(Math.PI / 2), 'rubber', a, 0.15, b))]), m, x, 0, 0, [[0, 0, 0.8]]));
  } else {
    // gantry beams across the opening (along x), each with a hoist, warning beacons, and cable down into the hangar
    const h = P.hole; if (!h) return;
    [57.3, 63.2].forEach((m) => { const z = m - 64, len = P.bb[1] - P.bb[0] - 0.2, cxw = (P.bb[0] + P.bb[1]) / 2;
      rkPlace(P.B, rkPiece(`vdgantry:${len.toFixed(1)}`, () => { const Q = [RKP(BOX(len, 0.4, 0.3), 'hazard', 0, P.H - 0.25, 0), RKP(BOX(len, 0.06, 0.5), 'gunDark', 0, P.H - 0.47, 0)];
        [-3.8, 3.6].forEach((x) => Q.push(RKP(BOX(0.84, 0.5, 0.72), 'gun', x, P.H - 0.75, 0), RKP(BOX(0.12, 0.08, 0.12), 'amberLed', x, P.H - 0.98, 0.34), RKP(BOX(0.12, 0.08, 0.12), 'redLed', x, P.H - 0.98, -0.34), RKP(CYL(0.022, 0.022, 3.4, 6), 'steel', x, P.H - 2.7, 0), RKP(BOX(0.32, 0.26, 0.32), 'hazard', x, P.H - 4.5, 0)));
        return Q; }), cxw, 0, z, 0); });
    // tool racks & flight-ops LCARS consoles along the forward gallery wall
    for (const x of [-8.4, 8.4]) { vdPut(P, rkPiece('vdtools', () => [RKP(BOX(1.6, 1.9, 0.08), 'workPanel', 0, 1.1, -0.2), RKP(BOX(1.6, 0.8, 0.45), 'gunDark', 0, 0.4, 0), ...[0, 1, 2, 3, 4].map((i) => RKP(BOX(0.04, 0.4, 0.04), 'steel', -0.6 + i * 0.3, 1.4, -0.14))]), 52.75, x, Math.PI, 0, [[0, 0, 0.35]]); }
    for (const x of [-3.6, 3.6]) vdPut(P, vdConsole('vdcon_f', 'chartScr', 'amberLed'), 53.0, x, 0, 0, [[0, 0, 0.6]]);
  }
}
// the main deflector's generator: twin columns rising from Deck 8 through the opening, ringed with field coils & busbars,
// joined by a glowing emitter bridge at the gallery's level; LCARS consoles round the walls on both levels
function vdDeflector(L, P) {
  if (L === 8) {
    const A = P.above, mz = A ? (A[2] + A[3]) / 2 + 64 : 101.5, hw = A ? (A[1] - A[0]) / 2 : 4.6, gx = Math.max(1.3, Math.min(3.6, hw - 1.25)); // (the columns stand inside the opening above)
    [-gx, gx].forEach((x) => vdPut(P, rkPiece('vdgen', () => { const h = STD.deck + STD.room.h, Q = [RKP(CYL(1.08, 1.18, 0.42, 20), 'gunDark', 0, 0.21, 0), RKP(CYL(1.12, 1.12, 0.06, 20), 'bronze', 0, 0.44, 0), RKP(CYL(0.85, 0.85, h - 0.42, 20), 'gun', 0, 0.21 + (h - 0.42) / 2, 0)];
      for (let y = 0.9; y < h - 0.4; y += 0.7) Q.push(RKP(CYL(0.96, 0.96, 0.16, 20), 'glowCool', 0, y, 0), RKP(CYL(0.99, 0.99, 0.06, 20), 'bronze', 0, y + 0.13, 0));
      [0, 1, 2, 3].forEach((i) => { const a = i * Math.PI / 2 + Math.PI / 4; Q.push(RKP(BOX(0.11, h - 0.5, 0.11), 'steel', Math.sin(a) * 0.96, h / 2, Math.cos(a) * 0.96)); });
      Q.push(RKP(CYL(1.02, 0.92, 0.3, 20), 'gunDark', 0, h - 0.15, 0)); return Q; }), mz, x, 0, 0, [[0, 0, 1.05]]));
    vdPut(P, rkPiece(`vdgenbeam:${gx.toFixed(2)}`, () => [
      RKP(BOX(gx * 2, 0.52, 0.62), 'gunDark', 0, STD.deck + 1.7, 0),
      RKP(BOX(gx * 2 - 0.4, 0.09, 0.04), 'glowCool', 0, STD.deck + 1.7, 0.32),
      RKP(BOX(gx * 2 - 0.4, 0.09, 0.04), 'glowCool', 0, STD.deck + 1.7, -0.32),
      RKP(CYL(0.54, 0.54, 0.74, 18).rotateX(Math.PI / 2), 'glowCool', 0, STD.deck + 1.7, 0),
      RKP(new THREE.TorusGeometry(0.66, 0.05, 8, 24), 'bronze', 0, STD.deck + 1.7, 0.36),
      RKP(new THREE.TorusGeometry(0.66, 0.05, 8, 24), 'bronze', 0, STD.deck + 1.7, -0.36),
    ]), mz, 0, 0, 0);
    [[99.5, -6.6, 0], [99.5, 6.6, 0]].forEach(([m, x, ry]) => vdPut(P, vdConsole('vdcon', 'sys', 'blueLed'), m, x, ry, 0, [[0, 0, 0.6]]));
  } else {
    // Deck 7's gallery: LCARS consoles along the forward wall
    [-2.4, 2.4].forEach((x) => vdPut(P, vdConsole('vdcon', 'sys', 'blueLed'), 97.0, x, 0, 0, [[0, 0, 0.6]]));
  }
}
// the warp core's lower shaft: the column from its base on Deck 9 up through the access gallery on Deck 8 (and on up
// into main engineering's pit); injector housings round its foot, the antimatter feed; LCARS consoles on the gallery
function vdCore(L, P) {
  if (L === 9) {
    vdPut(P, rkPiece('vdcorecol', () => { const h = STD.deck + STD.room.h, Q = [RKP(CYL(1.52, 1.62, 0.6, 24), 'gunDark', 0, 0.3, 0), RKP(CYL(1.56, 1.56, 0.08, 24), 'bronze', 0, 0.62, 0), RKP(CYL(1.05, 1.05, h - 0.6, 24), 'binBlue', 0, 0.6 + (h - 0.6) / 2, 0)];
      for (let y = 1.0; y < h; y += 0.8) Q.push(RKP(CYL(1.18, 1.18, 0.2, 24), 'gunDark', 0, y, 0), RKP(CYL(1.20, 1.20, 0.04, 24), 'steel', 0, y + 0.11, 0), RKP(CYL(1.09, 1.09, 0.19, 24), 'glowCool', 0, y + 0.4, 0));
      [0, 1, 2, 3].forEach((i) => { const a = i * Math.PI / 2 + Math.PI / 4; Q.push(RKP(BOX(0.26, h - 0.6, 0.26), 'gun', Math.sin(a) * 1.3, 0.6 + (h - 0.6) / 2, Math.cos(a) * 1.3), RKP(BOX(0.05, h - 0.8, 0.05), 'glowCool', Math.sin(a) * 1.17, 0.6 + (h - 0.6) / 2, Math.cos(a) * 1.17)); });
      return Q; }), 146, 0, 0, 0, [[0, 0, 1.65]]);
    // injector housings fore and aft of the column, the antimatter feed with plasma conduit to starboard
    [[143.2, 3.4], [148.8, 3.4]].forEach(([m, x]) => vdPut(P, rkPiece('vdinj', () => [RKP(BOX(2.0, 1.4, 1.0), 'gun', 0, 0.7, 0), RKP(BOX(2.04, 0.08, 1.04), 'gunDark', 0, 1.42, 0), RKP(BOX(1.6, 0.12, 0.03), 'glowCool', 0, 1.1, 0.51), RKP(BOX(1.6, 0.05, 0.03), 'amberLed', 0, 0.3, 0.51)]), m, x, 0, 0, [[-0.6, 0, 0.55], [0.6, 0, 0.55]]));
    vdPut(P, rkPiece('vdfeed', () => [RKP(BOX(1.4, 2.4, 2.4), 'gunDark', 0, 1.2, 0), RKP(BOX(0.04, 0.12, 2.0), 'hazard', 0.72, 2.0, 0), RKP(CYL(0.22, 0.22, 3.8, 12).rotateZ(Math.PI / 2), 'steel', -2.4, 1.6, 0), RKP(BOX(3.4, 0.06, 0.06), 'glowCool', -2.4, 1.84, 0), RKP(CYL(0.16, 0.16, 3.8, 10).rotateZ(Math.PI / 2), 'gunDark', -2.4, 0.95, 0)]), 146, 5.9, 0, 0, [[0, 0, 1.2]]);
  } else {
    // Deck 8's gallery: LCARS core monitoring consoles along the long walls fore and aft of the opening
    [[136, -3.6, Math.PI / 2], [136, 3.6, -Math.PI / 2], [156, -3.6, Math.PI / 2], [156, 3.6, -Math.PI / 2], [161, -3.6, Math.PI / 2], [161, 3.6, -Math.PI / 2]].forEach(([m, x, ry]) =>
      vdPut(P, vdConsole('vdcon2', 'sys', 'glowCool'), m, x, ry, 0, [[0, 0, 0.6]]));
  }
}

// ---------- main engineering's aft spaces (Decks 5 and 6): built once into its shared group (Decks 5-8 show it) ----------
// Deck 5: the aft engineering passage from the upper gallery's aft wall to the impulse room's gallery; Deck 6: the fusion
// plant through an opening in main engineering's aft wall, and on through it to the impulse room's floor. The openings in
// engineering's own walls are cut in eng.js (engDeck). Their light: the painted light only, as the voids above.
const vdPlanSpace = (n, name) => shipFloorPlan(n).spaces.find((s) => s.n === name);
const VD_ENG = [
  { key: 'aftpass', levels: [5], space: () => vdPlanSpace(5, 'Aft engineering passage'), holes: {}, floor: { 5: 'plate' }, work: true, gaps: { 5: [[156, 0, 2.0], [186, 0, 2.0]] }, label: 'Aft engineering passage' },
  { key: 'fusion', levels: [6], ids: { 6: '6-fusion' }, holes: {}, floor: { 6: 'plate' }, work: true, gaps: { 6: [[166.05, 0, 1.2], [186.05, 0, 1.2]] }, fill: (L, P) => vdFusion(L, P), label: 'Fusion plant' },
  { key: 'impulse', levels: [5, 6], ids: { 5: '5-impulse', 6: '6-impulse' }, holes: { 5: [188.4, 193.6, -8.2, 8.2] }, floor: { 5: 'plate', 6: 'plate' }, work: true,
    gaps: { 5: [[186.1, 0, 2.0]], 6: [[186.05, 0, 1.2]] }, fill: (L, P) => vdImpulse(L, P), labels: { 5: 'Impulse engines', 6: 'Impulse engines, lower level' } },
];
const VD_ENGB = { built: false, g: null };
function vdEngBuild() {
  if (VD_ENGB.built || typeof ENG === 'undefined') return; VD_ENGB.built = true; const t0 = performance.now(), M = rkMats(), G = VD_ENGB.g = new THREE.Group(); G.name = 'engineering aft spaces'; G.userData.noBatch = true; ENGROOT.add(G);
  VD_ENG.forEach((V) => { vdMake(V, null, null, M, { gaps: V.gaps, segs: (n) => ENG.segs[n], obs: (n) => ENG.obs[n] }).forEach((m) => G.add(m));
    V.levels.forEach((n) => { const o = vdOutline(V.space ? V.space(n) : vdSpace(V.ids[n])); ENG.rooms[n].unshift({ label: (V.labels && V.labels[n]) || V.label, test: (x, z) => rkInPoly(o.wp, x, z) }); }); });
  // airtight gunmetal portal sleeves bridging the inset/gap thickness between engineering aft rooms so no starfield ever leaks through
  const bk6 = BAKE.decks[6], lit6 = bk6 && bk6.ok, sMat = lit6 ? bakeFor(ENGM.dark, 'pr') : ENGM.dark, tMat = lit6 ? bakeFor(ENGM.tread, 'pr') : ENGM.tread;
  [[5, 156.00, 0, 2.0, 2.30, 0.30], [5, 186.05, 0, 2.0, 2.30, 0.44], [6, 166.02, 0, 1.2, 2.30, 0.38], [6, 186.05, 0, 1.2, 2.30, 0.38]].forEach(([dn, m, x, w, h, dp]) => {
    const pg = group(x, deckY(dn), m - 64, 0, G);
    [-1, 1].forEach((sd) => {
      mesh(BOX(0.12, h + 0.16, dp), sMat, sd * (w / 2 + 0.06), (h + 0.16) / 2, 0, pg);
      mesh(BOX(0.016, h - 0.36, 0.02), ENGM.amber, sd * (w / 2 - 0.004), h / 2, 0, pg);
    });
    mesh(BOX(w + 0.24, 0.16, dp), sMat, 0, h + 0.08, 0, pg);
    mesh(BOX(w + 0.24, 0.024, dp), tMat, 0, 0.004, 0, pg);
  });
  G.updateMatrixWorld(true); VD_ENGB.ms = Math.round(performance.now() - t0);
}
// the fusion plant: two reactors (a torus on a plinth, glowing within, bronze containment coils) either side of the aisle;
// LCARS consoles along the side walls
function vdFusion(L, P) {
  [-5.6, 5.6].forEach((x) => vdPut(P, rkPiece('vdreactor', () => { const Q = [
    RKP(CYL(2.9, 3.1, 0.5, 28), 'gunDark', 0, 0.25, 0),
    RKP(CYL(3.0, 3.0, 0.06, 28), 'hazard', 0, 0.51, 0),
    RKP(new THREE.TorusGeometry(2.0, 0.62, 12, 36).rotateX(Math.PI / 2), 'gun', 0, 1.25, 0),
    RKP(new THREE.TorusGeometry(2.0, 0.15, 8, 36).rotateX(Math.PI / 2), 'glowWarm', 0, 1.82, 0),
    RKP(new THREE.TorusGeometry(1.36, 0.08, 6, 36).rotateX(Math.PI / 2), 'amberLed', 0, 1.25, 0),
    RKP(new THREE.TorusGeometry(2.66, 0.08, 6, 36).rotateX(Math.PI / 2), 'amberLed', 0, 1.25, 0),
    RKP(CYL(0.62, 0.72, 2.2, 16), 'gunDark', 0, 1.6, 0),
    RKP(CYL(0.42, 0.42, 0.1, 16), 'amberLed', 0, 2.68, 0),
    // vertical plasma collector riser up into overhead distribution bus
    RKP(CYL(0.32, 0.36, 0.7, 14), 'steel', 0, 2.55, 0),
  ];
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; Q.push(RKP(new THREE.TorusGeometry(0.7, 0.065, 6, 16).rotateY(a), i % 2 ? 'bronze' : 'gunDark', Math.sin(a) * 2.0, 1.25, Math.cos(a) * 2.0)); }
    return Q; }), 176, x, 0, 0, [[0, 0, 2.7], [0, 2.4, 0.7], [0, -2.4, 0.7], [2.4, 0, 0.7], [-2.4, 0, 0.7]]));
  [[170, -10.4, Math.PI / 2], [182, -10.4, Math.PI / 2], [170, 10.4, -Math.PI / 2], [182, 10.4, -Math.PI / 2]].forEach(([m, x, ry]) => vdPut(P, vdConsole('vdcon3', 'sys', 'amberLed'), m, x, ry, 0, [[0, 0, 0.6]]));
}
// the impulse engines: two long reaction chambers fore and aft either side of the walkway on Deck 6, their exhausts glowing
// at the aft wall; manifolds rise from them through the opening into the gallery on Deck 5
function vdImpulse(L, P) {
  if (L === 6) {
    [-4.9, 4.9].forEach((x) => vdPut(P, rkPiece('vdimp', () => { const Q = [RKP(CYL(1.15, 1.15, 10.0, 24).rotateX(Math.PI / 2), 'gun', 0, 1.45, 0), RKP(BOX(2.05, 0.3, 9.6), 'gunDark', 0, 0.15, 0),
      RKP(CYL(0.14, 0.14, 9.4, 10).rotateX(Math.PI / 2), 'steel', -1.06, 1.85, 0), RKP(CYL(0.14, 0.14, 9.4, 10).rotateX(Math.PI / 2), 'steel', 1.06, 1.85, 0)];
      for (let z = -4.2; z <= 4.2; z += 1.4) Q.push(RKP(CYL(1.23, 1.23, 0.16, 24).rotateX(Math.PI / 2), 'gunDark', 0, 1.45, z), RKP(CYL(1.24, 1.24, 0.035, 24).rotateX(Math.PI / 2), 'redLed', 0, 1.45, z + 0.1));
      Q.push(RKP(CYL(1.0, 1.15, 0.22, 24).rotateX(Math.PI / 2), 'glowWarm', 0, 1.45, 5.05), RKP(CYL(0.62, 0.62, 0.1, 18).rotateX(Math.PI / 2), 'redLed', 0, 1.45, 5.16));
      // the manifold rising into the gallery: a column off the chamber's back with plasma gauge strips
      const h = STD.deck + STD.room.h - 2.4;
      Q.push(RKP(BOX(1.14, h, 1.14), 'gun', 0, 2.4 + h / 2, -1.0), RKP(BOX(1.22, 0.12, 1.22), 'bronze', 0, 2.52, -1.0),
        RKP(BOX(0.09, h - 0.5, 0.024), 'redLed', 0, 2.4 + h / 2, -0.42), RKP(BOX(0.09, h - 0.5, 0.024), 'redLed', 0, 2.4 + h / 2, -1.58),
        RKP(BOX(0.024, h - 0.5, 0.09), 'amberLed', 0.58, 2.4 + h / 2, -1.0), RKP(BOX(0.024, h - 0.5, 0.09), 'amberLed', -0.58, 2.4 + h / 2, -1.0));
      return Q; }), 192.6, x, 0, 0, [-4, -2.2, -0.4, 1.4, 3.2, 4.8].map((o) => [0, o, 1.25])));
  } else {
    [[186.9, -4.5], [186.9, 4.5]].forEach(([m, x]) => vdPut(P, vdConsole('vdcon4', 'sys', 'redLed'), m, x, Math.PI, 0, [[0, 0, 0.6]]));
  }
}
