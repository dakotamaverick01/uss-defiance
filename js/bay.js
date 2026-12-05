// USS Santa Fe · bay.js
// The shuttlebay (Grok's brief, Nov 28): aft of main engineering, m 166.1-199, two decks tall. Its floor is Deck 8
// (the craft on their pads, the launch lane to the clamshell doors, the service strip and cargo lift forward); Deck 7
// is its gallery (a mezzanine across the forward end with the flight-control booth, catwalks down both sides, the
// open well between them, two stairs down to the floor). You come in from main engineering through a door in its aft
// wall on Deck 7. Laid out by shipShuttlebayLayout (shipgeo.js), so the deck-plan page and the checks agree.
// It belongs to main engineering's group and light (eng.js): built with it, its light space is 'B' on both levels,
// the gallery's slab blocking light except through the well. Deck 8 is registered with engineering's (zone 7).
// Colours: engineering's gunmetal and amber; every shape is our own.
// Files share one global scope and load in order (see index.html).
'use strict';

const SBAY = { built: false, H: 6.62 }; // H: the bay's height, Deck 8's floor to the ceiling over the gallery
const SBM = {
  under: new THREE.MeshStandardMaterial({ color: 0x26282b, roughness: 0.7, metalness: 0.45, envMapIntensity: 0.3 }),
  frame: new THREE.MeshStandardMaterial({ color: 0x33363a, roughness: 0.45, metalness: 0.65, envMapIntensity: 0.55 }),
  lamp: new THREE.MeshBasicMaterial({ color: 0xf2f4f8, toneMapped: false }),
};

// the edge of the gallery's slab along the well (one straight run A to B, n pointing into the well): the slab's face,
// a lit amber line along it, an amber line on the floor at the edge (as engEdge, for an open run rather than a ring)
function bayEdge(DG, A, B, n) {
  const d = [B[0] - A[0], B[1] - A[1]], L = Math.hypot(...d), dir = [d[0] / L, d[1] / L], ry = Math.atan2(dir[0], dir[1]), mx = (A[0] + B[0]) / 2, mz = (A[1] + B[1]) / 2;
  wallPiece(ENGM.slab, A, dir, n, 0, L, -0.75, 0, 0.75, 1.2, DG);
  mesh(BOX(0.02, 0.035, L + 0.01), ENGM.amber, mx + n[0] * 0.012, -0.3, mz + n[1] * 0.012, DG).rotation.y = ry;
  mesh(BOX(0.05, 0.006, L + 0.01), ENGM.amber, mx - n[0] * 0.06, 0.004, mz - n[1] * 0.06, DG).rotation.y = ry;
}

function bayBuild() {
  if (SBAY.built) return; SBAY.built = true;
  const L7 = shipShuttlebayLayout(7), L8 = shipShuttlebayLayout(8), H = SBAY.H, I = STD.inset;
  const DG7 = ENG.dg[7], DG8 = group(0, deckY(8), 0, 0, ENGROOT), G7 = group(0, 0, 0, 0, DG7); DG8.name = 'Shuttlebay, Deck 8'; G7.name = 'Shuttlebay, gallery'; ENG.dg[8] = DG8; SBAY.g7 = G7; SBAY.g8 = DG8;
  const K7 = { root: G7, segs: ENG.segs[7], obs: ENG.obs[7], labels: [], rails: [] }, K8 = { root: DG8, segs: ENG.segs[8], obs: ENG.obs[8], labels: [], rails: [] };
  const P = engP(SHUTTLEBAY_POLY), W = engP(L7.well), wz = (m) => m - 64;
  SBAY.L7 = L7; SBAY.L8 = L8; SBAY.P = P; SBAY.W = W; SBAY.K7 = K7; SBAY.K8 = K8; ENG.bay = { holes: [W] };

  // floors: the bay floor (Deck 8), the gallery (Deck 7: the outline less the well), the gallery's underside
  SBAY.floor = engFlat(DG8, P, null, 0.002, ENGM.floor);
  engFlat(G7, P, [W], 0.002, ENGM.floor);
  engFlat(G7, P, [W], -0.75, SBM.under, true);
  engFlat(DG8, P, null, H, ENGM.ceil, true);
  // the slab's edge along the well: across the mezzanine's aft edge, then down each catwalk to where it meets the wall
  { const MZ = 174, CW = 8.6, wa = L7.wallAt;
    bayEdge(G7, [-CW, wz(MZ)], [CW, wz(MZ)], [0, 1]);
    [-1, 1].forEach((sd) => { const pts = [[sd * CW, wz(MZ)], [sd * CW, wz(188)], [sd * 7.4, wz(196)], [sd * (wa(196) - I), wz(196)]];
      for (let i = 0; i + 1 < pts.length; i++) { const A = pts[i], B = pts[i + 1], d = [B[0] - A[0], B[1] - A[1]], L = Math.hypot(...d); let n = [-d[1] / L, d[0] / L];
        if (!engIn(W, (A[0] + B[0]) / 2 + n[0] * 0.1, (A[1] + B[1]) / 2 + n[1] * 0.1)) n = [-n[0], -n[1]]; bayEdge(G7, A, B, n); } }); }

  // walls: one wall round the whole bay, floor to ceiling, on Deck 8; a door at gallery level in the forward wall (from
  // main engineering); the clamshell doors' opening in the aft wall
  SBAY.wallMat = roomWallMat(H, 'bay');
  const door = [0, wz(166.1)], aftHalf = L8.wallAt(199) - I, dH = H - 0.32; SBAY.dH = dH; SBAY.aftHalf = aftHalf;
  P.forEach((A, i) => { const B = P[(i + 1) % P.length], n = engIn2(P, A, B), len = Math.hypot(B[0] - A[0], B[1] - A[1]), dir = [(B[0] - A[0]) / len, (B[1] - A[1]) / len];
    const A2 = [A[0] + n[0] * I, A[1] + n[1] * I], B2 = [B[0] + n[0] * I, B[1] + n[1] * I], t = (x, z) => (x - A2[0]) * dir[0] + (z - A2[1]) * dir[1], holes = [];
    if (Math.abs(A[1] - door[1]) < 0.01 && Math.abs(B[1] - door[1]) < 0.01) { const c = t(0, A2[1]); holes.push({ a: c - 0.6, b: c + 0.6, y0: STD.deck, y1: STD.deck + STD.door.h }); }
    if (Math.abs(A[1] - wz(199)) < 0.01 && Math.abs(B[1] - wz(199)) < 0.01) { const c = t(0, A2[1]); holes.push({ a: c - aftHalf + 0.45, b: c + aftHalf - 0.45, y0: 0, y1: dH }); }
    kitWall(K8, SBAY.wallMat, A2, B2, n, H, holes); });
  // Deck 7's collision: the bay's walls at gallery level (the door's gap left open), as far aft as the catwalks run
  { const side = (sd) => SHUTTLEBAY_POLY.filter(([m]) => m <= 194).map(([m, x]) => [x, m]).filter(([x]) => Math.sign(x) === sd).map(([x, m]) => [x - sd * I, wz(m)]);
    [-1, 1].forEach((sd) => { const S = side(sd).concat([[sd * (L7.wallAt(196) - I), wz(196)]]); for (let i = 0; i + 1 < S.length; i++) kitSeg(K7, S[i][0], S[i][1], S[i + 1][0], S[i + 1][1]); });
    const z = wz(166.1) + I; kitSeg(K7, -10.8, z, -0.6, z); kitSeg(K7, 0.6, z, 10.8, z); }
  // the clamshell doors (closed): two leaves meeting at mid-height (S3 animates them)
  SBAY.leaves = [0, 1].map((k) => { const g = group(0, k ? dH : 0, wz(199) - 0.25, 0, DG8), h = dH / 2 + 0.05;
    mesh(BOX(aftHalf * 2 - 0.7, h, 0.3), ENGM.cab, 0, k ? -h / 2 : h / 2, 0, g); return g; });
  kitSeg(K8, -aftHalf, wz(199) - 0.4, aftHalf, wz(199) - 0.4);

  // the door from main engineering: its frame faces into engineering; on the bay side, a matching frame and a sign
  SBAY.door = doorAt(door[0], door[1] - 0.1, Math.PI, 'SHUTTLEBAY', 'bay:door', true, true, DG7, 7);
  { const z = door[1] + I + 0.12; [-1, 1].forEach((sd) => mesh(RBOX(0.22, 2.6, 0.3, 0.03), MAT.gun, sd * 0.71, 1.3, z, G7));
    mesh(RBOX(1.64, 0.3, 0.3, 0.03), MAT.gun, 0, 2.45, z, G7); mesh(BOX(1.2, 0.004, 0.1), MAT.hazard, 0, 0.003, z + 0.04, G7);
    kitLabel(K7, 'MAIN ENGINEERING', -0.55, 2.45, z + 0.155, 0, 1.1); }
  STATIONS['bay:door'] = { title: 'Shuttlebay', role: 'Deck 7 · from main engineering', panel: () => ({ read: [['Beyond', 'The shuttlebay’s gallery: flight control, the catwalks, the stairs down'], ['The bay', 'Decks 7 and 8, the launch and two shuttles']], note: 'Walk up to the door to go through.', acts: [] }) };

  // the stairs down from the gallery to the bay floor (engineering's stair builder; walked through engFloor/engStairs)
  L8.stairs.forEach((q) => { const s = { lo: q.lo, hi: q.hi, x: q.x, m0: q.m0, m1: q.m1, bay: true }; ENG.stairs.push(s); engStair(s); });
  // the guard rails: across the mezzanine between the stair heads, along both catwalks
  L7.rails.forEach((r) => engRail(G7, K7, engP(r.poly), false));

  // lights: high-bay fixtures in a grid under the ceiling (they light the floor through the well and the catwalks
  // beside it), downlights under the mezzanine over the service strip, coves round the walls at the top and under the
  // mezzanine
  SBAY.lamps = [];
  for (let m = 169; m < 198; m += 4) for (let x = -8; x <= 8.01; x += 4) { const z = wz(m); if (!engIn(P, x - 1, z) || !engIn(P, x + 1, z)) continue;
    SBAY.lamps.push([x, z]); ENG.lights.push([x, deckY(8) + H - 0.2, z, m < 174 ? 1.2 : 2.1, 'B', 'd', [0.96, 0.98, 1.0], 14]); }
  kitProps(K8, [engPart(RBOX(0.62, 0.14, 1.3, 0.03), SBM.frame, 0, -0.07, 0), engPart(new THREE.PlaneGeometry(0.5, 1.15), SBM.lamp, 0, -0.142, 0, Math.PI / 2)], SBAY.lamps.map(([x, z]) => ({ x, z, y: H, ry: 0 })), 'bay highbay');
  { const under = []; for (const m of [167.6, 171.2]) for (const x of [-6.6, -2.2, 2.2, 6.6]) { const z = wz(m); under.push([x, z]); kitDown(K8, x, z, STD.deck - 0.75); ENG.lights.push([x, deckY(7) - 0.76, z, 0.9, 'B', 'd', null, 8]); } SBAY.under = under; }
  P.forEach((A, i) => { const B = P[(i + 1) % P.length], Ln = Math.hypot(B[0] - A[0], B[1] - A[1]), n2 = engIn2(P, A, B);
    for (let s = 0.5; s < Ln; s += 1.0) { const t = s / Ln, x = A[0] + (B[0] - A[0]) * t + n2[0] * 0.2, z = A[1] + (B[1] - A[1]) * t + n2[1] * 0.2;
      ENG.coves.push([x, deckY(8) + H - 0.22, z, 'B']); if (z < wz(174)) ENG.coves.push([x, deckY(8) + 2.5, z, 'B']); } });

  // where you are
  const onStair = (n) => (x, z) => ENG.stairs.some((q) => q.bay && x > q.x[0] && x < q.x[1] && z + 64 > q.m0 && z + 64 < q.m1);
  ENG.rooms[7].push({ label: 'Shuttlebay stair', test: onStair(7) }, { label: 'Shuttlebay gallery', test: (x, z) => engIn(P, x, z) });
  ENG.rooms[8].push({ label: 'Shuttlebay stair', test: onStair(8) }, { label: 'Shuttlebay', test: (x, z) => engIn(P, x, z) });

  bayFit(K7, K8); // the craft, the equipment and the details (below)

  // fewer draw calls: the bay's fixed parts merge here, in its own two groups (engineering's merge leaves them alone),
  // so the whole bay can be hidden while you're in engineering, where its walls hide it anyway (bayShow)
  ENGROOT.updateMatrixWorld(true);
  batchMerge(G7, { label: 'shuttlebay gallery', movers: new Set([G7, SBAY.boothDoor.L, SBAY.boothDoor.Rr]) }); batchMerge(DG8, { label: 'shuttlebay', movers: new Set([DG8, ...SBAY.leaves, SBAY.run, ...SBAY.beacons.map((b) => b.lens)]) }); // (named as movers so the merged parts stay in these groups)
  G7.userData.noBatch = DG8.userData.noBatch = true; bayShow();
}
// the bay is drawn only from Deck 8, or from Deck 7 near engineering's aft wall (the door opens at about 2 m)
function bayShow() { if (!SBAY.built) return; const v = LIFT.deck === 8 || (LIFT.deck === 7 && player.z > 92); if (SBAY.g8.visible !== v) { SBAY.g7.visible = SBAY.g8.visible = v; if (!v && SBAY.snd && SBAY.snd.amb && AC) [SBAY.snd.amb, SBAY.snd.motor, SBAY.snd.eng].forEach((g) => g.gain.setTargetAtTime(0, AC.currentTime, 0.3)); } }

// each frame while you can see it (eng.js engFrame)
const _bayV = new THREE.Vector3();
function bayFrame(t) {
  if (!SBAY.built) return;
  const dt = Math.min(0.1, Math.max(0, t - (SBAY.t || t))); SBAY.t = t;
  // a running sequence: a list of steps, each a duration and what it does over its span (0 to 1)
  const q = SBAY.seq; if (q) { const st = q.steps[q.i]; q.u += dt / st.d; st.f(Math.min(1, q.u)); if (q.u >= 1) { q.i++; q.u = 0; if (q.i >= q.steps.length) { SBAY.seq = null; if (q.done) q.done(); } } }
  // the doors: the lower leaf sinks into the floor, the upper one rises into the ceiling; the force field shows while open
  const k = SBAY.doorT || 0, e = k * k * (3 - 2 * k), h = SBAY.dH / 2 + 0.05; SBAY.leaves[0].position.y = -e * (h + 0.05); SBAY.leaves[1].position.y = SBAY.dH + e * (h + 0.05);
  SBAY.field.visible = k > 0.02; if (SBAY.field.visible) SBAY.field.material.opacity = (0.05 + 0.03 * Math.sin(t * 7.3) + 0.02 * Math.sin(t * 17.1)) * Math.min(1, k * 2);
  // beacons turn while the doors move or a craft is under power
  const busy = (k > 0.001 && k < 0.999) || (SBAY.runState !== 'docked' && SBAY.runState !== 'away') || !!SBAY.seq;
  SBAY.beacons.forEach((b, i) => { if (busy) b.lens.rotation.y = t * 5.5 + i; b.dome.opacity = busy ? 0.7 : 0.3; b.beam.opacity = busy ? 0.1 : 0; });
  // the runabout's engines glow while it's under power
  const pw = SBAY.runState !== 'docked' ? 1 : 0; SBAY.runGlows.forEach((g) => { g.visible = SBAY.run.visible; g.material.color.setHex(pw ? 0x9fd2ff : 0x2a4a6a); });
  // the screens, a few times a second
  baySound(dt);
  if (t - (SBAY.drawn || 0) > 0.4) { SBAY.drawn = t; SBAY.faces.forEach((f, i) => { bayScreen(f.kind, f.c, t + i); f.m.map.needsUpdate = true; }); if (SBAY.atmo) { SBAY.atmo.draw(); SBAY.atmo.m.map.needsUpdate = true; } }
}
// launch and recovery (flight control's console): doors open, the runabout lifts off its pad, turns its engines up and
// flies out through the force field; or the reverse; the doors close behind it
function baySequence(kind) {
  if (SBAY.seq) return; closePanel();
  const R = SBAY.run, [hx, , hz] = SBAY.runHome, door = (a, b) => (u) => { SBAY.doorT = a + (b - a) * u; }, sound = () => { if (typeof liftDoorSound === 'function') liftDoorSound(); };
  const segs = (on) => { const S = ENG.segs[8]; SBAY.runSegs.forEach((sg) => { const i = S.indexOf(sg); if (on && i < 0) S.push(sg); if (!on && i >= 0) S.splice(i, 1); }); };
  const fly = (z0, z1, y0, y1) => (u) => { const e = u * u; R.position.set(hx, y0 + (y1 - y0) * Math.min(1, u * 3), z0 + (z1 - z0) * e); };
  const steps = [];
  if (kind === 'open' || kind === 'close') { const a = SBAY.doorT || 0, b = kind === 'open' ? 1 : 0; if (a === b) return; sound(); steps.push({ d: 4.5, f: door(a, b) }); SBAY.seq = { k: kind === 'open' ? 'doors opening' : 'doors closing', steps, i: 0, u: 0, done: sound }; return; }
  if (kind === 'launch' && SBAY.runState === 'docked') {
    toast('Flight control: the launch is cleared to depart. Opening the bay doors.', 'Shuttlebay'); sound();
    if ((SBAY.doorT || 0) < 1) steps.push({ d: 4.5, f: door(SBAY.doorT || 0, 1) });
    steps.push({ d: 1.5, f: () => { SBAY.runState = 'powering'; } }, { d: 2.5, f: (u) => { const e = u * u * (3 - 2 * u); R.position.set(hx, 0.9 * e, hz); SBAY.runState = 'lifting'; segs(false); } },
      { d: 6.5, f: (u) => { SBAY.runState = 'departing'; fly(hz, hz + 60, 0.9, 1.4)(u); if (u >= 1) R.visible = false; } }, { d: 1.0, f: () => { SBAY.runState = 'away'; } }, { d: 4.5, f: door(1, 0) });
    SBAY.seq = { k: 'launch', steps, i: 0, u: 0, done: () => { sound(); toast('Launch away. Bay doors sealed.', 'Shuttlebay'); } }; return; }
  if (kind === 'recover' && SBAY.runState === 'away') {
    toast('Flight control: the launch is on approach. Opening the bay doors.', 'Shuttlebay'); sound();
    if ((SBAY.doorT || 0) < 1) steps.push({ d: 4.5, f: door(SBAY.doorT || 0, 1) });
    steps.push({ d: 7.0, f: (u) => { SBAY.runState = 'approaching'; R.visible = true; const e = 1 - (1 - u) * (1 - u); R.position.set(hx, 1.4 - 0.5 * e, hz + 60 * (1 - e)); } },
      { d: 2.5, f: (u) => { const e = u * u * (3 - 2 * u); R.position.set(hx, 0.9 * (1 - e), hz); SBAY.runState = 'landing'; } }, { d: 1.0, f: () => { SBAY.runState = 'docked'; segs(true); R.position.set(hx, 0, hz); } }, { d: 4.5, f: door(1, 0) });
    SBAY.seq = { k: 'recovery', steps, i: 0, u: 0, done: () => { sound(); toast('Launch on pad A, umbilicals connected. Bay doors sealed.', 'Shuttlebay'); } }; }
}

// =====================================================================================================================
// S3: the working hangar. Grok's brief listed 10-15 details; Designer asked for double that. Each is noted where it's built:
// the floor's markings, the three craft, the pads' umbilicals and reels, the service strip's carts and cages, the
// cargo lift, the flight-control booth and its fittings, the status boards, hanging pad signs, beacons, floods, wall
// ribs and ceiling trusses, extinguishers and suppression bottles, emergency strips, the clamshell doors with stars
// and a force field beyond, and the runabout's launch and recovery.
// ---------------------------------------------------------------------------------------------------------------------
const SBF = { px: 36 }; // the bay floor's painted canvas: pixels a metre

// the bay floor (Deck 8), painted once: light grey anti-slip plate on a 2 m grid, recessed tie-downs on a 1 m grid,
// the launch lane (a 4 m yellow-black hash with a yellow centreline and a stop bar), the hazard hash across the door
// zone, numbered pad outlines with clearance stencils, soft shadows under the craft, scuffs and tyre arcs round the
// pads and the stair feet, drains with debris screens along the walls, the cargo lift's hazard border
function bayFloorCanvas(L8) {
  const S = SBF.px, W = 21.6, H = 32.9, c = cnv(Math.round(W * S), Math.round(H * S)), g = c.getContext('2d'), r = mulberry(4417);
  const X = (x) => (x + 10.8) * S, Y = (m) => (m - 166.1) * S;
  g.fillStyle = '#7b7f83'; g.fillRect(0, 0, c.width, c.height);
  for (let i = 0; i < 60000; i++) { g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.07)'; g.fillRect(r() * c.width, r() * c.height, 1.5, 1.5); } // anti-slip grit
  for (let x = -10; x <= 10; x += 2) { g.fillStyle = 'rgba(30,32,34,0.55)'; g.fillRect(X(x) - 1, 0, 2, c.height); } // plate seams
  for (let m = 168; m < 199; m += 2) { g.fillStyle = 'rgba(30,32,34,0.55)'; g.fillRect(0, Y(m) - 1, c.width, 2); }
  for (let x = -10; x <= 10; x += 1) for (let m = 167; m < 199; m += 1) { // tie-downs: a dark ring with a bright bar
    g.fillStyle = 'rgba(25,26,28,0.8)'; g.beginPath(); g.arc(X(x), Y(m), 3.2, 0, Math.PI * 2); g.fill(); g.fillStyle = 'rgba(200,200,200,0.35)'; g.fillRect(X(x) - 2, Y(m) - 0.6, 4, 1.2); }
  const hash = (x0, x1, m0, m1, step) => { g.save(); g.beginPath(); g.rect(X(x0), Y(m0), X(x1) - X(x0), Y(m1) - Y(m0)); g.clip(); g.fillStyle = '#1b1c1e'; g.fillRect(X(x0), Y(m0), X(x1) - X(x0), Y(m1) - Y(m0));
    g.fillStyle = '#d6a21e'; for (let k = -40; k < 60; k++) { const a = X(x0) + k * step * S; g.beginPath(); g.moveTo(a, Y(m1)); g.lineTo(a + step * S * 0.5, Y(m1)); g.lineTo(a + step * S * 0.5 + (Y(m1) - Y(m0)), Y(m0)); g.lineTo(a + (Y(m1) - Y(m0)), Y(m0)); g.closePath(); g.fill(); } g.restore(); };
  // the launch lane: hashed edges, a yellow centreline, chevrons pointing to the doors, a stop bar
  const ln = L8.lane; [-1, 1].forEach((sd) => hash(sd < 0 ? -ln.w / 2 : ln.w / 2 - 0.3, sd < 0 ? -ln.w / 2 + 0.3 : ln.w / 2, ln.m0, ln.m1, 0.4));
  g.fillStyle = '#e0b23a'; g.fillRect(X(-0.07), Y(ln.m0), 0.14 * S, Y(ln.m1) - Y(ln.m0));
  for (let m = ln.m0 + 1; m < ln.m1 - 1; m += 3) { g.strokeStyle = 'rgba(224,178,58,0.75)'; g.lineWidth = 0.12 * S; g.beginPath(); g.moveTo(X(-1.2), Y(m)); g.lineTo(X(0), Y(m + 0.8)); g.lineTo(X(1.2), Y(m)); g.stroke(); }
  g.fillStyle = '#e0b23a'; g.fillRect(X(-ln.w / 2), Y(ln.stop), ln.w * S, 0.3 * S); g.fillStyle = '#1b1c1e'; g.font = `700 ${0.42 * S}px ${DISP}`; g.textAlign = 'center'; g.fillText('STOP', X(0), Y(ln.stop) - 0.12 * S);
  hash(-10.8, 10.8, 196.4, 199, 0.6); // the door zone
  // pads: outlines, letters, clearance stencils, a soft shadow under each craft
  const pads = [['A', L8.items.find((i) => i.k === 'runabout')], ['B', L8.items.find((i) => i.k === 'utilityA')], ['C', L8.items.find((i) => i.k === 'utilityB')]];
  pads.forEach(([n, it]) => { const [m, x] = it.c, hw = it.w / 2 + 0.5, hd = it.d / 2 + 0.5;
    const gr = g.createRadialGradient(X(x), Y(m), 0, X(x), Y(m), Math.max(hw, hd) * S); gr.addColorStop(0, 'rgba(0,0,0,0.45)'); gr.addColorStop(0.55, 'rgba(0,0,0,0.25)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.save(); g.translate(X(x), Y(m)); g.scale(hw / Math.max(hw, hd), hd / Math.max(hw, hd)); g.translate(-X(x), -Y(m)); g.fillStyle = gr; g.fillRect(X(x) - Math.max(hw, hd) * S, Y(m) - Math.max(hw, hd) * S, 2 * Math.max(hw, hd) * S, 2 * Math.max(hw, hd) * S); g.restore();
    g.strokeStyle = '#e8e3d6'; g.lineWidth = 0.1 * S; g.setLineDash([0.6 * S, 0.3 * S]); g.strokeRect(X(x - hw), Y(m - hd), 2 * hw * S, 2 * hd * S); g.setLineDash([]);
    g.strokeStyle = '#e0b23a'; g.lineWidth = 0.14 * S; [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => { const cx = X(x + a * hw), cy = Y(m + b * hd); g.beginPath(); g.moveTo(cx - a * 1.0 * S, cy); g.lineTo(cx, cy); g.lineTo(cx, cy - b * 1.0 * S); g.stroke(); });
    g.fillStyle = 'rgba(232,227,214,0.85)'; g.font = `700 ${1.5 * S}px ${DISP}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('PAD ' + n, X(x), Y(m - hd) - 0.95 * S);
    g.font = `600 ${0.32 * S}px ${DISP}`; g.fillText('CLEARANCE 2 M · NO STAGING', X(x), Y(m + hd) + 0.4 * S);
    for (let k = 0; k < 14; k++) { const a = r() * Math.PI * 2, rr = (0.6 + r() * 0.5) * Math.max(hw, hd); g.strokeStyle = `rgba(20,20,20,${0.08 + r() * 0.1})`; g.lineWidth = (0.1 + r() * 0.12) * S; g.beginPath(); g.arc(X(x) + Math.cos(a) * hw * 0.3 * S, Y(m) + Math.sin(a) * hd * 0.3 * S, rr * S, a, a + 0.4 + r() * 0.6); g.stroke(); } }); // tyre arcs
  // scuffs at the stair feet and along the service strip
  [[-7.8, 180.9], [7.8, 180.9], [-4, 168.5], [4.5, 168.2], [0, 171]].forEach(([x, m]) => { for (let k = 0; k < 40; k++) { g.fillStyle = `rgba(30,28,26,${0.04 + r() * 0.06})`; g.beginPath(); g.ellipse(X(x + (r() - 0.5) * 2.4), Y(m + (r() - 0.5) * 2), (0.1 + r() * 0.4) * S, (0.04 + r() * 0.1) * S, r() * 3, 0, Math.PI * 2); g.fill(); } });
  // drains with debris screens along both walls
  for (let m = 169; m < 196; m += 6) [-1, 1].forEach((sd) => { const x = sd * (L8.wallAt(m) - 0.55); g.fillStyle = '#202224'; g.fillRect(X(x) - 0.2 * S, Y(m) - 0.6 * S, 0.4 * S, 1.2 * S); g.fillStyle = 'rgba(150,150,150,0.5)'; for (let k = -0.5; k < 0.55; k += 0.1) g.fillRect(X(x) - 0.16 * S, Y(m + k), 0.32 * S, 1.2); });
  // the cargo lift's platform: a darker plate and a hazard border
  { const [m, x] = L8.lift.c, h = L8.lift.w / 2; hash(x - h - 0.25, x + h + 0.25, m - h - 0.25, m + h + 0.25, 0.4); g.fillStyle = '#55595d'; g.fillRect(X(x - h), Y(m - h), 2 * h * S, 2 * h * S);
    g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth = 2; for (let k = -h + 0.3; k < h; k += 0.3) { g.beginPath(); g.moveTo(X(x - h), Y(m + k)); g.lineTo(X(x + h), Y(m + k)); g.stroke(); }
    g.fillStyle = '#e0b23a'; g.font = `700 ${0.36 * S}px ${DISP}`; g.textAlign = 'center'; g.fillText('CARGO LIFT · DECK 9', X(x), Y(m)); }
  return c;
}

// a hull's panel lines (the craft): light grey plates, fine seams, a few darker access panels and rivet rows
function bayHullCanvas(seed, base) {
  const S = 512, c = cnv(S, S), g = c.getContext('2d'), r = mulberry(seed);
  g.fillStyle = base; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 9000; i++) { g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.05)'; g.fillRect(r() * S, r() * S, 2, 2); }
  for (let i = 0; i < 14; i++) { g.fillStyle = `rgba(0,0,0,${0.04 + r() * 0.05})`; g.fillRect(r() * S, r() * S, 30 + r() * 90, 20 + r() * 60); }
  g.strokeStyle = 'rgba(20,22,25,0.6)'; g.lineWidth = 2; for (let x = 0; x <= S; x += 128) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, S); g.stroke(); } for (let y = 0; y <= S; y += 96 + (y % 3) * 10) { g.beginPath(); g.moveTo(0, y); g.lineTo(S, y); g.stroke(); }
  g.fillStyle = 'rgba(20,22,25,0.35)'; for (let x = 6; x < S; x += 12) [0, 96, 192, 288, 384].forEach((y) => g.fillRect(x, y + 5, 2, 2));
  return c;
}
const SBC = {}; // the craft's materials (made on first build)
function bayCraftMats() {
  if (SBC.hull) return SBC;
  const hm = (seed, base) => { const t = tex(bayHullCanvas(seed, base)); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
  SBC.hull = new THREE.MeshStandardMaterial({ map: hm(31, '#a3a8ad'), roughness: 0.42, metalness: 0.55, envMapIntensity: 0.8 });
  SBC.hull2 = new THREE.MeshStandardMaterial({ map: hm(57, '#8e949a'), roughness: 0.5, metalness: 0.5, envMapIntensity: 0.7 });
  SBC.dark = new THREE.MeshStandardMaterial({ color: 0x2f3337, roughness: 0.45, metalness: 0.7, envMapIntensity: 0.6 });
  SBC.glass = new THREE.MeshStandardMaterial({ color: 0x0b1118, roughness: 0.08, metalness: 0.9, envMapIntensity: 1.6 });
  SBC.glow = new THREE.MeshBasicMaterial({ color: 0x6fb4ff, toneMapped: false });
  SBC.glowA = new THREE.MeshBasicMaterial({ color: 0xf29a3c, toneMapped: false });
  SBC.red = new THREE.MeshBasicMaterial({ color: 0xff4a3a, toneMapped: false }); SBC.green = new THREE.MeshBasicMaterial({ color: 0x5fe07a, toneMapped: false });
  SBC.gear = new THREE.MeshStandardMaterial({ color: 0x4a4f55, roughness: 0.35, metalness: 0.85, envMapIntensity: 0.9 });
  return SBC;
}
// a lofted body: sections { z, w (width), ht, hb (half heights above and below), y (centre), p (squareness: 2 round,
// higher boxier) } along +z; each section a superellipse, the two ends capped. UVs: round the body, and along it in metres.
function bayLoft(S, seg) {
  seg = seg || 28; const pos = [], uv = [], idx = [], ring = seg + 1;
  S.forEach((s, i) => { for (let j = 0; j <= seg; j++) { const th = j / seg * Math.PI * 2, c = Math.cos(th), sn = Math.sin(th), e = 2 / (s.p || 2);
    pos.push(Math.sign(c) * Math.pow(Math.abs(c), e) * s.w / 2, s.y + (sn >= 0 ? s.ht : s.hb) * Math.sign(sn) * Math.pow(Math.abs(sn), e), s.z); uv.push(j / seg * 2, s.z / 3); }
    if (i) for (let j = 0; j < seg; j++) { const a = (i - 1) * ring + j, b = a + ring; idx.push(a, b, a + 1, a + 1, b, b + 1); } });
  [0, S.length - 1].forEach((i, k) => { const s = S[i], c0 = pos.length / 3; pos.push(0, s.y + (s.ht - s.hb) / 2 * 0.5, s.z); uv.push(0.5, s.z / 3);
    for (let j = 0; j < seg; j++) { const a = i * ring + j; if (k) idx.push(c0, a, a + 1); else idx.push(c0, a + 1, a); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const bayS = (z, w, ht, hb, y, p) => ({ z, w, ht, hb, y, p });
// a flat fin: an outline (points [a, b]) given a thickness c, then turned by f(a, b, c) -> [x, y, z] (a linear map;
// if it would mirror the fin, its thickness is turned round instead, so the faces still point out)
function bayFin(pts, t, f) { const s = new THREE.Shape(pts.map(([a, b]) => new THREE.Vector2(a, b))); const g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false }); g.translate(0, 0, -t / 2);
  if (f) { const A = f(1, 0, 0), B = f(0, 1, 0), C = f(0, 0, 1), m = new THREE.Matrix4().set(A[0], B[0], C[0], 0, A[1], B[1], C[1], 0, A[2], B[2], C[2], 0, 0, 0, 0, 1); if (m.determinant() < 0) m.set(A[0], B[0], -C[0], 0, A[1], B[1], -C[1], 0, A[2], B[2], -C[2], 0, 0, 0, 0, 1); g.applyMatrix4(m); }
  return g; }
function bayDecal(text, w, h, sub) { const c = cnv(512, 128), g = c.getContext('2d'); g.clearRect(0, 0, 512, 128);
  g.fillStyle = 'rgba(201,104,58,0.9)'; g.fillRect(0, 98, 512, 10); g.fillStyle = 'rgba(30,32,35,0.92)'; g.font = `700 64px ${DISP}`; g.textBaseline = 'middle'; g.fillText(text, 6, 50); if (sub) { g.font = `600 22px ${DISP}`; g.fillText(sub, 300, 50); }
  return new THREE.MeshStandardMaterial({ map: tex(c), transparent: true, roughness: 0.5, metalness: 0.3, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }); }

// The runabout (13.5 m nose to tail, 6.0 m across the pods, 3.4 m to the fin tips): an elongated teardrop, flattened in
// side view; small canards at the nose; two swept fins at the tail; engine pods on short pylons either side; a
// continuous glazed cockpit that steps up into a short dorsal spine; a recessed gear bay and a sensor blister below.
// Built nose toward +z (the bay's aft, where the doors are). Returns { g, glows }.
function bayRunabout(parent) {
  const M = bayCraftMats(), g = group(0, 0, 0, 0, parent), y0 = 1.75, glows = [];
  mesh(bayLoft([bayS(-6.75, 1.5, 0.55, 0.45, y0, 2.6), bayS(-6.2, 2.6, 0.9, 0.7, y0, 2.6), bayS(-4.5, 3.4, 1.1, 0.85, y0, 2.4), bayS(-1.5, 3.7, 1.2, 0.9, y0, 2.4), bayS(1.5, 3.6, 1.15, 0.9, y0, 2.3),
    bayS(3.5, 3.2, 1.0, 0.85, y0, 2.2), bayS(5.0, 2.6, 0.8, 0.75, y0, 2.1), bayS(6.0, 1.8, 0.55, 0.6, y0, 2), bayS(6.55, 0.9, 0.3, 0.4, y0 - 0.05, 2), bayS(6.75, 0.2, 0.08, 0.12, y0 - 0.08, 2)], 32), M.hull, 0, 0, 0, g);
  // the glazed cockpit, stepping up into the spine
  mesh(bayLoft([bayS(2.4, 0.6, 0.12, 0.05, y0 + 1.05, 2), bayS(3.0, 2.2, 0.45, 0.1, y0 + 0.95, 2.2), bayS(4.4, 2.3, 0.42, 0.12, y0 + 0.78, 2.2), bayS(5.4, 1.8, 0.3, 0.12, y0 + 0.58, 2), bayS(6.05, 0.8, 0.12, 0.1, y0 + 0.4, 2)], 24), M.glass, 0, 0, 0, g);
  mesh(bayLoft([bayS(-3.4, 0.3, 0.1, 0.05, y0 + 1.15, 2), bayS(-2.6, 0.8, 0.3, 0.05, y0 + 1.2, 2.4), bayS(1.6, 0.9, 0.38, 0.05, y0 + 1.22, 2.4), bayS(2.9, 0.9, 0.36, 0.05, y0 + 1.25, 2.4), bayS(3.1, 0.5, 0.15, 0.05, y0 + 1.3, 2)], 16), M.hull2, 0, 0, 0, g);
  // the engine pods on pylons, a blue glow ring at each tail, an amber running light at each nose
  [-1, 1].forEach((sd) => { const x = sd * 2.45, y = y0 - 0.1;
    mesh(bayLoft([bayS(-5.6, 0.62, 0.3, 0.3, y, 2), bayS(-5.2, 0.92, 0.45, 0.45, y, 2), bayS(-1.0, 0.92, 0.45, 0.45, y, 2), bayS(0.2, 0.7, 0.34, 0.34, y, 2), bayS(0.7, 0.2, 0.1, 0.1, y, 2)], 20), M.hull2, x, 0, 0, g);
    mesh(new THREE.CircleGeometry(0.28, 20), SBC.glow, x, y, -5.61, g).rotation.y = Math.PI; glows.push(g.children[g.children.length - 1]);
    mesh(BOX(0.85, 0.16, 2.6), M.dark, sd * 1.95, y, -2.2, g); // pylon
    mesh(new THREE.SphereGeometry(0.06, 10, 8), sd < 0 ? M.red : M.green, x, y, 0.72, g);
    // the canards and the swept tail fins
    mesh(bayFin([[0, 0], [0.9, 0.05], [1.0, 0.25], [0.15, 0.55]], 0.06, (a, b, c) => [sd * a, c, -b]), M.hull2, sd * 1.45, y0 + 0.05, 4.6, g);
    mesh(bayFin([[0, 0], [1.6, 0], [0.9, 0.95], [0.4, 0.95]], 0.08, (a, b, c) => [c, b, a]), M.hull2, sd * 0.85, y0 + 0.95, -6.0, g).rotation.z = -sd * 0.35; });
  mesh(bayLoft([bayS(3.2, 0.2, 0.05, 0.05, y0 - 0.85, 2), bayS(3.5, 0.6, 0.05, 0.2, y0 - 0.85, 2), bayS(4.2, 0.6, 0.05, 0.22, y0 - 0.85, 2), bayS(4.6, 0.2, 0.05, 0.08, y0 - 0.85, 2)], 16), M.dark, 0, 0, 0, g); // the sensor blister
  mesh(BOX(1.2, 0.04, 2.4), M.dark, 0, y0 - 0.9, -1.2, g); // the gear bay's recess
  // landing gear: a nose leg and two main legs, each with a foot
  [[0, 4.2], [-1.15, -3.2], [1.15, -3.2]].forEach(([x, z]) => { mesh(CYL(0.07, 0.07, 1.0, 10), M.gear, x, 0.5, z, g); mesh(CYL(0.26, 0.3, 0.08, 16), M.gear, x, 0.04, z, g); mesh(BOX(0.3, 0.12, 0.3), M.dark, x, y0 - 0.86, z, g); });
  // registry decals both sides; the port hatch's outline with a lit edge
  [-1, 1].forEach((sd) => { const d = mesh(new THREE.PlaneGeometry(1.9, 0.48), bayDecal('EV-0408 · 1', 1.9, 0.48), sd * 1.86, y0 + 0.15, -1.6, g); d.rotation.y = sd * Math.PI / 2; });
  { const h = mesh(BOX(0.02, 1.25, 0.95), M.dark, -1.865, y0 - 0.05, 0.6, g); mesh(BOX(0.02, 1.3, 0.04), M.glowA, -1.87, y0 - 0.05, 1.1, g); mesh(BOX(0.02, 1.3, 0.04), M.glowA, -1.87, y0 - 0.05, 0.1, g); }
  mesh(BOX(1.6, 0.08, 0.05), M.glow, 0, y0, -6.6, g); glows.push(g.children[g.children.length - 1]); // the tail's impulse strip
  return { g, glows };
}
// Utility shuttle A (7.2 x 4.6 x 2.6 m): a compact blunt wedge, flat belly, rounded top, small delta fins on its rear
// third, twin engine pods faired into the tail, the canopy high on the forward third; hatch on the port side.
function bayUtilityA(parent) {
  const M = bayCraftMats(), g = group(0, 0, 0, 0, parent), y0 = 1.2;
  mesh(bayLoft([bayS(-3.6, 3.0, 1.15, 0.32, y0, 4), bayS(-2.6, 3.3, 1.3, 0.4, y0, 4), bayS(-0.4, 3.3, 1.15, 0.42, y0, 3.8), bayS(1.6, 3.2, 0.85, 0.42, y0, 3.6), bayS(2.8, 2.9, 0.55, 0.4, y0, 3.4), bayS(3.45, 2.3, 0.32, 0.34, y0, 3), bayS(3.6, 1.4, 0.12, 0.18, y0, 2.4)], 28), M.hull2, 0, 0, 0, g);
  mesh(bayLoft([bayS(-0.2, 0.5, 0.08, 0.05, y0 + 1.12, 2), bayS(0.2, 1.9, 0.3, 0.06, y0 + 1.08, 2.6), bayS(1.4, 1.9, 0.25, 0.06, y0 + 0.86, 2.6), bayS(2.2, 1.3, 0.12, 0.05, y0 + 0.68, 2)], 20), M.glass, 0, 0, 0, g);
  [-1, 1].forEach((sd) => { mesh(bayLoft([bayS(-3.95, 0.55, 0.28, 0.28, y0 + 0.15, 2), bayS(-3.7, 0.8, 0.4, 0.4, y0 + 0.15, 2), bayS(-2.0, 0.75, 0.38, 0.38, y0 + 0.15, 2), bayS(-1.4, 0.2, 0.1, 0.1, y0 + 0.15, 2)], 16), M.hull, sd * 0.95, 0, 0, g);
    mesh(new THREE.CircleGeometry(0.24, 16), M.glow, sd * 0.95, y0 + 0.15, -3.96, g).rotation.y = Math.PI;
    mesh(bayFin([[0, 0], [2.2, 0], [0.4, 0.7]], 0.06, (a, b, c) => [sd * b, c, a]), M.hull, sd * 1.55, y0 - 0.05, -3.4, g); // the delta fins
    mesh(BOX(0.12, 0.12, 5.6), M.gear, sd * 1.0, 0.36, 0, g); [-2, 2].forEach((z) => mesh(BOX(0.1, 0.4, 0.1), M.gear, sd * 1.0, 0.58, z, g)); // skids
    mesh(new THREE.SphereGeometry(0.05, 8, 6), sd < 0 ? M.red : M.green, sd * 1.67, y0 + 0.2, 0.2, g); });
  { const h = mesh(BOX(0.02, 1.2, 0.9), M.dark, -1.66, y0 + 0.3, 0.1, g); mesh(BOX(0.02, 0.04, 0.9), M.glowA, -1.67, y0 + 0.92, 0.1, g); }
  [-1, 1].forEach((sd) => { const d = mesh(new THREE.PlaneGeometry(1.4, 0.36), bayDecal('EV-0408 · 2', 1.4, 0.36), sd * 1.66, y0 + 0.55, -1.3, g); d.rotation.y = sd * Math.PI / 2; });
  return { g };
}
// Utility shuttle B (6.8 x 4.2 x 3.1 m): a taller box with cheeks, near-vertical sides tucked in a little at the top,
// a rounded nose, one large dorsal fin, two engine nacelles slung underneath, a wrap-round canopy band, and a cargo
// ramp at the tail (lowered: you can see into the hold).
function bayUtilityB(parent) {
  const M = bayCraftMats(), g = group(0, 0, 0, 0, parent), y0 = 1.45;
  mesh(bayLoft([bayS(-3.4, 3.0, 1.05, 0.85, y0, 6), bayS(-2.6, 3.2, 1.12, 0.9, y0, 6), bayS(1.4, 3.2, 1.1, 0.9, y0, 5.5), bayS(2.6, 2.9, 0.95, 0.85, y0, 4), bayS(3.2, 2.2, 0.65, 0.7, y0, 3), bayS(3.4, 1.1, 0.25, 0.35, y0, 2)], 32), M.hull, 0, 0, 0, g);
  mesh(bayLoft([bayS(1.6, 3.26, 0.2, 0.2, y0 + 0.62, 5.5), bayS(2.6, 2.98, 0.2, 0.2, y0 + 0.55, 4), bayS(3.2, 2.26, 0.18, 0.18, y0 + 0.4, 3), bayS(3.36, 1.3, 0.1, 0.1, y0 + 0.28, 2)], 28), M.glass, 0, 0, 0, g); // the canopy band
  mesh(bayFin([[0, 0], [2.6, 0], [1.3, 0.6], [0.5, 0.6]], 0.12, (a, b, c) => [c, b, a]), M.hull2, 0, y0 + 1.05, -3.0, g); // the dorsal fin
  [-1, 1].forEach((sd) => { mesh(bayLoft([bayS(-3.3, 0.45, 0.22, 0.22, 0.6, 2), bayS(-3.0, 0.7, 0.34, 0.34, 0.6, 2), bayS(0.4, 0.7, 0.34, 0.34, 0.6, 2), bayS(1.1, 0.2, 0.1, 0.1, 0.6, 2)], 16), M.hull2, sd * 1.5, 0, 0, g);
    mesh(new THREE.CircleGeometry(0.22, 16), M.glow, sd * 1.5, 0.6, -3.31, g).rotation.y = Math.PI; mesh(BOX(0.2, 0.3, 1.8), M.dark, sd * 1.35, 0.85, -1.2, g);
    mesh(new THREE.SphereGeometry(0.05, 8, 6), sd < 0 ? M.red : M.green, sd * 1.62, y0 + 0.9, 2.2, g); [-2.4, 1.8].forEach((z) => mesh(CYL(0.08, 0.1, 0.38, 10), M.gear, sd * 1.2, 0.19, z, g)); });
  // the cargo ramp, lowered from the tail to the floor, and the dark hold behind it
  { const r = mesh(BOX(2.3, 0.08, 1.75), M.dark, 0, 0.32, -4.15, g); r.rotation.x = -0.33; mesh(new THREE.PlaneGeometry(2.3, 1.6), new THREE.MeshBasicMaterial({ color: 0x0c0d0f }), 0, 1.3, -3.39, g).rotation.y = Math.PI;
    [-1, 1].forEach((sd) => mesh(BOX(0.06, 0.04, 1.7), M.glowA, sd * 1.12, 0.38, -4.15, g).rotation.x = -0.33); mesh(BOX(2.0, 0.04, 0.04), M.glowA, 0, 2.15, -3.4, g); }
  [-1, 1].forEach((sd) => { const d = mesh(new THREE.PlaneGeometry(1.4, 0.36), bayDecal('EV-0408 · 3', 1.4, 0.36), sd * 1.61, y0 + 0.2, -0.4, g); d.rotation.y = sd * Math.PI / 2; });
  return { g };
}

// the status boards and console faces (redrawn a few times a second while you can see them)
function bayScreen(kind, c, t) {
  const g = c.getContext('2d'), w = c.width, h = c.height, A = '#F29A3C', P = '#F2C88F', B = '#6FB4FF', R = '#E0503A';
  g.fillStyle = '#05070a'; g.fillRect(0, 0, w, h);
  const doors = SBAY.doorT || 0, st = SBAY.seq ? SBAY.seq.k : '', run = SBAY.runState || 'docked';
  const head = (txt, col) => { g.fillStyle = col || A; g.fillRect(12, 12, 54, 30); g.fillRect(12, 12, w - 24, 8); g.font = `600 26px ${DISP}`; g.textBaseline = 'middle'; g.fillText(txt, 76, 34); };
  const line = (y, k, v, col) => { g.font = `500 22px ${DISP}`; g.fillStyle = '#D9B07E'; g.fillText(k, 24, y); g.fillStyle = col || P; g.textAlign = 'right'; g.fillText(v, w - 24, y); g.textAlign = 'left'; };
  if (kind === 'status') {
    head('BAY STATUS');
    line(74, 'Clamshell doors', doors < 0.01 ? 'Sealed' : doors > 0.99 ? 'Open · force field holding' : 'Cycling', doors < 0.01 ? P : B);
    line(104, 'Atmosphere', doors > 0.01 ? '101.2 kPa · field' : '101.3 kPa', P);
    line(134, 'Launch · pad A', run === 'docked' ? 'Docked · shore power' : run === 'away' ? 'Away' : 'Under power', run === 'docked' ? P : B);
    line(164, 'Shuttles · pads B, C', 'Docked · cold', P);
    line(194, 'Next launch', run === 'away' ? 'Recovery on call' : 'On call · flight control', P);
    for (let i = 0; i < 10; i++) { g.fillStyle = i % 3 ? A : '#C9683A'; g.fillRect(24 + i * ((w - 48) / 10), h - 34, (w - 48) / 10 - 6, 14 + 6 * Math.sin(t * 1.3 + i)); }
  } else if (kind === 'launch') {
    head('FLIGHT OPERATIONS', '#C9683A');
    [['A', 'LAUNCH', run], ['B', 'UTILITY', 'docked'], ['C', 'UTILITY', 'docked']].forEach(([p, n, s], i) => { const y = 66 + i * 50; g.fillStyle = s === 'docked' ? '#3a2f44' : B; g.fillRect(24, y, 60, 38); g.fillStyle = s === 'docked' ? P : '#000'; g.font = `700 28px ${DISP}`; g.fillText(p, 44, y + 20);
      g.fillStyle = P; g.font = `500 22px ${DISP}`; g.fillText(n, 100, y + 20); g.fillStyle = s === 'docked' ? '#D9B07E' : B; g.textAlign = 'right'; g.fillText(s === 'docked' ? 'ON PAD' : s === 'away' ? 'AWAY' : s.toUpperCase(), w - 24, y + 20); g.textAlign = 'left'; });
    const sx = 24 + ((t * 0.2) % 1) * (w - 48); g.fillStyle = 'rgba(111,180,255,0.4)'; g.fillRect(sx, h - 30, 4, 18); g.fillStyle = '#3a2f44'; g.fillRect(24, h - 22, w - 48, 3);
  } else if (kind === 'pads') {
    head('PADS · UMBILICALS');
    [['A', 'Power', B], ['A', 'Coolant', '#5fe07a'], ['A', 'Fuel', A], ['B', 'Power', B], ['C', 'Power', B]].forEach(([p, k, col], i) => line(70 + i * 28, `Pad ${p} · ${k}`, run !== 'docked' && p === 'A' ? 'Released' : 'Connected', run !== 'docked' && p === 'A' ? R : col));
  } else if (kind === 'booth') { // a flight controller's console: the bay from above, the lane, the craft, a traffic list
    g.strokeStyle = 'rgba(111,180,255,0.2)'; for (let x = 0; x < w; x += 24) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
    g.strokeStyle = A; g.lineWidth = 3; g.strokeRect(w * 0.08, h * 0.12, w * 0.5, h * 0.76); g.fillStyle = 'rgba(224,178,58,0.35)'; g.fillRect(w * 0.3, h * 0.2, w * 0.06, h * 0.68);
    const ry = h * (0.55 - (SBAY.runZ || 0) * 0.02); if (run !== 'away') { g.fillStyle = run === 'docked' ? P : B; g.fillRect(w * 0.29, ry - 22, w * 0.08, 44); }
    g.fillStyle = P; g.fillRect(w * 0.14, h * 0.62, w * 0.06, 26); g.fillRect(w * 0.46, h * 0.62, w * 0.06, 26);
    g.fillStyle = doors > 0.01 ? B : R; g.fillRect(w * 0.08, h * 0.86, w * 0.5, 8);
    for (let i = 0; i < 6; i++) { g.fillStyle = i % 2 ? A : '#C9683A'; g.fillRect(w * 0.64, h * 0.12 + i * 26, w * (0.12 + 0.18 * ((Math.sin(t * 0.7 + i * 1.3) + 1) / 2)), 18); }
    g.fillStyle = '#D9B07E'; g.font = `500 18px ${DISP}`; g.fillText(st ? 'SEQUENCE · ' + st.toUpperCase() : 'TRAFFIC CLEAR', w * 0.64, h * 0.86);
  }
}
// the tool shadow board: painted outlines of each tool, most of them hung in place
function bayShadowCanvas() {
  const c = cnv(512, 280), g = c.getContext('2d'), r = mulberry(88); g.fillStyle = '#c9c6bd'; g.fillRect(0, 0, 512, 280); g.fillStyle = '#1e2024'; g.fillRect(0, 0, 512, 28); g.fillStyle = '#F2C88F'; g.font = `600 20px ${DISP}`; g.fillText('BAY TOOLS · RETURN AFTER USE', 12, 20);
  for (let i = 0; i < 14; i++) { const x = 24 + (i % 7) * 70, y = 50 + Math.floor(i / 7) * 110, w = 18 + r() * 24, h = 60 + r() * 30;
    g.fillStyle = '#3b3e44'; g.fillRect(x, y, w, h); g.fillRect(x - 8, y, w + 16, 14); if (r() < 0.8) { g.fillStyle = i % 3 ? '#8a8f96' : '#c9683a'; g.fillRect(x + 2, y + 2, w - 4, h - 4); g.fillRect(x - 6, y + 2, w + 12, 10); } }
  return c;
}
function bayStarsCanvas() { const c = cnv(1024, 512), g = c.getContext('2d'), r = mulberry(7); g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 900; i++) { const b = 120 + r() * 135; g.fillStyle = `rgb(${b},${b},${Math.min(255, b + 20)})`; const s = r() < 0.05 ? 2 : 1; g.fillRect(r() * 1024, r() * 512, s, s); }
  const gr = g.createRadialGradient(700, 180, 0, 700, 180, 260); gr.addColorStop(0, 'rgba(90,110,170,0.16)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 1024, 512); return c; }
// a hanging pad sign: a letter on a lit panel
function baySignMat(t) { const c = cnv(256, 128), g = c.getContext('2d'); g.fillStyle = '#0a0b0d'; g.fillRect(0, 0, 256, 128); g.fillStyle = '#F29A3C'; g.fillRect(0, 0, 256, 10); g.fillRect(0, 118, 256, 10);
  g.fillStyle = '#F2C88F'; g.font = `700 72px ${DISP}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, 128, 68); return new THREE.MeshBasicMaterial({ map: tex(c), toneMapped: false }); }

// the floor under you in the bay: the booth's raised floor on the gallery
function bayFloor(n, x, z) { const b = ENG.bayBooth; return n === 7 && b && x > b[0] + 0.1 && x < b[1] - 0.05 && z > b[2] && z < b[3] - 0.05 ? 0.15 : 0; }

// everything in the bay but its shell (called from bayBuild, before the merge)
function bayFit(K7, K8) {
  const L7 = SBAY.L7, L8 = SBAY.L8, G7 = K7.root, DG8 = K8.root, H = SBAY.H, I = STD.inset, wz = (m) => m - 64, M = bayCraftMats(), wa = L8.wallAt;
  const at = (it) => { const [m, x] = it.c; return { x, z: wz(m), ry: Math.atan2(it.f[1], it.f[0]) }; }; // a layout item's centre and facing (its front +z in its own frame)
  const rect = (K, it, r) => { const P = it.poly.map(([m, x]) => [x, wz(m)]); for (let i = 0; i < 4; i++) { const A = P[i], B = P[(i + 1) % 4]; kitSeg(K, A[0], A[1], B[0], B[1], r === undefined ? 0.25 : r); } };
  const P = engPart, B = (w, h, d) => new THREE.BoxGeometry(w, h, d), Cy = (a, b, h, s) => new THREE.CylinderGeometry(a, b, h, s || 14);
  SBAY.faces = []; SBAY.beacons = []; SBAY.glows = [];

  // 1. the bay floor: its own painted plate
  { const t = tex(bayFloorCanvas(L8)); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.repeat.set(1 / 21.6, 1 / 32.9); t.offset.set(10.8 / 21.6, 135 / 32.9);
    SBAY.floor.material = new THREE.MeshStandardMaterial({ map: t, roughness: 0.62, metalness: 0.25, envMapIntensity: 0.22 }); }

  // 2-4. the craft on their pads (nose aft), each a moving part (the runabout flies)
  const itm = (k) => L8.items.find((i) => i.k === k);
  { const R = bayRunabout(DG8), p = at(itm('runabout')); R.g.position.set(p.x, 0, p.z); SBAY.run = R.g; SBAY.runGlows = R.glows; SBAY.runHome = [p.x, 0, p.z]; SBAY.runState = 'docked';
    const segs = []; const P0 = itm('runabout').poly.map(([m, x]) => [x * 0.95, wz(m)]); for (let i = 0; i < 4; i++) { const s = [P0[i][0], P0[i][1], P0[(i + 1) % 4][0], P0[(i + 1) % 4][1], 0.3]; segs.push(s); K8.segs.push(s); } SBAY.runSegs = segs;
    addHit(BOX(3.6, 2.6, 13), { station: 'bay:runabout' }, R.g, 0, 1.8, 0); }
  { const U = bayUtilityA(DG8), p = at(itm('utilityA')); U.g.position.set(p.x, 0, p.z); rect(K8, itm('utilityA')); addHit(BOX(3.4, 2.4, 7), { station: 'bay:utility' }, U.g, 0, 1.3, 0); }
  { const U = bayUtilityB(DG8), p = at(itm('utilityB')); U.g.position.set(p.x, 0, p.z); rect(K8, itm('utilityB')); addHit(BOX(3.3, 2.8, 6.6), { station: 'bay:utility' }, U.g, 0, 1.5, 0); }

  // 5. umbilical points at the pads' corners: a low box, three colour-coded quick-disconnects (power blue, coolant
  // green, fuel orange), a hinged cover
  { const blue = new THREE.MeshBasicMaterial({ color: 0x3d7fe0, toneMapped: false }), green = new THREE.MeshBasicMaterial({ color: 0x3fbf5a, toneMapped: false }), orange = new THREE.MeshBasicMaterial({ color: 0xe0862a, toneMapped: false });
    const places = []; [['runabout', 1], ['utilityA', 0.8], ['utilityB', 0.8]].forEach(([k]) => { const it = itm(k), [m, x] = it.c, hw = it.w / 2 + 0.25, hd = it.d / 2 - 1.0;
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => { const px = x + a * hw, pm = m + b * hd; if (Math.abs(px) > wa(pm) - 1.2) return; places.push({ x: px, z: wz(pm), ry: a < 0 ? Math.PI / 2 : -Math.PI / 2 }); }); });
    kitProps(K8, [P(RBOX(0.62, 0.34, 0.42, 0.03), ENGM.cab, 0, 0.17, 0), P(B(0.5, 0.02, 0.3), ENGM.dark, 0, 0.345, 0), P(Cy(0.04, 0.04, 0.06, 10), blue, -0.16, 0.37, 0.05), P(Cy(0.04, 0.04, 0.06, 10), green, 0, 0.37, 0.05), P(Cy(0.04, 0.04, 0.06, 10), orange, 0.16, 0.37, 0.05),
      P(B(0.56, 0.03, 0.08), MAT.hazard, 0, 0.2, 0.215)], places, 'bay umbilicals');
    places.forEach((q) => kitObs(K8, q.x, q.z, 0.35)); SBAY.umb = places; }
  // 6. umbilical reels (two, forward of pad A) with hoses run across the floor to the runabout's tail
  { const reels = L8.items.filter((i) => i.k === 'reel').map(at);
    kitProps(K8, [P(B(0.8, 0.08, 0.6), ENGM.dark, 0, 0.04, 0), P(B(0.06, 0.8, 0.5), ENGM.cab, -0.34, 0.44, 0), P(B(0.06, 0.8, 0.5), ENGM.cab, 0.34, 0.44, 0), P(Cy(0.34, 0.34, 0.04, 20).rotateZ(Math.PI / 2), ENGM.dark, -0.29, 0.5, 0), P(Cy(0.34, 0.34, 0.04, 20).rotateZ(Math.PI / 2), ENGM.dark, 0.29, 0.5, 0),
      P(Cy(0.26, 0.26, 0.54, 20).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x343a42, roughness: 0.6 }), 0, 0.5, 0), P(B(0.12, 0.12, 0.08), ENGM.amber, 0.36, 0.86, 0.2)], reels, 'bay reels');
    reels.forEach((q) => { kitObs(K8, q.x, q.z, 0.5); const hose = new THREE.MeshStandardMaterial({ color: q.x < 0 ? 0x2a5aa8 : 0xc56a22, roughness: 0.55 }), tx = q.x * 0.35, tz = wz(179.4);
      engTube(DG8, [q.x, 0.2, q.z + 0.3], [q.x, 0.05, q.z + 0.9], 0.045, hose); engTube(DG8, [q.x, 0.05, q.z + 0.9], [tx, 0.05, tz - 0.4], 0.045, hose); engTube(DG8, [tx, 0.05, tz - 0.4], [tx * 0.8, 0.95, tz + 0.3], 0.045, hose); }); }

  // 7. the service strip: rolling tool chests, spare-parts cages, a workbench with a vice and parts bins, a mobile work
  // platform (steps up to a railed deck), a landing-gear dolly, the fuel and coolant carts along the walls
  const place = (k) => L8.items.filter((i) => i.k === k).map((it) => { rect(K8, it, 0.2); return at(it); });
  kitProps(K8, [P(RBOX(1.3, 1.0, 0.6, 0.02), new THREE.MeshStandardMaterial({ color: 0x9a2f24, roughness: 0.4, metalness: 0.5 }), 0, 0.58, 0), ...[0.3, 0.52, 0.74, 0.92].map((y) => P(B(1.22, 0.012, 0.02), MAT.steel, 0, y, 0.305)), P(B(1.1, 0.03, 0.03), MAT.steel, 0, 1.0, 0.33),
    ...[-0.55, 0.55].flatMap((x) => [-0.22, 0.22].map((z) => P(Cy(0.04, 0.04, 0.05, 10).rotateX(Math.PI / 2), ENGM.dark, x, 0.05, z)))], place('toolchest'), 'bay tool chests');
  kitProps(K8, [P(B(2.4, 0.04, 1.1), ENGM.dark, 0, 0.02, 0), ...[-1.18, 1.18].flatMap((x) => [-0.53, 0.53].map((z) => P(B(0.05, 2.2, 0.05), ENGM.cab, x, 1.1, z))), P(B(2.4, 0.04, 1.1), ENGM.cab, 0, 2.2, 0),
    P(new THREE.PlaneGeometry(2.3, 2.1), new THREE.MeshStandardMaterial({ color: 0x6a6e73, roughness: 0.5, metalness: 0.8, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false }), 0, 1.1, 0.54),
    ...[0.6, 1.4].map((y) => P(B(2.3, 0.03, 1.0), ENGM.cab, 0, y, 0)), ...[[-0.7, 0.75, 0x7d838b], [0.1, 0.75, 0x5a6068], [0.7, 1.55, 0x8a7a5a], [-0.5, 1.55, 0x6a6e73]].map(([x, y, c]) => P(B(0.6, 0.35, 0.7), new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, metalness: 0.4 }), x, y + 0.2, 0))], place('cage'), 'bay parts cages');
  kitProps(K8, [P(B(2.4, 0.06, 0.8), ENGM.slab, 0, 0.92, 0), ...[-1.1, 1.1].map((x) => P(B(0.08, 0.9, 0.7), ENGM.cab, x, 0.45, 0)), P(B(2.2, 0.04, 0.6), ENGM.cab, 0, 0.3, 0),
    P(B(2.4, 0.9, 0.04), ENGM.dark, 0, 1.4, -0.38), ...[0, 1, 2, 3, 4, 5].map((i) => P(B(0.3, 0.16, 0.2), i % 2 ? MAT.hazard : ENGM.cab, -0.9 + i * 0.36, 1.25, -0.26)), P(B(0.18, 0.14, 0.24), MAT.steel, 0.85, 1.02, 0.2), P(B(0.3, 0.05, 0.12), MAT.steel, 0.85, 1.12, 0.2)], place('bench'), 'bay bench');
  kitProps(K8, [P(B(1.3, 0.12, 1.4), ENGM.cab, 0, 1.6, 0.5), ...[-0.6, 0.6].flatMap((x) => [-0.15, 1.15].map((z) => P(B(0.05, 1.6, 0.05), ENGM.rail, x, 0.8, z))), ...[0, 1, 2, 3, 4].map((i) => P(B(1.1, 0.04, 0.24), ENGM.tread, 0, 0.32 * (i + 1), -0.95 + i * 0.22)),
    P(B(1.3, 0.04, 0.04), ENGM.rail, 0, 2.65, 1.2), ...[-0.63, 0.63].map((x) => P(B(0.04, 0.04, 1.4), ENGM.rail, x, 2.65, 0.5)), ...[-0.63, 0.63].flatMap((x) => [-0.15, 1.2].map((z) => P(B(0.04, 1.05, 0.04), ENGM.rail, x, 2.15, z))), P(B(1.3, 0.05, 0.05), MAT.hazard, 0, 1.68, -0.18),
    ...[-0.55, 0.55].flatMap((x) => [-1.1, 1.15].map((z) => P(Cy(0.06, 0.06, 0.08, 10).rotateZ(Math.PI / 2), ENGM.dark, x, 0.06, z)))], place('platform'), 'bay work platform');
  kitProps(K8, [P(B(1.4, 0.18, 1.8), new THREE.MeshStandardMaterial({ color: 0xc98a2e, roughness: 0.5, metalness: 0.4 }), 0, 0.3, 0), P(B(0.5, 0.5, 0.5), ENGM.dark, 0, 0.64, 0.2), P(Cy(0.22, 0.22, 0.24, 18).rotateZ(Math.PI / 2), SBC.gear, 0, 0.64, -0.5),
    P(B(0.06, 0.7, 0.06), ENGM.rail, -0.5, 0.75, 0.85), P(B(0.06, 0.7, 0.06), ENGM.rail, 0.5, 0.75, 0.85), P(B(1.06, 0.06, 0.06), ENGM.rail, 0, 1.1, 0.85), ...[-0.6, 0.6].flatMap((x) => [-0.75, 0.75].map((z) => P(Cy(0.08, 0.08, 0.1, 10).rotateZ(Math.PI / 2), ENGM.dark, x, 0.1, z)))], place('dolly'), 'bay gear dolly');
  const cart = (col, tag) => [P(RBOX(1.6, 0.9, 0.7, 0.04), new THREE.MeshStandardMaterial({ color: col, roughness: 0.45, metalness: 0.4 }), 0, 0.6, 0), P(Cy(0.3, 0.3, 1.3, 18).rotateZ(Math.PI / 2), MAT.steel, 0, 1.2, -0.05), P(B(0.4, 0.25, 0.04), tag, 0.4, 0.75, 0.36),
    ...[-0.65, 0.65].flatMap((x) => [-0.26, 0.26].map((z) => P(Cy(0.07, 0.07, 0.06, 10).rotateX(Math.PI / 2), ENGM.dark, x, 0.08, z))), P(B(0.05, 0.6, 0.05), ENGM.rail, -0.85, 1.0, 0), P(B(0.05, 0.05, 0.5), ENGM.rail, -0.85, 1.3, 0)];
  kitProps(K8, cart(0xb5651d, new THREE.MeshBasicMaterial({ color: 0xe0862a, toneMapped: false })), place('fuelcart'), 'bay fuel cart');
  kitProps(K8, cart(0x2f7a4a, new THREE.MeshBasicMaterial({ color: 0x3fbf5a, toneMapped: false })), place('coolcart'), 'bay coolant cart');

  // 8. the cargo lift to Deck 9: four bollards with lit tops round the platform, a control pedestal
  { const [m, x] = L8.lift.c, h = L8.lift.w / 2 + 0.45, bol = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => ({ x: x + a * h, z: wz(m + b * h), ry: 0 }));
    kitProps(K8, [P(Cy(0.11, 0.13, 0.9, 14), new THREE.MeshStandardMaterial({ color: 0xc98a2e, roughness: 0.5, metalness: 0.4 }), 0, 0.45, 0), P(Cy(0.09, 0.09, 0.08, 14), ENGM.amber, 0, 0.94, 0), P(Cy(0.115, 0.115, 0.05, 14), ENGM.dark, 0, 0.6, 0)], bol, 'bay lift bollards');
    bol.forEach((q) => kitObs(K8, q.x, q.z, 0.25));
    const pd = group(x + h + 0.5, 0, wz(m - h), -Math.PI / 2, DG8); mesh(RBOX(0.5, 1.05, 0.4, 0.03), ENGM.cab, 0, 0.525, 0, pd); const f = cnv(256, 160); bayScreen('pads', f, 0);
    const pm = new THREE.MeshBasicMaterial({ map: tex(f), toneMapped: false }); const sc = mesh(new THREE.PlaneGeometry(0.4, 0.25), pm, 0, 1.0, 0.18, pd); sc.rotation.x = -0.5; SBAY.liftFace = { c: f, m: pm };
    kitObs(K8, x + h + 0.5, wz(m - h), 0.35); addHit(BOX(0.7, 1.3, 0.7), { station: 'bay:lift' }, pd, 0, 0.65, 0); }

  // 9-10. structure: ribs up the walls every 4 m, trusses across the ceiling; the high-bay lamps hang under them
  { const ribs = [], m0 = 168; for (let m = m0; m < 197; m += 4) [-1, 1].forEach((sd) => { const x = sd * (wa(m) - I - 0.12), d = (wa(m + 0.5) - wa(m - 0.5)), ry = Math.atan2(sd * d, 1); ribs.push({ x, z: wz(m), ry: sd < 0 ? -ry : ry }); });
    kitProps(K8, [P(RBOX(0.36, H - 0.05, 0.24, 0.02), ENGM.dark, 0, (H - 0.05) / 2, 0), P(B(0.4, 0.3, 0.3), ENGM.cab, 0, STD.deck - 0.9, 0), P(B(0.4, 0.3, 0.3), ENGM.cab, 0, H - 0.4, 0)], ribs, 'bay ribs');
    for (let m = m0; m < 197; m += 4) { const w = 2 * (Math.min(wa(m), 10.8) - I - 0.25); mesh(B(w, 0.42, 0.28), ENGM.dark, 0, H - 0.21, wz(m), DG8); mesh(B(w, 0.06, 0.34), ENGM.cab, 0, H - 0.44, wz(m), DG8); }
    [-4.6, 4.6].forEach((x) => mesh(B(0.3, 0.3, 30.5), ENGM.dark, x, H - 0.15, wz(182), DG8)); }
  // 11. wall floods aimed in under the craft (they light the hulls' undersides and the pads)
  { const fl = []; for (const m of [177, 183, 189]) [-1, 1].forEach((sd) => { const x = sd * (wa(m) - I - 0.22); fl.push({ x, z: wz(m), ry: -sd * Math.PI / 2 }); ENG.lights.push([x - sd * 0.5, deckY(8) + 2.2, wz(m), 0.55, 'B', 'o', [1.0, 0.97, 0.92], 9]); });
    kitProps(K8, [P(B(0.22, 0.14, 0.12), ENGM.dark, 0, 2.3, 0), P(RBOX(0.42, 0.26, 0.2, 0.03).clone().rotateX(-0.6), ENGM.cab, 0, 2.2, 0.16), P(new THREE.PlaneGeometry(0.36, 0.2).rotateX(-0.6 - Math.PI / 2 + Math.PI / 2), SBM.lamp, 0, 2.18 - 0.06, 0.27)], fl, 'bay floods'); }
  // 12. extinguishers every 8 m along the walls on both levels, suppression bottles in racks at the forward corners
  { const ex8 = [], ex7 = []; for (const m of [171, 179.2, 187, 194.5]) [-1, 1].forEach((sd) => ex8.push({ x: sd * (wa(m) - I - 0.1), z: wz(m), ry: -sd * Math.PI / 2 }));
    for (const m of [178, 190]) [-1, 1].forEach((sd) => ex7.push({ x: sd * (wa(m) - I - 0.1), z: wz(m), ry: -sd * Math.PI / 2 }));
    const red = new THREE.MeshStandardMaterial({ color: 0xb3261e, roughness: 0.35, metalness: 0.3 }), ext = [P(B(0.36, 0.06, 0.12), ENGM.dark, 0, 0.55, 0.02), P(Cy(0.08, 0.08, 0.5, 14), red, 0, 0.9, 0.1), P(Cy(0.03, 0.05, 0.1, 10), ENGM.dark, 0, 1.2, 0.1), P(B(0.22, 0.3, 0.01), new THREE.MeshBasicMaterial({ color: 0xe0503a, toneMapped: false }), 0, 1.5, 0.01)];
    kitProps(K8, ext, ex8, 'bay extinguishers'); kitProps(K7, ext, ex7, 'bay extinguishers 7');
    const bot = [-1, 1].map((sd) => ({ x: sd * (wa(168.6) - I - 0.25), z: wz(168.6), ry: -sd * Math.PI / 2 })); kitProps(K8, [P(B(1.4, 0.08, 0.4), ENGM.dark, 0, 0.04, 0), ...[-0.45, 0, 0.45].flatMap((x) => [P(Cy(0.17, 0.17, 1.5, 16), red, x, 0.8, 0), P(Cy(0.06, 0.1, 0.16, 10), MAT.steel, x, 1.63, 0)]), P(B(1.4, 0.05, 0.05), MAT.steel, 0, 1.2, 0.18), P(B(1.4, 0.05, 0.05), MAT.steel, 0, 0.5, 0.18)], bot, 'bay suppression');
    bot.forEach((q) => kitObs(K8, q.x, q.z, 0.4)); }
  // 13. emergency lighting strips: along the catwalks' wall bases and the mezzanine, and along the door track
  { const strip = (DG, A, B2, y) => { const L = Math.hypot(B2[0] - A[0], B2[1] - A[1]); mesh(BOX(0.03, 0.02, L), STRIP, (A[0] + B2[0]) / 2, y, (A[1] + B2[1]) / 2, DG).rotation.y = Math.atan2(B2[0] - A[0], B2[1] - A[1]); };
    [-1, 1].forEach((sd) => { const pts = [166.1, 178, 188, 194, 196].map((m) => [sd * (wa(m) - I - 0.04), wz(m)]); for (let i = 0; i + 1 < pts.length; i++) { strip(G7, pts[i], pts[i + 1], 0.06); strip(DG8, pts[i], pts[i + 1], 0.06); } });
    strip(DG8, [-SBAY.aftHalf + 0.5, wz(199) - 0.45], [SBAY.aftHalf - 0.5, wz(199) - 0.45], 0.012); }

  // 14. the clamshell doors (built closed in the shell): ribs, a seam light, hazard edges; beyond them the hull's
  // thickness, the stars, and the force field that holds the air while they're open
  SBAY.leaves.forEach((lg, k) => { const w = SBAY.aftHalf * 2 - 0.7, h = SBAY.dH / 2 + 0.05;
    for (let x = -w / 2 + 1; x < w / 2; x += 2) mesh(B(0.24, h - 0.2, 0.12), ENGM.dark, x, k ? -h / 2 : h / 2, -0.2, lg);
    mesh(B(w, 0.16, 0.1), MAT.hazard, 0, k ? -h + 0.1 : h - 0.1, -0.18, lg); mesh(B(w - 0.4, 0.035, 0.03), ENGM.amber, 0, k ? -h + 0.2 : h - 0.2, -0.24, lg); });
  { const z0 = wz(199), w = SBAY.aftHalf * 2 - 0.9, h = SBAY.dH; [[0, -0.2, w + 1.6, 0.4], [0, h + 0.2, w + 1.6, 0.4]].forEach(([x, y, ww, hh]) => mesh(B(ww, hh, 3), SBC.dark, x, y, z0 + 1.6, DG8)); [-1, 1].forEach((sd) => mesh(B(0.4, h + 0.8, 3), SBC.dark, sd * (w / 2 + 0.2), h / 2, z0 + 1.6, DG8));
    const st = mesh(new THREE.PlaneGeometry(90, 45), new THREE.MeshBasicMaterial({ map: tex(bayStarsCanvas()), toneMapped: false, fog: false }), 0, h / 2, z0 + 40, DG8); st.rotation.y = Math.PI; SBAY.stars = st;
    SBAY.field = mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: 0x4a9cff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }), 0, h / 2, z0 + 0.35, DG8); SBAY.field.visible = false; }

  // 15. beacons: red ones over the doors' corners, amber over the stair feet; they turn while the doors cycle or a
  // craft is under power
  { const mk = (DG, x, y, z, col) => { const b = group(x, y, z, 0, DG); mesh(Cy(0.11, 0.13, 0.08, 14), ENGM.dark, 0, 0.04, 0, b); const dome = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.35, toneMapped: false, depthWrite: false });
      mesh(new THREE.SphereGeometry(0.1, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), dome, 0, 0.08, 0, b); const lens = group(0, 0.12, 0, 0, b); mesh(B(0.04, 0.07, 0.1), new THREE.MeshBasicMaterial({ color: col, toneMapped: false }), 0.04, 0, 0, lens);
      const beam = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }); const cone = mesh(new THREE.ConeGeometry(0.5, 2.4, 16, 1, true), beam, 1.25, 0, 0, lens); cone.rotation.z = Math.PI / 2;
      SBAY.beacons.push({ lens, dome, beam, col }); return b; };
    [-1, 1].forEach((sd) => { mk(DG8, sd * (SBAY.aftHalf - 0.25), SBAY.dH + 0.05, wz(199) - 0.55, 0xff3a2a).rotation.x = 0; mk(DG8, sd * 7.8, STD.deck - 0.75 - 0.16, wz(174.2), 0xf29a3c).rotation.x = Math.PI; }); }
  // 16. hanging pad signs: A from the ceiling over the runabout, B and C from the catwalks' edges
  { const sign = (DG, t, x, y, z, rod) => { const g = group(x, y, z, 0, DG), mt = baySignMat(t); mesh(RBOX(1.3, 0.62, 0.1, 0.02), ENGM.dark, 0, 0, 0, g); [-1, 1].forEach((s) => { const p = mesh(new THREE.PlaneGeometry(1.2, 0.56), mt, 0, 0, s * 0.052, g); p.rotation.y = s < 0 ? Math.PI : 0; });
      [-0.45, 0.45].forEach((dx) => mesh(Cy(0.012, 0.012, rod, 6), ENGM.rail, dx, 0.31 + rod / 2, 0, g)); SBAY.glows.push(mt); };
    sign(DG8, 'PAD A', 0, H - 2.0, wz(180.2), 1.5); sign(DG8, 'PAD B', -7.6, STD.deck - 1.5, wz(184), 0.6); sign(DG8, 'PAD C', 7.6, STD.deck - 1.5, wz(184), 0.6); }

  // 17. the forward bulkhead's boards: bay status and flight operations on the gallery, the tool shadow board and the
  // pads' umbilical board on the floor; a lit atmosphere panel beside the door from engineering
  const board = (DG, d, kind, y0off) => { const [m0, x0] = d.a, [, x1] = d.b, w = Math.abs(x1 - x0), h = d.y1 - d.y0, cx = (x0 + x1) / 2, z = wz(m0) + I + 0.05;
    mesh(RBOX(w + 0.14, h + 0.14, 0.07, 0.02), MAT.gunDark, cx, (d.y0 + d.y1) / 2, z, DG);
    const c = kind === 'shadow' ? bayShadowCanvas() : cnv(Math.round(w * 220), Math.round(h * 220)); if (kind !== 'shadow') bayScreen(kind, c, 0);
    const mt = kind === 'shadow' ? new THREE.MeshStandardMaterial({ map: tex(c), roughness: 0.7 }) : new THREE.MeshBasicMaterial({ map: tex(c), toneMapped: false }); mesh(new THREE.PlaneGeometry(w, h), mt, cx, (d.y0 + d.y1) / 2, z + 0.04, DG);
    if (kind !== 'shadow') SBAY.faces.push({ c, m: mt, kind }); addHit(BOX(w + 0.2, h + 0.2, 0.4), { station: 'bay:' + (kind === 'shadow' ? 'tools' : 'status') }, DG, cx, (d.y0 + d.y1) / 2, z + 0.2); };
  L7.displays.forEach((d) => board(G7, d, d.k)); L8.displays.forEach((d) => board(DG8, d, d.k));
  if (SBAY.liftFace) SBAY.faces.push({ c: SBAY.liftFace.c, m: SBAY.liftFace.m, kind: 'pads' });
  { const c = cnv(256, 96), g = c.getContext('2d'); const draw = () => { const open = (SBAY.doorT || 0) > 0.01; g.fillStyle = '#05070a'; g.fillRect(0, 0, 256, 96); g.fillStyle = open ? '#6FB4FF' : '#5fe07a'; g.fillRect(10, 10, 26, 76);
      g.font = `600 24px ${DISP}`; g.textBaseline = 'middle'; g.fillText('ATMOSPHERE', 48, 30); g.fillStyle = '#F2C88F'; g.font = `500 20px ${DISP}`; g.fillText(open ? 'FORCE FIELD HOLDING' : 'NOMINAL · 101.3 kPa', 48, 64); };
    draw(); const mt = new THREE.MeshBasicMaterial({ map: tex(c), toneMapped: false }); const z = wz(166.1) + I + 0.06; mesh(RBOX(0.62, 0.26, 0.05, 0.015), MAT.gunDark, 1.35, 1.55, z, G7); mesh(new THREE.PlaneGeometry(0.56, 0.21), mt, 1.35, 1.55, z + 0.03, G7);
    SBAY.atmo = { c, m: mt, draw }; }

  // 18. the gallery's wall fittings: emergency suits in a glass-fronted locker, hard hats on hooks
  { const it = L7.items.find((i) => i.k === 'suits'), p = at(it), lk = group(p.x, 0, p.z, p.ry, G7); mesh(RBOX(it.w, 2.2, it.d, 0.03), ENGM.cab, 0, 1.1, 0, lk); mesh(B(it.w - 0.12, 2.0, 0.02), ENGM.dark, 0, 1.1, it.d / 2 - 0.04, lk);
    const suit = new THREE.MeshStandardMaterial({ color: 0xd8d2c4, roughness: 0.7 }); [-0.75, 0, 0.75].forEach((x) => { mesh(Cy(0.2, 0.17, 0.9, 12), suit, x, 1.2, 0.02, lk); mesh(new THREE.SphereGeometry(0.15, 14, 10), new THREE.MeshStandardMaterial({ color: 0x9fb4c4, roughness: 0.15, metalness: 0.6 }), x, 1.85, 0.03, lk); mesh(B(0.3, 0.04, 0.02), MAT.hazard, x, 1.45, 0.2, lk); });
    mesh(B(it.w - 0.12, 2.0, 0.01), GLASS, 0, 1.1, it.d / 2 + 0.005, lk); mesh(B(0.5, 0.12, 0.01), new THREE.MeshBasicMaterial({ color: 0xe0503a, toneMapped: false }), 0, 2.32, it.d / 2, lk); rect(K7, it, 0.2);
    const ht = L7.items.find((i) => i.k === 'hardhats'), q = at(ht), hk = group(q.x, 0, q.z, q.ry, G7); mesh(B(ht.w, 0.06, 0.06), MAT.steel, 0, 1.6, 0, hk);
    const hat = new THREE.MeshStandardMaterial({ color: 0xd6a21e, roughness: 0.4 }); [-0.4, 0, 0.4].forEach((x, i) => { if (i === 1) return; mesh(B(0.03, 0.1, 0.1), MAT.steel, x, 1.55, 0.06, hk); const h2 = mesh(new THREE.SphereGeometry(0.15, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), hat, x, 1.4, 0.16, hk); h2.rotation.x = -0.25; mesh(Cy(0.17, 0.17, 0.02, 14), hat, x, 1.4, 0.16, hk); });
    // a hand-tool shadow board on the starboard catwalk wall
    const sb = group(9.95, 0, wz(184), -Math.PI / 2 - 0.07, G7); mesh(B(1.4, 0.8, 0.03), new THREE.MeshStandardMaterial({ map: tex(bayShadowCanvas()), roughness: 0.7 }), 0, 1.5, 0, sb); }

  // 19. the flight-control booth (Deck 7, port, over the service strip): a raised floor, glass on its aft and inboard
  // sides, consoles facing aft and inboard, two chairs, a coffee station, a headset rack, a clipboard rail along the sill
  { const it = L7.items.find((i) => i.k === 'booth'), xs = it.poly.map(([, x]) => x), ms = it.poly.map(([m]) => m), x0 = Math.min(...xs) - 0.2, x1 = Math.max(...xs), z0 = wz(Math.min(...ms)) - 0.3, z1 = wz(Math.max(...ms));
    ENG.bayBooth = [x0, x1, z0, z1]; const bh = 2.75, fl = 0.15, dz = wz(it.door[0]);
    const flm = mesh(B(x1 - x0 - 0.05, fl, z1 - z0 - 0.05), ENGM.cab, (x0 + x1) / 2, fl / 2, (z0 + z1) / 2, G7); mesh(B(x1 - x0, 0.004, z1 - z0), ENGM.floor, (x0 + x1) / 2, fl + 0.002, (z0 + z1) / 2, G7);
    mesh(B(x1 - x0, 0.12, z1 - z0), ENGM.dark, (x0 + x1) / 2, bh + 0.06, (z0 + z1) / 2, G7); const ceil = mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), ENGM.ceil, (x0 + x1) / 2, bh - 0.001, (z0 + z1) / 2, G7); ceil.rotation.x = Math.PI / 2;
    // the glazed sides: a solid sill, glass, a header, mullions every 1.2 m (and a door in the inboard side)
    const side = (A, Bp, gap) => { const L = Math.hypot(Bp[0] - A[0], Bp[1] - A[1]), dir = [(Bp[0] - A[0]) / L, (Bp[1] - A[1]) / L], ry = Math.atan2(dir[0], dir[1]) + Math.PI / 2;
      const runs = gap ? [[0, gap[0]], [gap[1], L]] : [[0, L]];
      runs.forEach(([a, b]) => { const c = (a + b) / 2, cx = A[0] + dir[0] * c, cz = A[1] + dir[1] * c, w = b - a; if (w < 0.05) return;
        const sill = mesh(B(w, 0.9, 0.12), ENGM.cab, cx, 0.45, cz, G7); sill.rotation.y = ry; const gl = mesh(B(w, 1.65, 0.02), GLASS, cx, 0.9 + 0.825, cz, G7); gl.rotation.y = ry;
        mesh(B(w, 0.06, 0.2), ENGM.dark, cx, 0.92, cz, G7).rotation.y = ry; // the sill's top
        for (let s = a; s <= b + 0.01; s += Math.max(0.6, (b - a) / Math.max(1, Math.round((b - a) / 1.2)))) mesh(B(0.07, bh - 0.9, 0.1), ENGM.dark, A[0] + dir[0] * s, 0.9 + (bh - 0.9) / 2, A[1] + dir[1] * s, G7).rotation.y = ry;
        kitSeg(K7, A[0] + dir[0] * a, A[1] + dir[1] * a, A[0] + dir[0] * b, A[1] + dir[1] * b, 0.25); });
      const hd = mesh(B(L, 0.18, 0.14), ENGM.dark, (A[0] + Bp[0]) / 2, bh - 0.09, (A[1] + Bp[1]) / 2, G7); hd.rotation.y = ry; };
    side([x0, z1], [x1, z1]); side([x1, z0], [x1, z1], [dz - z0 - 0.55, dz - z0 + 0.55]);
    SBAY.boothDoor = doorAt(x1, dz, Math.PI / 2, 'FLIGHT CONTROL', 'bay:boothdoor', true, true, G7, 7, 1.0);
    // the consoles: two along the aft glass facing aft, one along the inboard glass facing inboard
    const con = (x, z, ry) => { const g = group(x, fl, z, ry, G7); mesh(RBOX(1.4, 0.78, 0.6, 0.03), ENGM.cab, 0, 0.39, -0.05, g); const top = mesh(RBOX(1.44, 0.05, 0.66, 0.02), ENGM.dark, 0, 0.8, 0, g); top.rotation.x = 0.12;
      const c = cnv(512, 256); bayScreen('booth', c, 0); const mt = new THREE.MeshBasicMaterial({ map: tex(c), toneMapped: false }); const s = mesh(new THREE.PlaneGeometry(1.2, 0.5), mt, 0, 0.83, 0.02, g); s.rotation.x = -Math.PI / 2 + 0.12;
      const up = mesh(RBOX(1.0, 0.42, 0.05, 0.02), MAT.gunDark, 0, 1.16, 0.22, g); const c2 = cnv(400, 168); bayScreen('booth', c2, 1); const m2 = new THREE.MeshBasicMaterial({ map: tex(c2), toneMapped: false }); mesh(new THREE.PlaneGeometry(0.92, 0.36), m2, 0, 1.16, 0.25, g).rotation.y = Math.PI;
      SBAY.faces.push({ c, m: mt, kind: 'booth' }, { c: c2, m: m2, kind: 'booth' }); addHit(BOX(1.5, 1.2, 0.8), { station: 'bay:booth' }, g, 0, 0.6, 0); kitObs(K7, x, z, 0.5);
      ENG.lights.push([x, deckY(7) + fl + 1.0, z, 0.15, 'F', 'o', [1.0, 0.65, 0.3], 3]); return g; };
    con(-9.65, z1 - 0.5, 0); con(-7.95, z1 - 0.5, 0); con(x1 - 0.5, dz + 1.45, Math.PI / 2);
    kitProps(K7, [P(Cy(0.26, 0.26, 0.08, 16), ENGM.dark, 0, 0.47 + fl, 0), P(Cy(0.04, 0.04, 0.4, 8), MAT.steel, 0, 0.25 + fl, 0), P(Cy(0.3, 0.3, 0.04, 5), ENGM.dark, 0, 0.04 + fl, 0), P(RBOX(0.46, 0.5, 0.08, 0.03), ENGM.dark, 0, 0.78 + fl, -0.22)], [{ x: -9.65, z: z1 - 1.25, ry: 0 }, { x: -7.95, z: z1 - 1.3, ry: 0.3 }], 'bay booth chairs');
    // the coffee station and headset rack against the forward wall; the clipboard rail along the aft sill
    { const g = group(-9.2, fl, z0 + 0.62, 0, G7); mesh(RBOX(1.3, 0.9, 0.55, 0.03), ENGM.cab, 0, 0.45, 0, g); mesh(B(1.34, 0.04, 0.6), ENGM.slab, 0, 0.92, 0, g); mesh(RBOX(0.34, 0.45, 0.3, 0.03), ENGM.dark, -0.35, 1.17, -0.05, g); mesh(B(0.08, 0.05, 0.02), ENGM.amber, -0.35, 1.3, 0.11, g);
      mesh(Cy(0.09, 0.08, 0.18, 14), GLASS, -0.35, 1.03, 0.04, g); [0.1, 0.25, 0.4].forEach((x) => mesh(Cy(0.04, 0.035, 0.09, 12), CERAMIC, x, 0.985, 0.08, g));
      mesh(B(0.5, 0.04, 0.12), MAT.steel, 0.95, 1.45, -0.22, g); [0.8, 0.95, 1.1].forEach((x) => { const hs = mesh(new THREE.TorusGeometry(0.08, 0.012, 6, 16, Math.PI), ENGM.dark, x, 1.35, -0.18, g); mesh(B(0.04, 0.06, 0.03), ENGM.dark, x - 0.08, 1.3, -0.17, g); });
      kitObs(K7, -9.2, z0 + 0.62, 0.55); addHit(BOX(1.3, 1.2, 0.7), { station: 'bay:coffee' }, g, 0, 0.6, 0); }
    mesh(B(2.8, 0.03, 0.03), MAT.steel, -8.8, 0.98 + 0.0, z1 - 0.12, G7); [-9.8, -9.2, -8.3, -7.6].forEach((x, i) => { const cb = mesh(B(0.24, 0.32, 0.012), i % 2 ? CERAMIC : new THREE.MeshStandardMaterial({ color: 0x8a6a42, roughness: 0.7 }), x, 0.82, z1 - 0.115, G7); cb.rotation.x = 0.08; });
    if (typeof crewPlace === 'function') crewPlace(K7, [{ x: -9.65, z: z1 - 1.25, y: fl, ry: 0, pose: 'sit', dept: 'ops' }, { x: -7.95, z: z1 - 1.3, y: fl, ry: 0.3, pose: 'sit', dept: 'command' }], 'bay booth crew', 31, '7-bay'); // the flight controllers (crew.js)
    [[-9.2, (z0 + z1) / 2 - 0.4], [-8.0, (z0 + z1) / 2 + 1.2]].forEach(([x, z]) => { kitDown(K7, x, z, bh); ENG.lights.push([x, deckY(7) + bh - 0.01, z, 1.0, 'F', 'd', null, 6]); }); }

  // the floor crew: one at the workbench, one at the runabout's hatch with a pad, one checking pad B's umbilicals
  if (typeof crewPlace === 'function') { const bn = L8.items.find((i) => i.k === 'bench'); crewPlace(K8, [crewAt(bn, 'ops', 0.45), { x: SBAY.runHome[0] - 2.35, z: SBAY.runHome[2] + 1.55, ry: 2.69, pose: 'stand', dept: 'ops' }, { x: -3.55, z: wz(183.4), ry: -Math.PI * 0.75, pose: 'stand', dept: 'sci' }], 'bay crew', 32, '8-bay'); }
  // the stations
  STATIONS['bay:booth'] = { title: 'Flight control', role: 'Shuttlebay · Deck 7', panel: () => { const run = SBAY.runState, busy = !!SBAY.seq, open = (SBAY.doorT || 0) > 0.99;
    return { read: [['Clamshell doors', (SBAY.doorT || 0) < 0.01 ? 'Sealed' : open ? 'Open · force field up' : 'Cycling'], ['Launch', run === 'docked' ? 'On pad A · shore power' : run === 'away' ? 'Away from the ship' : 'Under power'], ['Shuttles', 'Pads B and C · cold']],
      note: busy ? 'A sequence is running: watch from the window.' : 'Depart sends the launch out through the doors; recover brings it back in. The doors open and close round it.',
      acts: busy ? [] : [run === 'docked' ? { label: 'Send the launch out', fn: () => baySequence('launch') } : { label: 'Recover the launch', fn: () => baySequence('recover') }, { label: open ? 'Close the bay doors' : 'Open the bay doors', fn: () => baySequence(open ? 'close' : 'open') }] }; } };
  STATIONS['bay:status'] = { title: 'Bay status', role: 'Shuttlebay', panel: () => ({ read: [['Doors', (SBAY.doorT || 0) < 0.01 ? 'Sealed' : 'Open · force field'], ['Atmosphere', '101.3 kPa'], ['Launch', SBAY.runState === 'away' ? 'Away' : SBAY.runState === 'docked' ? 'Pad A' : 'Under power']], note: 'Flight control (the booth on the gallery, port side) runs launches and recoveries.', acts: [] }) };
  STATIONS['bay:runabout'] = { title: 'Launch EV-0408 · 1', role: 'Pad A', panel: () => ({ read: [['Length', '13.5 m'], ['Crew', 'Two, up to six aboard'], ['Status', SBAY.runState === 'docked' ? 'Docked · umbilicals connected' : 'Under power']], note: 'The ship’s long-range launch: a glazed cockpit, two engine pods on pylons, a sensor blister under the nose. Its hatch is on the port side.', acts: [] }) };
  STATIONS['bay:utility'] = { title: 'Utility shuttle', role: 'Pads B and C', panel: () => ({ read: [['Pad B', 'Wedge-bodied shuttle · 7.2 m'], ['Pad C', 'Cargo shuttle · 6.8 m · ramp down']], note: 'Short-hop craft for crew and cargo. Both cold on their pads, umbilicals connected.', acts: [] }) };
  STATIONS['bay:lift'] = { title: 'Cargo lift', role: 'Shuttlebay · to Deck 9', panel: () => ({ read: [['Platform', '2.6 m square, flush with the floor'], ['Below', 'Shuttle maintenance, Deck 9']], note: 'Deck 9 is not fitted out yet, so the lift stays at the bay floor.', acts: [] }) };
  STATIONS['bay:tools'] = { title: 'Shadow board', role: 'Shuttlebay', panel: () => ({ read: [['Tools', '11 of 14 on the board']], note: 'Every tool has its painted outline, so a missing one shows at a glance.', acts: [] }) };
  STATIONS['bay:coffee'] = { title: 'Coffee station', role: 'Flight control', panel: () => ({ read: [['Pot', 'Half full · still warm']], note: 'Long recoveries run on this.', acts: [] }) };
  STATIONS['bay:boothdoor'] = { title: 'Flight control', role: 'Shuttlebay gallery', panel: () => ({ read: [['Inside', 'The flight controllers’ consoles, over the bay']], note: 'Walk up to the door to go in.', acts: [] }) };
  ENG.rooms[7].unshift({ label: 'Flight control', test: (x, z) => { const b = ENG.bayBooth; return b && x > b[0] && x < b[1] && z > b[2] && z < b[3]; } });
}

// ---------- the bay's sound (Grok's brief: ventilation hum, radio chatter from the booth, door motors, the clank of
// umbilicals letting go): synthesised, like the rest of sound.js; quiet, and only while you're in the bay ----------
function baySound(dt) {
  if (typeof AC === 'undefined' || !AC || !noiseBuf || !soundOn) return;
  const t0 = AC.currentTime, S = SBAY.snd || (SBAY.snd = { next: 6 });
  if (!S.amb) { // the hall's air: broadband rush through a low band, and a faint mains hum
    const n = AC.createBufferSource(); n.buffer = noiseBuf; n.loop = true; const bp = AC.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 260; bp.Q.value = 0.6;
    const o = AC.createOscillator(); o.type = 'sine'; o.frequency.value = 59.6; const og = AC.createGain(); og.gain.value = 0.25;
    S.amb = AC.createGain(); S.amb.gain.value = 0; n.connect(bp); bp.connect(S.amb); o.connect(og); og.connect(S.amb); S.amb.connect(master); n.start(t0, Math.random() * 3); o.start(t0);
    S.motor = AC.createGain(); S.motor.gain.value = 0; const mo = AC.createOscillator(); mo.type = 'sawtooth'; mo.frequency.value = 46; const lp = AC.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 160;
    mo.connect(lp); lp.connect(S.motor); S.motor.connect(master); mo.start(t0); S.mo = mo;
    S.eng = AC.createGain(); S.eng.gain.value = 0; const eo = AC.createOscillator(); eo.type = 'triangle'; eo.frequency.value = 180; const ef = AC.createBiquadFilter(); ef.type = 'bandpass'; ef.frequency.value = 600; ef.Q.value = 0.8;
    eo.connect(ef); ef.connect(S.eng); S.eng.connect(master); eo.start(t0); S.eo = eo; }
  const here = SBAY.g8.visible, k = SBAY.doorT || 0, moving = !!SBAY.seq && k > 0.002 && k < 0.998, st = SBAY.runState;
  S.amb.gain.setTargetAtTime(here ? 0.09 : 0, t0, 0.6);
  S.motor.gain.setTargetAtTime(here && moving ? 0.07 : 0, t0, 0.25); S.mo.frequency.setTargetAtTime(moving ? 44 + 10 * Math.sin(k * Math.PI) : 40, t0, 0.3);
  const pw = here && st !== 'docked' && st !== 'away' ? 1 : 0, lift = st === 'departing' || st === 'approaching' ? 1 : 0;
  S.eng.gain.setTargetAtTime(pw * (0.035 + 0.03 * lift), t0, 0.4); S.eo.frequency.setTargetAtTime(180 + 260 * lift + 60 * pw, t0, 0.8);
  if (S.st !== st) { if (S.st === 'docked' && st !== 'docked' && here) bayClank(); if (st === 'docked' && S.st && S.st !== 'docked' && here) bayClank(); S.st = st; } // umbilicals let go, then lock back on
  // radio chatter from flight control, louder near the booth
  S.next -= dt; if (S.next <= 0) { S.next = 7 + Math.random() * 12; const b = ENG.bayBooth; if (here && b) { const d = Math.hypot(player.x - (b[0] + b[1]) / 2, player.z - (b[2] + b[3]) / 2) + (LIFT.deck === 8 ? 3 : 0); if (d < 16) bayChatter(0.05 * Math.max(0.15, 1 - d / 16)); } }
}
function bayChatter(vol) { // a burst of filtered noise shaped into syllables, a squelch tick at the end
  const t0 = AC.currentTime, n = AC.createBufferSource(); n.buffer = noiseBuf; const bp = AC.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1400 + Math.random() * 500; bp.Q.value = 2.5;
  const g = AC.createGain(); g.gain.setValueAtTime(0.0001, t0); let t = t0 + 0.05; const end = t0 + 0.9 + Math.random() * 1.4;
  while (t < end) { const s = 0.06 + Math.random() * 0.14; g.gain.linearRampToValueAtTime(vol * (0.4 + Math.random() * 0.6), t + 0.02); g.gain.linearRampToValueAtTime(vol * 0.08, t + s); t += s + Math.random() * 0.05; }
  g.gain.linearRampToValueAtTime(0.0001, t + 0.03); n.connect(bp); bp.connect(g); g.connect(master); n.start(t0, Math.random() * 3); n.stop(t + 0.2);
  const o = AC.createOscillator(), og = AC.createGain(); o.type = 'square'; o.frequency.value = 2200; og.gain.setValueAtTime(0.0001, t + 0.04); og.gain.linearRampToValueAtTime(vol * 0.35, t + 0.05); og.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
  o.connect(og); og.connect(master); o.start(t + 0.03); o.stop(t + 0.15);
}
function bayClank() { // a metal clank: two ringing partials over a short noise hit
  const t0 = AC.currentTime; [[620, 0.05], [1330, 0.03], [2110, 0.015]].forEach(([f, v]) => { const o = AC.createOscillator(), g = AC.createGain(); o.type = 'triangle'; o.frequency.value = f * (0.97 + Math.random() * 0.06);
    g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(v, t0 + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.6); o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + 0.65); });
}
