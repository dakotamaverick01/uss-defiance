// USS Santa Fe · eng.js
// Main engineering (roadmap section 5, E2): Decks 5 to 7 aft, one space round the warp core. Deck 7 is the main floor;
// Decks 6 and 5 are galleries round an opening the core rises through; stairs join them (7-6 port, 6-5 starboard).
// Lift 2 opens into a lobby on each deck. Everything comes from the shared plan (SHIPGEO.plans[5-7],
// shipFloorPlan and shipEngineeringLayout in shipgeo.js), so the deck-plan page, the checks and the 3D agree.
// Colours follow the ship's engine room (Designer, Nov 28): dark gunmetal and charcoal, amber console light, the
// core's blue; every shape is our own.
// The three decks are one group, shown whenever you are on any of them (you can see from one to the others), and
// one computed light (engLight: a probe grid like Deck 3's, with the deck floors blocking light except through
// their openings). Walking a stair switches the deck you are on halfway up (engStairs, from render.js).
// E3 (the atrium's detail, the core, the fittings) and E4 (light) build on this.
// Files share one global scope and load in order (see index.html).
'use strict';

// Lift 2's landing doors (world x, z): where Deck 3's corridor puts them (its door snapped to a corridor module).
// Every deck's Lift 2 doors sit on this line, so one shaft runs straight down (lift.js SHAFTS[2]).
const ENG_LIFT2 = [1.1, 62.2615];
const ENGROOT = group(0, 0, 0, 0); ENGROOT.name = 'Main engineering'; ENGROOT.visible = false;
const ENG = { root: ENGROOT, built: false, dg: {}, segs: { 5: [], 6: [], 7: [], 8: [] }, obs: { 5: [], 6: [], 7: [], 8: [] }, rooms: { 5: [], 6: [], 7: [], 8: [] }, door: {},
  lights: [], coves: [], stairs: [], L: null, plan: {} };
// the room's light (visual pass part 4, Designer: "dramatic"): with engfit.js the ceiling panels are slim and low, and the core,
// the screens and the edge lights carry the room; without it, as before
ENG.dim = 1; ENG.coreK = 1;
const ewz = (m, x) => [x, m - 64]; // plan [m, x] to world [x, z]
const engP = (poly) => poly.map(([m, x]) => [x, m - 64]);
function engIn(P, x, z) { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [ax, az] = P[i], [bx, bz] = P[j]; if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) c = !c; } return c; }

// ---------- materials ----------
const ENGM = {
  floor: null, // engDeckPlate(), below
  ceil: new THREE.MeshStandardMaterial({ color: 0x2b2d30, roughness: 0.8, metalness: 0.35, envMapIntensity: 0.3 }),
  slab: new THREE.MeshStandardMaterial({ color: 0x2a2c2f, roughness: 0.55, metalness: 0.6, envMapIntensity: 0.5 }),
  cab: new THREE.MeshStandardMaterial({ color: 0x3a3d41, roughness: 0.5, metalness: 0.55, envMapIntensity: 0.55 }),
  dark: new THREE.MeshStandardMaterial({ color: 0x1f2124, roughness: 0.45, metalness: 0.7, envMapIntensity: 0.6 }),
  rail: new THREE.MeshStandardMaterial({ color: 0x6a6e73, roughness: 0.3, metalness: 0.9, envMapIntensity: 1.0 }),
  tread: new THREE.MeshStandardMaterial({ color: 0x55595d, roughness: 0.6, metalness: 0.6, envMapIntensity: 0.5 }),
  side: new THREE.MeshStandardMaterial({ color: 0x2c2e31, roughness: 0.5, metalness: 0.6, envMapIntensity: 0.5, side: THREE.DoubleSide }),
  pit: new THREE.MeshStandardMaterial({ color: 0x24272b, roughness: 0.5, metalness: 0.6, envMapIntensity: 0.5, side: THREE.BackSide }),
  amber: new THREE.MeshBasicMaterial({ color: 0xf29a3c, toneMapped: false }),
  panel: new THREE.MeshBasicMaterial({ color: 0xdfe7ef, toneMapped: false }),
  coreGlow: new THREE.MeshBasicMaterial({ color: 0x5aa8ff, toneMapped: false }),
  coreGlow2: new THREE.MeshBasicMaterial({ color: 0x9fd2ff, toneMapped: false }),
};
// console faces: amber readouts on black (an original layout: a header block, bar readings, a trace, small figures)
function engFace(w, h, seed, kind, t, into) {
  t = t || 0; const c = into || cnv(w, h), g = c.getContext('2d'), r = mulberry(seed), sec = Math.floor(t), rs = mulberry(seed * 977 + sec);
  g.fillStyle = '#05070a'; g.fillRect(0, 0, w, h);
  const A = ['#F29A3C', '#E8A06A', '#F2C88F', '#C9683A'], B = '#6FB4FF';
  if (kind === 'msd') { // the master systems display: the ship from above, the core lit at its heart, systems round it
    g.strokeStyle = 'rgba(111,180,255,0.18)'; g.lineWidth = 1; for (let x = 0; x < w; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } for (let y = 0; y < h; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    g.strokeStyle = '#F29A3C'; g.lineWidth = 4; g.beginPath(); g.ellipse(w * 0.36, h / 2, w * 0.22, h * 0.36, 0, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.moveTo(w * 0.5, h * 0.38); g.lineTo(w * 0.86, h * 0.42); g.lineTo(w * 0.9, h / 2); g.lineTo(w * 0.86, h * 0.58); g.lineTo(w * 0.5, h * 0.62); g.stroke();
    [-1, 1].forEach((s) => { g.beginPath(); g.moveTo(w * 0.6, h / 2 + s * h * 0.1); g.lineTo(w * 0.72, h / 2 + s * h * 0.38); g.lineTo(w * 0.94, h / 2 + s * h * 0.38); g.stroke(); });
    const pr = 40 + 10 * Math.sin(t * 2.2), gr = g.createRadialGradient(w * 0.68, h / 2, 0, w * 0.68, h / 2, pr); gr.addColorStop(0, '#dff0ff'); gr.addColorStop(0.4, B); gr.addColorStop(1, 'rgba(111,180,255,0)'); g.fillStyle = gr; g.fillRect(w * 0.68 - pr, h / 2 - pr, 2 * pr, 2 * pr);
    for (let i = 0; i < 9; i++) { g.fillStyle = A[i % 4]; g.fillRect(24, 24 + i * 50, (70 + r() * 90) * (0.85 + 0.15 * Math.sin(t * 0.9 + i)), 30); }
    const sx = w * 0.14 + ((t * 0.12) % 1) * w * 0.82; g.fillStyle = 'rgba(111,180,255,0.35)'; g.fillRect(sx, 0, 3, h); // a scan sweeping the plan
    for (let i = 0; i < 5; i++) { const bx = w * (0.2 + rs() * 0.7), by = h * (0.2 + rs() * 0.6); g.fillStyle = i % 2 ? '#F29A3C' : '#F2C88F'; g.fillRect(bx, by, 8, 8); }
    g.fillStyle = '#F2C88F'; g.font = `700 34px ${DISP}`; g.textBaseline = 'middle'; g.fillText('MASTER SYSTEMS', w - 330, 40);
    return c;
  }
  g.fillStyle = A[seed % 4]; g.beginPath(); g.roundRect(10, 10, w * 0.42, 34, 17); g.fill();
  g.fillStyle = A[(seed + 1) % 4]; g.fillRect(w * 0.45, 10, w * 0.53, 34);
  for (let i = 0; i < 6; i++) { const y = 60 + i * (h - 80) / 6, bw = (w * 0.38) * Math.min(1, (0.3 + r() * 0.7) * (0.88 + 0.12 * Math.sin(t * (0.7 + i * 0.23) + i))); g.fillStyle = '#1a1d21'; g.fillRect(14, y, w * 0.38, (h - 100) / 7); g.fillStyle = i === 2 ? B : A[i % 4]; g.fillRect(14, y, bw, (h - 100) / 7); }
  g.strokeStyle = B; g.lineWidth = 3; g.beginPath(); for (let x = 0; x < w * 0.52; x += 4) { const y = h * 0.42 + Math.sin(x * 0.05 + seed - t * 3) * h * 0.12 + (r() - 0.5) * 8; if (x) g.lineTo(w * 0.45 + x, y); else g.moveTo(w * 0.45 + x, y); } g.stroke();
  g.fillStyle = '#F2C88F'; g.font = `600 ${Math.round(h * 0.09)}px ${MONO}`; g.textBaseline = 'middle';
  for (let i = 0; i < 3; i++) g.fillText(String(Math.floor(r() * 9000 + 1000 + rs() * 40)), w * 0.47 + i * w * 0.17, h * 0.8);
  return c;
}
// the screens move (E3): each face is one shared canvas, redrawn a few times a second while you're in engineering
// (engScreens); every console showing it moves together, at no extra draw cost
ENG.faces = [[512, 256, 3], [512, 256, 6], [1024, 512, 1, 'msd']].map(([w, h, seed, kind]) => { const c = engFace(w, h, seed, kind, 0); return { c, t: tex(c), w, h, seed, kind }; });
ENGM.face = new THREE.MeshBasicMaterial({ map: ENG.faces[0].t, toneMapped: false });
ENGM.face2 = new THREE.MeshBasicMaterial({ map: ENG.faces[1].t, toneMapped: false });
ENGM.msd = new THREE.MeshBasicMaterial({ map: ENG.faces[2].t, toneMapped: false });
function engScreens(t) {
  ENG.faces.forEach((f, i) => { const rate = f.kind === 'msd' ? 6 : 8, k = Math.floor(t * rate + i * 0.37); if (k === f.k) return; f.k = k;
    if (f.draw) f.draw(t); else engFace(f.w, f.h, f.seed, f.kind, t, f.c); f.t.needsUpdate = true; }); // (f.draw: engfit.js's live trace)
}
// deck plate (E3): large 1.2 m panels with dark seams, corner fixings, a little wear; drawn once, 2.4 m to a repeat, so it
// stays calm at a distance (the photo plate shimmered)
function engDeckPlate() {
  const S = 1024, c = cnv(S, S), g = c.getContext('2d'), r = mulberry(97), P = S / 2;
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { const v = 58 + Math.round(r() * 10); g.fillStyle = `rgb(${v},${v + 2},${v + 5})`; g.fillRect(i * P, j * P, P, P);
    for (let k = 0; k < 1400; k++) { g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.05)'; g.fillRect(i * P + r() * P, j * P + r() * P, 2 + r() * 6, 1); } // brushed grain
    g.strokeStyle = 'rgba(255,255,255,0.05)'; g.lineWidth = 1; for (let k = 0; k < 6; k++) { const x = i * P + r() * P, y = j * P + r() * P; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 120, y + (r() - 0.5) * 30); g.stroke(); } // scuffs
    [[18, 18], [P - 18, 18], [18, P - 18], [P - 18, P - 18]].forEach(([x, y]) => { g.fillStyle = '#25272a'; g.beginPath(); g.arc(i * P + x, j * P + y, 6, 0, Math.PI * 2); g.fill(); g.fillStyle = 'rgba(255,255,255,0.18)'; g.beginPath(); g.arc(i * P + x - 1, j * P + y - 1, 2.5, 0, Math.PI * 2); g.fill(); }); }
  g.fillStyle = '#151618'; [0, P].forEach((x) => { g.fillRect(x, 0, 4, S); g.fillRect(0, x, S, 4); }); g.fillStyle = 'rgba(255,255,255,0.1)'; [0, P].forEach((x) => { g.fillRect(x + 4, 0, 1, S); g.fillRect(0, x + 4, S, 1); });
  const map = tex(c), nm = normalTex(c, 2.2); [map, nm].forEach((t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / 2.4, 1 / 2.4); });
  return new THREE.MeshStandardMaterial({ map, normalMap: nm, color: 0x9a9a9a, normalScale: new THREE.Vector2(0.5, 0.5), roughness: 0.14, metalness: 0.06, envMapIntensity: 0.9 }); // a sealed, polished plate: dark, but its sheen carries the core and the lights (E4; a metal finish tinted the reflections near-black)
}
ENGM.floor = engDeckPlate();
// hazard stripes (amber and black, diagonal), for the floor round the core's rail and at the stairs
ENGM.haz = (() => { const c = cnv(128, 64), g = c.getContext('2d'); g.fillStyle = '#18191b'; g.fillRect(0, 0, 128, 64); g.fillStyle = '#c98a2e';
  for (let x = -64; x < 192; x += 32) { g.beginPath(); g.moveTo(x, 64); g.lineTo(x + 16, 64); g.lineTo(x + 48, 0); g.lineTo(x + 32, 0); g.closePath(); g.fill(); }
  const t = tex(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return new THREE.MeshStandardMaterial({ map: t, roughness: 0.6, metalness: 0.2, envMapIntensity: 0.4 }); })();

// ---------- small builders ----------
// a flat surface over a world polygon (with holes), facing up (floor) or down (ceiling), at height y in parent
function engFlat(parent, P, holes, y, mat, down) {
  const v = ([x, z]) => new THREE.Vector2(x, down ? z : -z), s = new THREE.Shape(P.map(v));
  (holes || []).forEach((h) => s.holes.push(new THREE.Path(h.map(v))));
  const m = mesh(new THREE.ShapeGeometry(s), mat, 0, y, 0, parent); m.rotation.x = down ? Math.PI / 2 : -Math.PI / 2; return m;
}
// which way is "in" for a polygon's edge A to B (toward the inside of P)
function engIn2(P, A, B) { const d = [B[0] - A[0], B[1] - A[1]], L = Math.hypot(...d), n = [-d[1] / L, d[0] / L], M = [(A[0] + B[0]) / 2 + n[0] * 0.05, (A[1] + B[1]) / 2 + n[1] * 0.05]; return engIn(P, ...M) ? n : [-n[0], -n[1]]; }
// walls round a world polygon, facing in, standing STD.inset inside it (mitered corners so zero corner slits open); gaps [{ x, z, w, h }]
function engWalls(K, P, mat, H, gaps) {
  const I = STD.inset, Q = insetPoly(P, I);
  P.forEach((A, i) => {
    const B = P[(i + 1) % P.length], n = engIn2(P, A, B);
    let Ai = Q[i], Bi = Q[(i + 1) % P.length];
    if (!Ai || !isFinite(Ai[0]) || !isFinite(Ai[1]) || Math.hypot(Ai[0] - A[0], Ai[1] - A[1]) > I * 6) Ai = [A[0] + n[0] * I, A[1] + n[1] * I];
    if (!Bi || !isFinite(Bi[0]) || !isFinite(Bi[1]) || Math.hypot(Bi[0] - B[0], Bi[1] - B[1]) > I * 6) Bi = [B[0] + n[0] * I, B[1] + n[1] * I];
    const len = Math.hypot(Bi[0] - Ai[0], Bi[1] - Ai[1]); if (len < 0.01) return;
    const dir = [(Bi[0] - Ai[0]) / len, (Bi[1] - Ai[1]) / len];
    const holes = (gaps || []).map((g) => {
      const t = (g.x - Ai[0]) * dir[0] + (g.z - Ai[1]) * dir[1], off = Math.abs((g.x - A[0]) * n[0] + (g.z - A[1]) * n[1]);
      if (off >= 0.18 || t <= -g.w / 2 || t >= len + g.w / 2) return null;
      const a = Math.max(0, t - g.w / 2), b = Math.min(len, t + g.w / 2);
      return b - a > 0.02 ? { a, b, y0: 0, y1: g.h || 2.3 } : null;
    }).filter(Boolean);
    kitWall(K, mat, Ai, Bi, n, H, holes);
  });
}
// dark gunmetal reveal sleeve bridging the inset gap between two open engineering spaces
function engDoorReveal(DG, x, z, w, h, ry, depth) {
  const g = group(x, 0, z, ry || 0, DG), dp = depth || 0.24;
  [-1, 1].forEach((sd) => {
    mesh(BOX(0.07, h, dp), ENGM.dark, sd * (w / 2 + 0.035), h / 2, 0, g);
    mesh(BOX(0.012, h - 0.35, 0.016), ENGM.amber, sd * (w / 2 - 0.002), h / 2, 0, g);
  });
  mesh(BOX(w + 0.14, 0.07, dp), ENGM.dark, 0, h - 0.035, 0, g);
  mesh(BOX(w + 0.04, 0.008, dp), ENGM.tread, 0, 0.004, 0, g);
}
// Deck 5 engineering offices: Chief Engineer's Office (starboard) and Propulsion & Diagnostics Office (port)
function engBuildOffice(o, n, DG, K, wallH, RH) {
  const OP = engP(o.poly), d = ewz(...o.door), sd = d[0] > 0 ? 1 : -1, isChief = sd > 0;
  const xs = OP.map((p) => p[0]), zs = OP.map((p) => p[1]);
  const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  const spCode = isChief ? 'O5S' : 'O5P', stId = isChief ? 'eng:off-s' : 'eng:off-p';
  engFlat(DG, OP, null, 0.002, ENGM.floor);
  engFlat(DG, OP, null, RH, ENGM.ceil, true);
  engWalls(K, OP, wallH, RH, [{ x: d[0], z: d[1], w: 1.2 }]);
  const rot = d[0] < 0 ? Math.PI / 2 : -Math.PI / 2;
  doorAt(d[0], d[1], rot, isChief ? 'CHIEF ENG OFFICE' : 'PROPULSION OFFICE', stId, true, true, DG, n);
  STATIONS[stId] = {
    title: isChief ? 'Chief engineer’s office' : 'Propulsion & diagnostics office',
    role: 'Deck 5 · Engineering',
    panel: () => ({
      read: isChief
        ? [['Occupant', 'Chief Engineer'], ['Inside', 'Executive console, briefing table, master systems board, archives']]
        : [['Function', 'Duty engineering & diagnostics'], ['Inside', 'Twin duty consoles, plasma coil test rig, diagnostic racks']],
      note: 'Walk up to the door to go in.',
      acts: [],
    }),
  };
  ENG.rooms[n].push({ label: isChief ? 'Chief engineer’s office' : 'Propulsion & diagnostics office', x0, x1, z0, z1 });
  ENG.officeBoxes = ENG.officeBoxes || {};
  ENG.officeBoxes[spCode] = [x0, x1, z0, z1];
  // ceiling downlights + perimeter coves so both offices are warmly probe-lit
  const cxA = x0 + (x1 - x0) * 0.28, cxB = x0 + (x1 - x0) * 0.72, czA = z0 + (z1 - z0) * 0.30, czB = z0 + (z1 - z0) * 0.70;
  [[cxA, czA], [cxB, czA], [cxA, czB], [cxB, czB]].forEach(([lx, lz]) => {
    kitDown(K, lx, lz, RH);
    ENG.lights.push([lx, deckY(n) + RH - 0.01, lz, 1.35, spCode, 'd', null, 8]);
  });
  OP.forEach((A, i) => {
    const B = OP[(i + 1) % OP.length], Ln = Math.hypot(B[0] - A[0], B[1] - A[1]), n2 = engIn2(OP, A, B);
    for (let s = 0.8; s < Ln; s += 1.4) { const t = s / Ln; ENG.coves.push([A[0] + (B[0] - A[0]) * t + n2[0] * 0.2, deckY(n) + RH - 0.22, A[1] + (B[1] - A[1]) * t + n2[1] * 0.2, spCode]); }
  });
  // the furniture goes into OG and is merged into one mesh per material at the end (kitMergeGroup: a few draw calls)
  const OG = new THREE.Group();
  // helper for office wall display panels (amber engineering palette)
  const makeWallScreen = (title, sub, lines, w, h, px, py, pz, ry) => {
    const c = cnv(720, 320), g = c.getContext('2d');
    g.fillStyle = '#06080c'; g.fillRect(0, 0, 720, 320);
    elbow(g, 14, 14, 86, 18, 420, 34, true, '#F29A3C');
    elbow(g, 14, 306, 86, 14, 240, 24, false, '#C9683A');
    g.fillStyle = '#F2C88F'; g.font = `700 34px ${DISP}`; g.textBaseline = 'middle'; g.fillText(title, 118, 32);
    g.fillStyle = '#6FB4FF'; g.font = `600 22px ${DISP}`; g.fillText(sub, 118, 72);
    lines.forEach(([k, v, bar], idx) => {
      const y = 112 + idx * 42;
      g.fillStyle = '#D9B07E'; g.font = `600 20px ${DISP}`; g.fillText(k, 118, y);
      g.fillStyle = '#F2C88F'; g.font = `600 20px ${MONO}`; g.textAlign = 'right'; g.fillText(v, 690, y); g.textAlign = 'left';
      g.fillStyle = '#18222e'; g.fillRect(118, y + 14, 572, 8);
      g.fillStyle = idx % 2 ? '#6FB4FF' : '#F29A3C'; g.fillRect(118, y + 14, 572 * bar, 8);
    });
    const fg = group(px, py, pz, ry, OG);
    mesh(RBOX(w + 0.12, h + 0.12, 0.05, 0.015), ENGM.dark, 0, 0, 0, fg);
    mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex(c), toneMapped: false }), 0, 0, 0.03, fg);
    ENG.lights.push([px + Math.sin(ry) * 0.5, deckY(n) + py, pz + Math.cos(ry) * 0.5, 0.28, spCode, 'o', [1.0, 0.65, 0.3], 4.5]);
  };
  const addChair = (cx, cz, ry) => {
    const cg = group(cx, 0, cz, ry, OG);
    mesh(RBOX(0.48, 0.06, 0.46, 0.02), MAT.leather, 0, 0.46, 0, cg);
    mesh(RBOX(0.48, 0.50, 0.06, 0.02), MAT.leather, 0, 0.74, -0.21, cg);
    mesh(CYL(0.03, 0.03, 0.42, 8), MAT.steel, 0, 0.22, 0, cg);
    mesh(CYL(0.24, 0.24, 0.03, 14), ENGM.dark, 0, 0.015, 0, cg);
  };
  const addDesk = (dx, dz, ry, w, d2) => {
    const dg = group(dx, 0, dz, ry, OG);
    mesh(RBOX(w, 0.055, d2, 0.012), ENGM.dark, 0, 0.76, 0, dg);
    [-w / 2 + 0.26, w / 2 - 0.26].forEach((ox) => mesh(BOX(0.44, 0.73, d2 - 0.1), ENGM.cab, ox, 0.365, 0, dg));
    mesh(BOX(w - 0.04, 0.02, 0.018), ENGM.amber, 0, 0.735, d2 / 2, dg);
    mesh(BOX(w - 0.04, 0.02, 0.018), ENGM.amber, 0, 0.735, -d2 / 2, dg);
    [-w * 0.22, w * 0.22].forEach((ox, j) => {
      mesh(BOX(0.04, 0.20, 0.04), ENGM.dark, ox, 0.88, -d2 * 0.28, dg);
      mesh(BOX(0.56, 0.36, 0.035), ENGM.dark, ox, 1.11, -d2 * 0.28, dg);
      mesh(new THREE.PlaneGeometry(0.50, 0.30), j ? ENGM.face2 : ENGM.face, ox, 1.11, -d2 * 0.28 + 0.02, dg);
    });
    kitObs(K, dx, dz, Math.max(w, d2) * 0.48);
  };
  const addCabinet = (cx, cz, ry) => {
    const cg = group(cx, 0, cz, ry, OG);
    mesh(BOX(1.25, 2.25, 0.58), ENGM.cab, 0, 1.125, 0, cg);
    mesh(BOX(1.12, 1.92, 0.02), ENGM.dark, 0, 1.10, 0.295, cg);
    mesh(BOX(0.03, 1.70, 0.012), ENGM.amber, -0.48, 1.10, 0.31, cg);
    mesh(new THREE.PlaneGeometry(0.46, 0.32), ENGM.face, 0.12, 1.60, 0.312, cg);
    mesh(BOX(1.28, 0.05, 0.62), ENGM.dark, 0, 2.275, 0, cg);
    kitObs(K, cx, cz, 0.55);
  };
  if (isChief) {
    // Chief Engineer's Office (starboard: x = 1.2..12.0, z = 65.6..71.9, door at x = 1.2, z = 68.7)
    // ry = +Math.PI/2 points local +z toward +x (the Chief Engineer's chair at x = 9.45) so both desk screens face the occupant
    addDesk(8.6, 68.7, Math.PI / 2, 2.1, 0.92);
    addChair(9.45, 68.7, -Math.PI / 2);
    addChair(7.35, 68.1, Math.PI / 2);
    addChair(7.35, 69.3, Math.PI / 2);
    // engineering briefing & schematic table
    { const tg = group(4.8, 0, 67.0, 0, OG);
      mesh(RBOX(2.2, 0.06, 1.1, 0.015), ENGM.dark, 0, 0.75, 0, tg);
      mesh(BOX(1.9, 0.01, 0.8), ENGM.coreGlow, 0, 0.785, 0, tg);
      [-0.75, 0.75].forEach((ox) => mesh(BOX(0.28, 0.72, 0.55), ENGM.cab, ox, 0.36, 0, tg));
      kitObs(K, 4.3, 67.0, 0.6); kitObs(K, 5.3, 67.0, 0.6);
      [-0.55, 0.55].forEach((ox) => { addChair(4.8 + ox, 66.22, 0); addChair(4.8 + ox, 67.78, Math.PI); }); }
    // sofa & side table along aft-inboard wall
    { const sg = group(4.7, 0, 71.15, Math.PI, OG);
      mesh(RBOX(2.1, 0.36, 0.82, 0.05), MAT.leather, 0, 0.24, 0, sg);
      mesh(RBOX(2.1, 0.46, 0.18, 0.05), MAT.leather, 0, 0.62, -0.32, sg);
      [-0.96, 0.96].forEach((ox) => mesh(RBOX(0.18, 0.32, 0.8, 0.04), MAT.leather, ox, 0.52, 0, sg));
      mesh(BOX(1.1, 0.04, 0.52), ENGM.dark, 0, 0.42, 0.82, sg);
      mesh(BOX(0.9, 0.38, 0.36), ENGM.cab, 0, 0.20, 0.82, sg);
      kitObs(K, 4.2, 71.1, 0.55); kitObs(K, 5.2, 71.1, 0.55); }
    // archive & diagnostic cabinets along aft wall
    [7.2, 8.8, 10.4].forEach((cx) => addCabinet(cx, 71.48, Math.PI));
    makeWallScreen('CHIEF ENGINEER', 'DECK 5 · ENGINEERING OPERATIONS',
      [['WARP CORE OUTPUT', '98.4% NOMINAL', 0.96], ['EPS GRID BALANCE', 'ALL BUSES GREEN', 0.88], ['IMPULSE REACTORS', 'STANDBY / WARM', 0.72], ['ENGINEERING WATCH', 'ALPHA SHIFT · 14 CREW', 0.82]],
      2.6, 1.15, x1 - STD.inset - 0.03, 1.56, 68.7, -Math.PI / 2);
    makeWallScreen('MASTER SYSTEMS', 'HULL & PROPULSION READINESS',
      [['DILITHIUM MATRIX', '99.2% INTEGRITY', 0.98], ['PLASMA CONDUITS', 'PRESSURE NOMINAL', 0.84], ['SHIELD GENERATORS', 'STANDBY', 0.68]],
      2.1, 0.92, 8.6, 1.56, z0 + STD.inset + 0.03, 0);
  } else {
    // Propulsion & Diagnostics Office (port: x = -12.0..-1.2, z = 65.6..71.9, door at x = -1.2, z = 68.7)
    [-5.0, -8.4].forEach((dx) => { addDesk(dx, 66.45, 0, 1.9, 0.84); addChair(dx, 67.22, Math.PI); });
    // central diagnostic test bench with glowing plasma coil assembly
    { const bg = group(-6.7, 0, 69.0, 0, OG);
      mesh(RBOX(2.6, 0.06, 1.05, 0.015), ENGM.dark, 0, 0.88, 0, bg);
      [-1.0, 1.0].forEach((ox) => mesh(BOX(0.46, 0.85, 0.9), ENGM.cab, ox, 0.425, 0, bg));
      mesh(BOX(2.5, 0.025, 0.02), ENGM.amber, 0, 0.86, 0.525, bg);
      // plasma coil test rig
      mesh(CYL(0.32, 0.36, 0.14, 18), ENGM.dark, -0.45, 0.98, 0, bg);
      mesh(CYL(0.22, 0.22, 0.72, 18), ENGM.cab, -0.45, 1.38, 0, bg);
      [1.15, 1.38, 1.60].forEach((ry2) => mesh(CYL(0.245, 0.245, 0.055, 18), ENGM.coreGlow, -0.45, ry2, 0, bg));
      mesh(CYL(0.26, 0.22, 0.10, 18), ENGM.dark, -0.45, 1.76, 0, bg);
      // diagnostic terminal beside the coil
      mesh(BOX(0.68, 0.44, 0.05), ENGM.dark, 0.58, 1.18, -0.14, bg).rotation.x = -0.22;
      mesh(new THREE.PlaneGeometry(0.60, 0.36), ENGM.face2, 0.58, 1.19, -0.105, bg).rotation.x = -0.22;
      ENG.lights.push([-7.15, deckY(n) + 1.4, 69.0, 0.32, spCode, 'o', [0.38, 0.68, 1.0], 4.5]);
      kitObs(K, -7.4, 69.0, 0.6); kitObs(K, -6.0, 69.0, 0.6); }
    // diagnostic equipment rack bank along aft wall
    [-4.2, -6.2, -8.2, -10.2].forEach((cx) => addCabinet(cx, 71.48, Math.PI));
    makeWallScreen('PROPULSION & DIAGNOSTICS', 'DECK 5 · DUTY ENGINEERING OFFICE',
      [['PLASMA INJECTORS', 'HARMONICS 0.04%', 0.94], ['IMPULSE MANIFOLD', 'THERMAL NOMINAL', 0.86], ['COIL TEST BENCH', 'CALIBRATION PASS', 0.91], ['BUFFER DIAGNOSTICS', 'ALL CHANNELS CLEAR', 0.78]],
      2.6, 1.15, x0 + STD.inset + 0.03, 1.56, 68.7, Math.PI / 2);
  }
  kitMergeGroup(OG, DG, null, isChief ? 'chief engineer office' : 'propulsion office');
}
// a straight tube from A to B (world [x, y, z] in parent's frame)
function engTube(parent, A, B, r, mat) {
  const a = new THREE.Vector3(...A), b = new THREE.Vector3(...B), L = a.distanceTo(b), m = mesh(new THREE.CylinderGeometry(r, r, L, 10), mat, 0, 0, 0, parent);
  m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()); return m;
}
// a guard rail along a world polyline at floor level y (posts, a top rail and a mid rail); collision along it
function engRail(DG, K, P, closed) {
  const pts = closed ? P.concat([P[0]]) : P;
  for (let i = 0; i + 1 < pts.length; i++) { const [ax, az] = pts[i], [bx, bz] = pts[i + 1], L = Math.hypot(bx - ax, bz - az);
    engTube(DG, [ax, 1.05, az], [bx, 1.05, bz], 0.03, ENGM.rail); engTube(DG, [ax, 0.55, az], [bx, 0.55, bz], 0.018, ENGM.rail);
    const k = Math.max(1, Math.ceil(L / 1.4)); for (let j = 0; j < k; j++) { const t = j / k; mesh(BOX(0.05, 1.05, 0.05), ENGM.rail, ax + (bx - ax) * t, 0.525, az + (bz - az) * t, DG); }
    kitSeg(K, ax, az, bx, bz, 0.3); }
  if (!closed) { const [x, z] = pts[pts.length - 1]; mesh(BOX(0.05, 1.05, 0.05), ENGM.rail, x, 0.525, z, DG); }
}
// the edge of an opening in a deck floor: the slab's face (0.75 m deep, a lit amber line along it) and an amber line on
// the floor at the edge, all facing into the opening
function engEdge(DG, P) {
  P.forEach((A, i) => { const B = P[(i + 1) % P.length], d = [B[0] - A[0], B[1] - A[1]], L = Math.hypot(...d), dir = [d[0] / L, d[1] / L], n = engIn2(P, A, B);
    wallPiece(ENGM.slab, A, dir, n, 0, L, -0.75, 0, 0.75, 1.2, DG);
    const ry = Math.atan2(dir[0], dir[1]), mx = (A[0] + B[0]) / 2, mz = (A[1] + B[1]) / 2;
    mesh(BOX(0.02, 0.035, L + 0.01), ENGM.amber, mx + n[0] * 0.012, -0.3, mz + n[1] * 0.012, DG).rotation.y = ry;
    mesh(BOX(0.05, 0.006, L + 0.01), ENGM.amber, mx - n[0] * 0.06, 0.004, mz - n[1] * 0.06, DG).rotation.y = ry; });
}
// a prop's part: geometry moved (and tipped about x) into the prop's own frame (+z out of the wall, y up)
function engPart(geo, mat, x, y, z, rx) { const g = geo.clone(); if (rx) g.rotateX(rx); g.translate(x, y, z); return { geo: g, mat }; }

// ---------- the three decks ----------
function engDeck(n) {
  const F = shipFloorPlan(n), L = shipEngineeringLayout(n), DG = group(0, deckY(n), 0, 0, ENGROOT), K = { root: DG, segs: ENG.segs[n], obs: ENG.obs[n], labels: [] };
  DG.name = 'Main engineering, Deck ' + n; ENG.dg[n] = DG; ENG.plan[n] = { F, L };
  const room = F.spaces.find((s) => /^Main engineering/.test(s.n)), RP = engP(room.poly), holes = L.holes.map(engP);
  const [lx0, lz0, lx1, lz1] = [-2.8, 124 - 64, ENG_LIFT2[0], 129.5 - 64]; // the lobby (its starboard wall on Lift 2's line)
  const pass = F.spaces.find((s) => s.n === 'Engineering passage'), offices = F.spaces.filter((s) => s.n === 'Engineering offices');
  const wallH = roomWallMat(STD.room.h, 'eng'), wallL = roomWallMat(STD.corridor.h, 'eng'), RH = STD.room.h, CH = STD.corridor.h;
  // floors: the room (minus its openings), the lobby, Deck 5's passage
  engFlat(DG, RP, holes, 0.002, ENGM.floor);
  engFlat(DG, [[lx0, lz0], [lx1, lz0], [lx1, lz1], [lx0, lz1]], null, 0.002, ENGM.floor);
  if (pass) engFlat(DG, engP(pass.poly), null, 0.002, ENGM.floor);
  // ceilings: the room's is the underside of the deck above, open where that deck has its openings (Deck 5's is whole)
  const above = n > 5 ? shipEngineeringLayout(n - 1).holes.map(engP) : [];
  engFlat(DG, RP, above, RH, ENGM.ceil, true);
  engFlat(DG, [[lx0, lz0], [lx1, lz0], [lx1, lz1], [lx0, lz1]], null, CH, ENGM.ceil, true);
  if (pass) engFlat(DG, engP(pass.poly), null, CH, ENGM.ceil, true);
  // walls: the room's (a door from the lobby, or on Deck 5 from the passage), the lobby's, the passage's
  const rd = ewz(...room.door), doorRot = Math.PI; // room doors are on its forward wall, facing the lobby or passage
  engWalls(K, RP, wallH, RH, [{ x: rd[0], z: rd[1], w: 1.2 }].concat(n === 7 ? [{ x: 0, z: 166 - 64, w: 1.2 }] : n === 6 ? [{ x: 0, z: 166 - 64, w: 1.2 }] : [{ x: 0, z: 156 - 64, w: 2.0 }])); // (aft: Deck 7 the shuttlebay's door, bay.js; Deck 6 the fusion plant, Deck 5 the aft passage: voids.js)
  const lob = [[lx0, lz0], [lx1, lz0], [lx1, lz1], [lx0, lz1]];
  engWalls(K, lob, wallL, CH, [{ x: ENG_LIFT2[0], z: ENG_LIFT2[1], w: 1.2 }].concat(pass ? [{ x: 0, z: lz1, w: 2.2, h: CH }] : [{ x: rd[0], z: rd[1], w: 1.2 }]).concat(n === 7 || n === 6 ? [{ x: -0.8, z: lz0, w: 1.2 }] : n === 5 ? [{ x: 0, z: lz0, w: 2.2, h: CH }] : []).concat(n === 6 || n === 7 ? [{ x: lx0, z: lz0 + 1.1, w: 2.2, h: CH }] : []).concat(n === 7 ? [{ x: lx1, z: 128.95 - 64, w: 1.0, h: CH }] : [])); // (Decks 6 and 7: open to port onto the saucer-side passage; Deck 7: to starboard onto the EPS room's stub; Deck 7: the CIC's door, forward, cic.js; Deck 6: the transporter room's, tport.js; Deck 5: open forward onto the spine corridor, D5)
  if (pass) { const PP = engP(pass.poly); engWalls(K, PP, wallL, CH, [{ x: 0, z: lz1, w: 2.2, h: CH }, { x: rd[0], z: rd[1], w: 1.2 }].concat(offices.map((o) => { const d = ewz(...o.door); return { x: d[0], z: d[1], w: 1.2 }; }))); }
  // gunmetal portal sleeves sealing open wall-inset transitions around Lift 2 lobby
  if (n === 5) { engDoorReveal(DG, 0, lz0, 2.2, CH, 0, 0.26); engDoorReveal(DG, 0, lz1, 2.2, CH, 0, 0.26); }
  if (n === 6 || n === 7) engDoorReveal(DG, lx0, lz0 + 1.1, 2.2, CH, Math.PI / 2, 0.26);
  if (n === 7) engDoorReveal(DG, lx1, 128.95 - 64, 1.0, CH, Math.PI / 2, 0.26);
  // doors: into the room (open as you walk up), the offices (now open & furnished!), Lift 2's landing doors
  doorAt(rd[0], rd[1], doorRot, 'MAIN ENGINEERING', 'eng:room' + n, true, true, DG, n);
  STATIONS['eng:room' + n] = { title: 'Main engineering', role: 'Deck ' + n, panel: () => ({ read: [['Inside', n === 7 ? 'The main floor, round the warp core' : n === 6 ? 'The gallery round the core' : 'The upper gallery, over the core'], ['Stairs', n === 7 ? 'Up to Deck 6 (port side)' : n === 6 ? 'Down to Deck 7 (port), up to Deck 5 (starboard)' : 'Down to Deck 6 (starboard side)']], note: 'Walk up to the door to go in.', acts: [] }) };
  offices.forEach((o) => engBuildOffice(o, n, DG, K, wallH, RH));
  { const [x, z] = ENG_LIFT2, g = group(x, 0, z, -Math.PI / 2, DG);
    [-1, 1].forEach((sd) => mesh(RBOX(0.22, 2.6, 0.3, 0.03), MAT.gun, sd * 0.71, 1.3, 0.12, g));
    mesh(RBOX(1.64, 0.3, 0.3, 0.03), MAT.gun, 0, 2.45, 0.12, g); mesh(BOX(1.2, 0.004, 0.1), MAT.hazard, 0, 0.003, 0.16, g);
    const Ld = mesh(RBOX(0.6, 2.3, 0.06, 0.015), MAT.panel, -0.3, 1.15, 0.06, g), Rd = mesh(RBOX(0.6, 2.3, 0.06, 0.015), MAT.panel, 0.3, 1.15, 0.06, g);
    [Ld, Rd].forEach((d, k) => { mesh(BOX(0.02, 1.9, 0.02), SLOT, k ? -0.27 : 0.27, 0, 0.04, d); mesh(BOX(0.4, 0.05, 0.02), MAT.steel, 0, 0.1, 0.04, d); });
    addHit(BOX(1.6, 2.6, 0.8), { station: 'lift' }, g, 0, 1.3, 0.45);
    ENG.door[n] = { L: Ld, Rr: Rd }; kitLabel(K, 'LIFT 2', x - 0.28, 2.42, z, -Math.PI / 2, 0.7); }
  // the lobby: cove lights, two downlights, the deck sign
  [n === 5 ? [(lx0 - 1.1) / 2, lz0 + 0.13, -1.1 - lx0 - 0.2, 0] : [(lx0 + lx1) / 2, lz0 + 0.13, lx1 - lx0 - 0.2, 0], n === 6 || n === 7 ? [lx0 + 0.13, (lz0 + 2.2 + lz1) / 2, lz1 - lz0 - 2.4, Math.PI / 2] : [lx0 + 0.13, (lz0 + lz1) / 2, lz1 - lz0 - 0.3, Math.PI / 2]].forEach( // (Deck 5's forward one stops at its opening, Decks 6 and 7's port one starts aft of its)
    ([x, z, Ln, ry]) => {
    mesh(BOX(Ln, 0.03, 0.03), SLOT, x, CH - 0.28, z, DG).rotation.y = ry; mesh(RBOX(Ln + 0.1, 0.08, 0.12, 0.015), MAT.gunDark, x, CH - 0.23, z, DG).rotation.y = ry;
    mesh(BOX(Ln - 0.2, 0.02, 0.02), STRIP, x, 0.06, z, DG).rotation.y = ry; });
  kitDown(K, (lx0 + lx1) / 2, (lz0 + lz1) / 2 - 0.8, CH); kitDown(K, (lx0 + lx1) / 2, (lz0 + lz1) / 2 + 1.2, CH);
  { const c = cnv(560, 256), x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 560, 256);
    elbow(x, 14, 14, 70, 18, 300, 30, true, '#F29A3C'); elbow(x, 14, 242, 70, 14, 200, 24, false, '#C9683A');
    x.fillStyle = '#F2C88F'; x.font = `700 150px ${DISP}`; x.textBaseline = 'middle'; x.fillText(String(n), 110, 132);
    x.fillStyle = '#F29A3C'; x.font = `600 44px ${DISP}`; x.fillText('DECK ' + n, 220, 92); x.fillStyle = '#6FB4FF'; x.font = `500 30px ${DISP}`; x.fillText(n === 5 ? 'ENGINEERING · UPPER GALLERY' : n === 6 ? 'ENGINEERING · GALLERY' : 'MAIN ENGINEERING', 222, 142);
    x.fillStyle = '#D9B07E'; x.font = `500 24px ${DISP}`; x.fillText('LIFT 2 · DECKS 3 TO 10', 222, 186);
    const m = mesh(new THREE.PlaneGeometry(1.1, 0.5), new THREE.MeshBasicMaterial({ map: tex(c), toneMapped: false }), lx0 + 0.082, 1.6, (lz0 + lz1) / 2 + (n === 6 || n === 7 ? 0.15 : 0), DG); m.rotation.y = Math.PI / 2;
    mesh(RBOX(0.02, 0.62, 1.22, 0.008), MAT.gunDark, lx0 + 0.07, 1.6, (lz0 + lz1) / 2 + (n === 6 || n === 7 ? 0.15 : 0), DG); }
  ENG.lights.push([(lx0 + lx1) / 2, deckY(n) + CH - 0.01, (lz0 + lz1) / 2 - 0.8, 1.2, 'L' + n, 'd'], [(lx0 + lx1) / 2, deckY(n) + CH - 0.01, (lz0 + lz1) / 2 + 1.2, 1.2, 'L' + n, 'd']);
  if (pass) { const PP = engP(pass.poly), zs = PP.map((p) => p[1]); [0.3, 0.7].forEach((t) => { const z = Math.min(...zs) + t * (Math.max(...zs) - Math.min(...zs)); kitDown(K, 0, z, CH); ENG.lights.push([0, deckY(n) + CH - 0.01, z, 1.1, 'P', 'd']); }); }
  // the openings: the slab's edge and a rail round each (Decks 5 and 6: the well and the stair coming up;
  // Deck 7: round the core, which drops into a pit on Deck 8)
  if (n < 7) holes.forEach((h) => engEdge(DG, h));
  L.rails.forEach((r) => engRail(DG, K, engP(r.poly), r.closed));
  // the room's ceiling lights, on a 3 m grid wherever there is ceiling (over Deck 5's well they light the whole atrium)
  { const xs = RP.map((p) => p[0]), zs = RP.map((p) => p[1]), places = [];
    for (let x = Math.min(...xs) + 1.6; x < Math.max(...xs) - 1.0; x += 3.0) for (let z = Math.min(...zs) + 1.6; z < Math.max(...zs) - 1.0; z += 3.0) {
      if (!engIn(RP, x, z) || above.some((h) => engIn(h, x, z) || engIn(h, x + 0.8, z) || engIn(h, x - 0.8, z))) continue;
      const atrium = n === 5 && engIn(engP(shipEngineeringLayout(6).holes[0]), x, z);
      places.push({ x, z, y: deckY(n), ry: 0 }); ENG.lights.push([x, deckY(n) + RH - 0.02, z, (atrium ? 1.5 : 1.0) * ENG.dim, 'R', 'd', null, atrium ? 12 : 8]); }
    ENG.panelPlaces = (ENG.panelPlaces || []).concat(places); }
  // the coves (the amber-tinted light that follows the alert) along the room's walls under the ceiling
  RP.forEach((A, i) => { const B = RP[(i + 1) % RP.length], Ln = Math.hypot(B[0] - A[0], B[1] - A[1]), n2 = engIn2(RP, A, B);
    for (let s = 0.5; s < Ln; s += 1.0) { const t = s / Ln; ENG.coves.push([A[0] + (B[0] - A[0]) * t + n2[0] * 0.2, deckY(n) + RH - 0.22, A[1] + (B[1] - A[1]) * t + n2[1] * 0.2, 'R']); } });
  // where you are
  const rl = n === 7 ? 'Main engineering' : n === 6 ? 'Main engineering, gallery' : 'Main engineering, upper gallery';
  ENG.rooms[n].push({ label: 'Engineering stair', test: (x, z) => ENG.stairs.some((q) => !q.bay && (q.lo === n || q.hi === n) && x > q.x[0] && x < q.x[1] && z + 64 > q.m0 && z + 64 < q.m1) },
    { label: 'Lift 2 lobby', x0: lx0, x1: lx1, z0: lz0, z1: lz1 });
  if (pass) { const PP = engP(pass.poly), xs = PP.map((p) => p[0]), zs = PP.map((p) => p[1]); ENG.rooms[n].push({ label: 'Engineering passage', x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) }); }
  ENG.rooms[n].push({ label: rl, test: (x, z) => engIn(RP, x, z) });
  return { DG, K, L, RP };
}

// the stairs: 18 steps each, rising forward (the foot is aft); stringers, two handrails, an amber nosing on each step
function engStair(q) {
  const DG = ENG.dg[q.lo], N = 18, rise = STD.deck / N, [x0, x1] = q.x, w = x1 - x0, cx = (x0 + x1) / 2, z0 = q.m0 - 64, z1 = q.m1 - 64, go = (z1 - z0) / N;
  for (let i = 0; i < N; i++) { const y = rise * (i + 1), zf = z1 - go * i;
    mesh(BOX(w - 0.06, 0.05, go + 0.02), ENGM.tread, cx, y - 0.025, zf - go / 2, DG);
    mesh(BOX(w - 0.06, rise - 0.05, 0.03), ENGM.dark, cx, y - rise / 2 - 0.025, zf - 0.015, DG);
    mesh(BOX(w - 0.16, 0.012, 0.035), ENGM.amber, cx, y + 0.001, zf - 0.03, DG); }
  const S = new THREE.Shape([[-z1 - 0.05, 0], [-z1 - 0.05, 0.3], [-z0, STD.deck + 0.05], [-z0, STD.deck - 0.32]].map(([a, b]) => new THREE.Vector2(a, b)));
  [x0 + 0.01, x1 - 0.01].forEach((x) => { mesh(new THREE.ShapeGeometry(S), ENGM.side, x, 0, 0, DG).rotation.y = Math.PI / 2;
    const hx = x < cx ? x + 0.06 : x - 0.06; engTube(DG, [hx, 0.95, z1 + 0.1], [hx, STD.deck + 0.95, z0 - 0.05], 0.025, ENGM.rail);
    for (let t = 0.08; t < 1; t += 0.28) { const z = z1 - t * (z1 - z0), y = STD.deck * t; mesh(BOX(0.04, 0.95, 0.04), ENGM.rail, hx, y + 0.475, z, DG); } });
  // collision: both sides on both decks; the end under the stair's top on the lower deck, the drop at its foot end on the upper
  [q.lo, q.hi].forEach((d) => { const S2 = ENG.segs[d]; S2.push([x0, z0, x0, z1, 0.22], [x1, z0, x1, z1, 0.22]); S2.push(d === q.lo ? [x0, z0, x1, z0, 0.3] : [x0, z1, x1, z1, 0.3]); });
}
// the floor under you on a stair, relative to deck n's floor (render.js reads it through the registry's floor())
function engFloor(n, x, z) {
  if (n === 6 && typeof tportFloor === 'function') { const h = tportFloor(x, z); if (h) return h; } // the transporter dais (tport.js)
  if (n === 7 && typeof bayFloor === 'function') { const h = bayFloor(n, x, z); if (h) return h; } // the flight-control booth's raised floor (bay.js)
  const m = z + 64; for (const q of ENG.stairs) { if ((q.lo !== n && q.hi !== n) || x < q.x[0] || x > q.x[1] || m < q.m0 || m > q.m1) continue;
    const h = STD.deck * clamp((q.m1 - m) / (q.m1 - q.m0), 0, 1); return q.lo === n ? h : h - STD.deck; }
  return 0;
}
// halfway up or down a stair, you are on the other deck (its walls, its light, its doors): called from render.js each frame
function engStairs() {
  const n = LIFT.deck; if (n < 5 || n > 8 || !ENG.built || LIFT.inside) return;
  const m = player.z + 64, x = player.x, q = ENG.stairs.find((s) => (s.lo === n || s.hi === n) && x > s.x[0] - 0.05 && x < s.x[1] + 0.05 && m > s.m0 - 0.2 && m < s.m1 + 0.2);
  if (!q) return; const h = STD.deck * clamp((q.m1 - m) / (q.m1 - q.m0), 0, 1), want = h > STD.deck / 2 ? q.hi : q.lo;
  if (want !== n) engSwitch(want);
}
// the rooms off the lobbies (the CIC on Deck 7, the transporter room on Deck 6) are closed boxes, seen only from their own
// deck: hidden from the others (the CIC sits right under the transporter room, inside a camera's view looking along Deck 7)
function engSideRooms() {
  [[D5, 5], [D6, 6], [D7, 7], [D8, 8]].forEach(([K, n]) => { if (K.G.visible !== (LIFT.deck === n)) K.G.visible = LIFT.deck === n; }); // Decks 5 to 8's framework round the hand-built rooms
  [[typeof CIC !== 'undefined' && CIC, 7], [typeof TPORT !== 'undefined' && TPORT, 6]].forEach(([R, n]) => { if (R && R.objs) { const v = LIFT.deck === n; if (R.shown !== v) { R.shown = v; R.objs.forEach((o) => { o.visible = v; }); } } });
  if (typeof bayShow === 'function') bayShow();
  if (typeof TPORT !== 'undefined' && TPORT.beam) { if (!TPORT.shown) TPORT.beam.visible = TPORT.cbeam.visible = false; if (!TPORT.go) TPORT.box.visible = !!TPORT.shown && TPORT.cargo; }
}
function engSwitch(n) {
  if (n !== LIFT.deck && typeof rkFreeDeck === 'function') rkFreeDeck(LIFT.deck);
  deckBuild(n); LIFT.deck = n; engSideRooms(); // the same group is already showing; its other decks share its light
  SURFU.deckFloor.value = deckY(n); bakeUse(n); bakeEnv(); LIFT.panels.forEach(liftPanelDraw);
}

// the warp core (E3): a column of moving plasma (a shader: bands drifting up, slow turbulence, a bright pulse rising
// every few seconds) from a pit on Deck 8 to Deck 5's ceiling. Round it, an original casing: twelve vertical ribs,
// field coils every metre, a stepped collar at each deck and halfway, the reaction drum at the main floor (a wider
// dark drum with eight plasma windows), a plinth in the pit and a crown into the ceiling. A soft halo and a pool of
// light on Deck 7's floor sell the glow; four conduits leave its crown along Deck 5's ceiling, one runs aft to the
// injector under Deck 6.
const ENG_CORE = [0, 146 - 64];
// Deck 5 forward of engineering (stage B part 2): the saucer's corridors, every room sealed, Lift 1's landing and the spine
// aft to the Lift 2 lobby, all from the plan by deckshell.js. It shares engineering's group (one root for Decks 5-8), in a
// group of its own shown only on Deck 5, and engineering's collision, rooms and light; outside engineering's light grid it
// gets the even fallback (deckDef lightOut). Hand zone: everything from the Lift 2 lobby aft (engDeck(5) builds it).
const D5 = { G: group(0, deckY(5), 0, 0, ENGROOT), door: null, built: false };
D5.G.name = 'Deck 5 saucer'; D5.G.visible = false;
function deck5Build() {
  if (D5.built) return; D5.built = true;
  Object.assign(D5, { root: D5.G, segs: ENG.segs[5], obs: ENG.obs[5], rooms: ENG.rooms[5], labels: [] }); // one collision grid with engineering's
  deckShellBuild(5, D5, { kit: true, hand: [[123.999, 210, -15, 15]], lifts: [1, 3, 4], keep: [[-4.7, 69.15 - 64, 0.7]] }); // keep: the deck sign
  shellLandingSign(D5, '5', 'MARINES · SCIENCE', 'ENGINEERING AFT · LIFT 2');
}
// Decks 7 and 8 in the engineering hull (stage B, Decks 7-9), the same way: each its own group shown only on that deck.
// Deck 7's hand zones: the CIC (cic.js), the Lift 2 lobby and everything aft that engDeck(7) and bay.js build. Its shell
// is the port passage beside the CIC, the cross passage into the lobby's port wall, and the stub to the EPS room.
// Deck 8's hand zone is the shuttlebay (bay.js, from its forward wall aft); the shell builds all of the deck forward of it,
// Lift 2's lobby among it. The warp core's shaft and its pit sit between the two side passages, sealed.
const D7 = { G: group(0, deckY(7), 0, 0, ENGROOT), door: null, built: false };
D7.G.name = 'Deck 7 passages'; D7.G.visible = false;
function deck7Build() {
  if (D7.built) return; D7.built = true;
  Object.assign(D7, { root: D7.G, segs: ENG.segs[7], obs: ENG.obs[7], rooms: ENG.rooms[7], labels: [] });
  deckShellBuild(7, D7, { kit: true, hand: [[112.21, 123.99, -9.05, 9.05], [123.99, 129.6, -2.8, 1.1], [129.499, 210, -15, 15]] });
}
const D8 = { G: group(0, deckY(8), 0, 0, ENGROOT), door: null, built: false };
D8.G.name = 'Deck 8 forward'; D8.G.visible = false;
function deck8Build() {
  if (D8.built) return; D8.built = true;
  Object.assign(D8, { root: D8.G, segs: ENG.segs[8], obs: ENG.obs[8], rooms: ENG.rooms[8], labels: [] });
  deckShellBuild(8, D8, { kit: true, hand: [[166.02, 210, -15, 15]], lifts: [2], keep: [[-4.6, 126.75 - 64, 0.7]] }); // keep: the deck sign
  shellLandingSign(D8, '8', 'PROPULSION', 'BAY: STAIRS FROM DECK 7', -4.6, 126.75);
}
// Deck 9, the keel: not part of engineering's group or light; the whole deck from its plan, with the one even light
const D9 = { G: group(0, deckY(9)), segs: [], obs: [], rooms: [], labels: [], door: null, built: false };
D9.G.name = 'Deck 9'; D9.G.visible = false;
function buildDeck9() {
  if (D9.built) return; D9.built = true; D9.root = D9.G;
  deckShellBuild(9, D9, { kit: true, lifts: [2], keep: [[-4.6, 126.75 - 64, 0.7]] });
  shellLandingSign(D9, '9', 'LOWER ENGINEERING', 'BRIG FORWARD · KEEL', -4.6, 126.75);
  D9.G.traverse((o) => { if (o.isMesh) o.userData.probeLit = true; });
}
deckDef(9, { built: true, envAt: [-1.6, 1.6, 62.6], root: () => D9.G, segs: () => deckShellSegs(9, D9), obs: () => D9.obs, rooms: () => D9.rooms, door2: () => D9.door2 || null, light: () => deckShellLight(9), build: () => buildDeck9() });
// the deck sign on a landing's port end wall: Decks 5 and 6 beside Lift 1; Decks 8 and 9 in Lift 2's lobby (wx, m)
function shellLandingSign(K, n, what, aft, wx = -4.7, pm = 69.15) {
  const c = cnv(560, 256), x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 560, 256);
  elbow(x, 14, 14, 70, 18, 300, 30, true, '#E8A06A'); elbow(x, 14, 242, 70, 14, 200, 24, false, '#D9B07E');
  x.fillStyle = '#F2C88F'; x.font = `700 150px ${DISP}`; x.textBaseline = 'middle'; x.fillText(n, 110, 132);
  x.fillStyle = '#E8A06A'; x.font = `600 44px ${DISP}`; x.fillText('DECK ' + n, 220, 92); x.fillStyle = '#B693C4'; x.font = `500 30px ${DISP}`; x.fillText(what, 222, 142);
  x.fillStyle = '#D9B07E'; x.font = `500 24px ${DISP}`; x.fillText(aft, 222, 186);
  const z = pm - 64, m = mesh(new THREE.PlaneGeometry(1.1, 0.5), new THREE.MeshBasicMaterial({ map: tex(c), toneMapped: false }), wx + 0.026, 1.6, z, K.G); m.rotation.y = Math.PI / 2; // (4 mm proud of its backing plate's face, so they don't flicker)
  mesh(RBOX(0.02, 0.62, 1.22, 0.008), MAT.gunDark, wx + 0.012, 1.6, z, K.G);
}
// Deck 6's saucer (stage B part 3), the same way: its own group shown only on Deck 6. Hand zone: the transporter room
// (tport.js; from m 112.21, so the passage ahead of it keeps its own wall), the Lift 2 lobby and everything aft of it
// that engDeck(6) builds. The passages round the transporter room are shell, though engineering's light grid covers them:
// deckDef lightOut.boxes gives them the even fallback. The port one turns in to the lobby's port wall (engDeck's opening).
const D6 = { G: group(0, deckY(6), 0, 0, ENGROOT), door: null, built: false };
D6.G.name = 'Deck 6 saucer'; D6.G.visible = false;
function deck6Build() {
  if (D6.built) return; D6.built = true;
  Object.assign(D6, { root: D6.G, segs: ENG.segs[6], obs: ENG.obs[6], rooms: ENG.rooms[6], labels: [] });
  deckShellBuild(6, D6, { kit: true, hand: [[112.21, 123.99, -7, 7], [123.99, 129.6, -2.8, 1.3], [129.499, 210, -15, 15]], lifts: [1, 3, 4], keep: [[-4.7, 69.15 - 64, 0.7]] });
  shellLandingSign(D6, '6', 'CARGO · ENGINEERING', 'TRANSPORTER · LIFT 2 AFT');
}
function engPlasmaMat(bright) {
  return new THREE.ShaderMaterial({ toneMapped: false, uniforms: { t: { value: 0 }, k: { value: bright || 1 }, c1: { value: new THREE.Color(0x0e2f9a) }, c2: { value: new THREE.Color(0x62a8ff) } },
    vertexShader: 'varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform float t, k; uniform vec3 c1, c2; varying vec3 vW;
      float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y); }
      void main() {
        float a = atan(vW.z - ${ENG_CORE[1].toFixed(3)}, vW.x - ${ENG_CORE[0].toFixed(3)}), y = vW.y;
        float f1 = n2(vec2(a * 2.0 + 7.0, y * 1.1 - t * 2.1)), f2 = n2(vec2(a * 6.0 + 3.1, y * 3.2 - t * 4.6));
        float band = 0.5 + 0.5 * sin(y * 4.2 - t * 5.5 + f1 * 3.0);
        float yd = abs(y - (${(deckY(7) + 1.35).toFixed(3)})), q = mod(yd * 0.3 + t * 0.75, 3.0) - 1.5, pulse = exp(-q * q * 8.0); // (pulses run in to the reaction drum from above and below)
        float v = clamp((0.32 + 0.3 * f1 + 0.25 * f2 * band + 0.6 * pulse) * k, 0.0, 1.5);
        gl_FragColor = vec4(mix(c1, c2, clamp(v, 0.0, 1.0)) * (0.34 + 0.5 * v) + vec3(0.25, 0.38, 0.5) * pulse * pulse * k, 1.0);
        #include <colorspace_fragment>
      }` });
}
ENGM.plasma = engPlasmaMat(1); ENGM.plasmaW = engPlasmaMat(1.25);
// a see-through glow round the core: brightest at its edges (where you look through more of it), added to what's behind
ENGM.halo = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide,
  uniforms: { k: { value: 1 }, c: { value: new THREE.Color(0x3d7dff) } },
  vertexShader: 'varying vec3 vN; varying vec3 vV; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }',
  fragmentShader: 'uniform float k; uniform vec3 c; varying vec3 vN; varying vec3 vV; void main() { float f = 1.0 - abs(dot(normalize(vN), normalize(vV))); gl_FragColor = vec4(c * pow(f, 4.0) * 0.12 * k, 1.0); }' });
// a pool of light on the floor, fading out from a radius (world-space, so any flat ring can carry it)
function engPoolMat(r0, r1, a) {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, uniforms: { k: { value: 1 } },
    vertexShader: 'varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform float k; varying vec3 vW; void main() { float r = length(vW.xz - vec2(${ENG_CORE[0].toFixed(3)}, ${ENG_CORE[1].toFixed(3)}));
      float f = 1.0 - smoothstep(${r0.toFixed(2)}, ${r1.toFixed(2)}, r); gl_FragColor = vec4(vec3(0.24, 0.48, 1.0) * f * f * ${a.toFixed(2)} * k, 1.0); }` });
}
function engCore() {
  const [cx, cz] = ENG_CORE, y0 = deckY(7) - 3.0, y1 = deckY(5) + STD.room.h, H = y1 - y0, R = ENGROOT, at = (geo, mat, y) => mesh(geo, mat, cx, y, cz, R);
  const lathe = (pts, seg) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg || 48);
  // the plasma and its inner light
  at(new THREE.CylinderGeometry(1.2, 1.2, H, 48, 1, true), ENGM.plasma, y0 + H / 2);
  at(new THREE.CylinderGeometry(0.45, 0.45, H, 20, 1, true), ENGM.coreGlow2, y0 + H / 2);
  // twelve ribs, full height
  for (let k = 0; k < 12; k++) { const a = (k + 0.5) * Math.PI / 6, m = mesh(BOX(0.13, H, 0.09), ENGM.dark, cx + Math.cos(a) * 1.27, y0 + H / 2, cz + Math.sin(a) * 1.27, R); m.rotation.y = -a; }
  // field coils: a slim dark ring every metre, a faint blue line on its face
  const coil = new THREE.TorusGeometry(1.29, 0.055, 6, 48), line = new THREE.TorusGeometry(1.345, 0.012, 4, 48);
  for (let y = y0 + 1.6; y < y1 - 0.6; y += 1.0) { at(coil, ENGM.dark, y).rotation.x = Math.PI / 2; at(line, ENGM.coreGlow, y).rotation.x = Math.PI / 2; }
  // stepped collars: at each deck's slab and halfway between (the main floor has the drum instead)
  const collar = lathe([[1.24, -0.32], [1.62, -0.32], [1.7, -0.22], [1.7, 0.22], [1.62, 0.32], [1.24, 0.32]]), cring = new THREE.TorusGeometry(1.71, 0.022, 4, 64);
  [deckY(6) - 0.375, deckY(5) - 0.375, deckY(6) + 1.75, deckY(5) + 1.45].forEach((y) => { at(collar, ENGM.dark, y); at(cring, ENGM.amber, y).rotation.x = Math.PI / 2; });
  // the reaction drum at the main floor: dark, wider, with eight plasma windows and amber bands top and bottom
  { const yd = deckY(7) + 1.35;
    at(lathe([[1.24, -0.95], [1.75, -0.95], [1.95, -0.75], [1.95, 0.75], [1.75, 0.95], [1.24, 0.95]], 64), ENGM.dark, yd);
    for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, w = mesh(BOX(0.42, 1.15, 0.04), ENGM.plasmaW, cx + Math.cos(a) * 1.955, yd, cz + Math.sin(a) * 1.955, R); w.rotation.y = -a + Math.PI / 2;
      const f = mesh(BOX(0.52, 1.25, 0.03), ENGM.dark, cx + Math.cos(a) * 1.945, yd, cz + Math.sin(a) * 1.945, R); f.rotation.y = -a + Math.PI / 2; }
    [-0.85, 0.85].forEach((dy) => at(new THREE.TorusGeometry(1.86, 0.03, 4, 64), ENGM.amber, yd + dy).rotation.x = Math.PI / 2); }
  // the plinth in the pit and the crown into Deck 5's ceiling
  at(lathe([[1.2, 0], [2.3, 0], [2.3, 0.5], [1.9, 0.9], [1.25, 1.2]]), ENGM.dark, y0);
  at(lathe([[1.22, -1.0], [1.7, -0.7], [2.3, -0.25], [2.3, 0], [1.22, 0]]), ENGM.dark, y1 - 0.01);
  at(new THREE.TorusGeometry(2.0, 0.025, 4, 64), ENGM.amber, y1 - 0.4).rotation.x = Math.PI / 2;
  // halo and the floor's pool of light on the main floor (round the pit, outside its rail) and at the pit's foot
  at(new THREE.CylinderGeometry(2.35, 2.35, H - 1.0, 48, 1, true), ENGM.halo, y0 + 0.5 + (H - 1.0) / 2);
  { const p = mesh(new THREE.RingGeometry(2.95, 6.5, 64), engPoolMat(3.0, 6.5, 0.55), cx, 0.006, cz, ENG.dg[7]); p.rotation.x = -Math.PI / 2;
    const q = mesh(new THREE.RingGeometry(1.25, 2.9, 48), engPoolMat(1.3, 2.9, 0.9), cx, -2.99, cz, ENG.dg[7]); q.rotation.x = -Math.PI / 2; ENG.pools = [p.material, q.material]; } // (engfit.js makes them breathe)
  // the pit round its foot (Deck 8, under Deck 7's opening): a lined well with a glow ring on its floor
  const DG = ENG.dg[7], r = shipEngineeringLayout(7).core.hole;
  mesh(new THREE.CylinderGeometry(r, r, 3.0, 48, 1, true), ENGM.pit, cx, -1.5, cz, DG);
  { const f = mesh(new THREE.RingGeometry(1.25, r, 48), ENGM.dark, cx, -3.0, cz, DG); f.rotation.x = -Math.PI / 2; }
  mesh(new THREE.TorusGeometry(2.6, 0.05, 6, 48), ENGM.coreGlow, cx, -2.98, cz, DG).rotation.x = Math.PI / 2;
  mesh(new THREE.TorusGeometry(r - 0.02, 0.025, 6, 64), ENGM.amber, cx, -0.3, cz, DG).rotation.x = Math.PI / 2;
  // hazard stripes on the floor round the rail
  { const g = new THREE.RingGeometry(r + 0.1, r + 0.42, 96, 1), uv = g.attributes.uv, P = g.attributes.position;
    for (let i = 0; i < uv.count; i++) { const x = P.getX(i), y = P.getY(i), rr = Math.hypot(x, y); uv.setXY(i, (Math.atan2(y, x) + Math.PI) * rr / 0.5, (rr - r - 0.1) / 0.32); }
    const m = mesh(g, ENGM.haz, cx, 0.004, cz, DG); m.rotation.x = -Math.PI / 2; }
  // conduits: four from the crown along Deck 5's ceiling to its walls, one aft from the drum to the injector, each a dark
  // pipe with glowing bands
  const RP5 = engP(ENG.plan[5].F.spaces.find((q) => /^Main engineering/.test(q.n)).poly), yc5 = deckY(5) + STD.room.h - 0.42;
  const pipe = (A, B, y, rad) => { const L = Math.hypot(B[0] - A[0], B[1] - A[1]); engTube(R, [A[0], y, A[1]], [B[0], y, B[1]], rad, ENGM.cab);
    for (let s = 0.9; s < L - 0.4; s += 1.4) { const t = s / L, b = mesh(new THREE.CylinderGeometry(rad + 0.03, rad + 0.03, 0.12, 20), ENGM.coreGlow, A[0] + (B[0] - A[0]) * t, y, A[1] + (B[1] - A[1]) * t, R);
      b.rotation.z = Math.PI / 2; b.rotation.y = -Math.atan2(B[1] - A[1], B[0] - A[0]); }
    for (let s = 2.2; s < L - 0.6; s += 2.8) { const t = s / L; mesh(BOX(0.12, STD.room.h - 0.1 - (y - deckY(5)) + 0.0, 0.12), ENGM.dark, A[0] + (B[0] - A[0]) * t, (y + deckY(5) + STD.room.h) / 2, A[1] + (B[1] - A[1]) * t, R).scale.y = 1; } };
  const wallAt = (dx, dz) => { let d = 2.3; while (d < 30 && engIn(RP5, cx + dx * (d + 0.4), cz + dz * (d + 0.4))) d += 0.2; return [cx + dx * d, cz + dz * d]; };
  [[1, 0], [-1, 0], [0, -1]].forEach(([dx, dz]) => pipe([cx + dx * 2.2, cz + dz * 2.2], wallAt(dx, dz), yc5, 0.24));
  // split the aft ceiling conduit into twin symmetric runs at x = +-2.8 so the center aft passage portal stays unobstructed
  [-2.8, 2.8].forEach((ox) => {
    const zEnd = Math.max(...RP5.map((p) => p[1])) - STD.inset - 0.12;
    pipe([cx + (ox > 0 ? 1.55 : -1.55), cz + 1.55], [ox, cz + 2.45], yc5, 0.22);
    pipe([ox, cz + 2.45], [ox, zEnd], yc5, 0.22);
  });
  { const yA = deckY(7) + 2.3; engTube(R, [cx, yA, cz + 1.9], [cx, yA, 161.7 - 64], 0.3, ENGM.cab);
    for (let z = cz + 2.6; z < 161.2 - 64; z += 1.4) mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.12, 20), ENGM.coreGlow, cx, yA, z, R).rotation.x = Math.PI / 2;
    [cz + 7.5, cz + 11.5].forEach((z) => mesh(BOX(0.6, 0.36, 0.14), ENGM.dark, cx, deckY(7) + STD.room.h - 0.08 - 0.18 + 0.0, z, R)); }
  // its light: points up the axis (blue), brighter at the drum
  for (let y = deckY(7) + 0.4; y < y1; y += 0.75) ENG.lights.push([cx, y, cz, Math.abs(y - (deckY(7) + 1.35)) < 1 ? 1.0 * ENG.coreK : 0.75 * ENG.coreK, 'R', 'o', [0.35, 0.62, 1.0], 12]);
}

// the detail pass (E3): wall pilasters with a status light, ceiling beams between the light rows, cable trays along the
// walls under each ceiling, stair signs and hazard bands, the big MAIN ENGINEERING sign on the upper gallery's aft wall
function engDetail() {
  const RH = STD.room.h, pil = [], wbox = [], wrise = [], R = ENGROOT;
  [5, 6, 7].forEach((n) => {
    const { F, L } = ENG.plan[n], DG = ENG.dg[n], room = F.spaces.find((q) => /^Main engineering/.test(q.n)), RP = engP(room.poly), rd = ewz(...room.door);
    const items = L.items.map((it) => ({ c: ewz(...it.c), r: Math.max(it.w, it.d) / 2 + 0.35 })), above = n > 5 ? shipEngineeringLayout(n - 1).holes.map(engP) : [];
    const stairs = ENG.stairs.filter((q) => q.lo === n || q.hi === n);
    // pilasters every 2.4 m along the walls, clear of doors, consoles and the stairs
    RP.forEach((A, i) => { const B = RP[(i + 1) % RP.length], len = Math.hypot(B[0] - A[0], B[1] - A[1]), nn = engIn2(RP, A, B), dir = [(B[0] - A[0]) / len, (B[1] - A[1]) / len];
      for (let s = 1.2; s < len - 0.6; s += 2.4) { const x = A[0] + dir[0] * s + nn[0] * 0.11, z = A[1] + dir[1] * s + nn[1] * 0.11;
        if ((n === 5 && z > 91.2 && ((x > -1.8 && x < 1.8) || (x > 4.2 && x < 9.4))) || (typeof engKeepOut === 'function' && engKeepOut(n, x, z)) || Math.hypot(x - rd[0], z - rd[1]) < 1.4 || items.some((q) => Math.hypot(x - q.c[0], z - q.c[1]) < q.r) || stairs.some((q) => x > q.x[0] - 1.6 && x < q.x[1] + 1.6 && z + 64 > q.m0 - 0.6 && z + 64 < q.m1 + 0.6)) continue;
        pil.push({ x, z, y: deckY(n), ry: Math.atan2(nn[0], nn[1]) }); }
      // between the pilasters (second fill, Nov 28): a junction box with its conduit, or a pipe riser, where the wall is bare
      for (let s = 2.4, k = 0; s < len - 1.2; s += 2.4, k++) { const x = A[0] + dir[0] * s + nn[0] * 0.07, z = A[1] + dir[1] * s + nn[1] * 0.07;
        if ((n === 5 && z > 91.2 && ((x > -1.8 && x < 1.8) || (x > 4.2 && x < 9.4))) || (typeof engKeepOut === 'function' && engKeepOut(n, x, z)) || Math.hypot(x - rd[0], z - rd[1]) < 1.6 || items.some((q) => Math.hypot(x - q.c[0], z - q.c[1]) < q.r + 0.2) || stairs.some((q) => x > q.x[0] - 1.6 && x < q.x[1] + 1.6 && z + 64 > q.m0 - 0.6 && z + 64 < q.m1 + 0.6)) continue;
        (k % 3 === 1 ? wrise : wbox).push({ x, z, y: deckY(n), ry: Math.atan2(nn[0], nn[1]) }); } });
    // ceiling beams across the room between the light rows (not over the openings of the deck above)
    const zs = RP.map((p) => p[1]), xs = RP.map((p) => p[0]);
    for (let z = Math.min(...zs) + 3.1; z < Math.max(...zs) - 0.5; z += 3.0) { let a = null;
      for (let x = Math.min(...xs); x <= Math.max(...xs) + 0.25; x += 0.25) { const solid = engIn(RP, x, z) && !above.some((h) => engIn(h, x, z + 0.2) || engIn(h, x, z - 0.2)) && Math.hypot(x - ENG_CORE[0], z - ENG_CORE[1]) > 2.6;
        if (solid && a === null) a = x; else if (!solid && a !== null) { if (x - a > 0.6) mesh(BOX(x - a - 0.25, 0.16, 0.24), ENGM.cab, (a + x - 0.25) / 2, RH - 0.08, z, DG); a = null; } } }
    // cable trays along the walls, just under the ceiling (split cleanly around Deck 5's center aft passage portal)
    RP.forEach((A, i) => { const B = RP[(i + 1) % RP.length], len = Math.hypot(B[0] - A[0], B[1] - A[1]); if (len < 1.5) return; const nn = engIn2(RP, A, B), dir = [(B[0] - A[0]) / len, (B[1] - A[1]) / len];
      const ry = Math.atan2(dir[0], dir[1]);
      const addTray = (s0, s1) => {
        const segL = s1 - s0; if (segL < 0.8) return;
        const sm = (s0 + s1) / 2, mx = A[0] + dir[0] * sm + nn[0] * 0.42, mz = A[1] + dir[1] * sm + nn[1] * 0.42;
        mesh(BOX(0.36, 0.05, segL), ENGM.cab, mx, RH - 0.32, mz, DG).rotation.y = ry;
        [-0.1, 0, 0.1].forEach((o, j) => mesh(new THREE.CylinderGeometry(0.035, 0.035, Math.max(0.2, segL - 0.1), 6), j === 1 ? ENGM.dark : ENGM.side, mx + nn[0] * o, RH - 0.26, mz + nn[1] * o, DG).rotation.set(Math.PI / 2, ry, 0, 'YXZ'));
      };
      if (n === 5 && Math.abs(dir[1]) < 0.01 && Math.abs(A[1] - 92) < 0.5) {
        const tc = (0 - A[0]) * dir[0];
        addTray(0.45, tc - 1.6); addTray(tc + 1.6, len - 0.45);
      } else addTray(0.45, len - 0.45);
    });
    // hazard bands at each stair's foot (this deck) and head (the deck above it)
    stairs.forEach((q) => { const w = q.x[1] - q.x[0], cxs = (q.x[0] + q.x[1]) / 2, z = q.lo === n ? q.m1 - 64 + 0.2 : q.m0 - 64 - 0.2, m = mesh(new THREE.PlaneGeometry(w, 0.3), ENGM.haz, cxs, 0.005, z, DG); m.rotation.x = -Math.PI / 2;
      const uv = m.geometry.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * w / 0.5, uv.getY(k));
      // a sign on the wall beside each stair end: where it goes
      const up = q.lo === n, wx = q.x[0] < 0 ? q.x[0] - 0.9 : q.x[1] + 0.9, side = q.x[0] < 0 ? 1 : -1, c = cnv(512, 160), g = c.getContext('2d');
      g.fillStyle = '#000'; g.fillRect(0, 0, 512, 160); g.fillStyle = '#F29A3C'; g.beginPath(); g.roundRect(10, 10, 120, 140, 30); g.fill();
      g.fillStyle = '#000'; g.font = `700 96px ${DISP}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(up ? '▲' : '▼', 70, 86); g.textAlign = 'left';
      g.fillStyle = '#F2C88F'; g.font = `700 64px ${DISP}`; g.fillText('DECK ' + (up ? q.hi : q.lo), 160, 62); g.fillStyle = '#6FB4FF'; g.font = `500 34px ${DISP}`; g.fillText(up ? 'STAIR UP' : 'STAIR DOWN', 162, 118);
      const zs2 = z + (up ? 0.6 : -0.6), xw = (() => { let x = wx; while (Math.abs(x) < 14 && engIn(RP, x - side * 0.05, zs2)) x -= side * 0.05; return x + side * STD.inset; })(); // the wall's inner face
      const sg = mesh(new THREE.PlaneGeometry(0.9, 0.28), new THREE.MeshBasicMaterial({ map: tex(c), toneMapped: false }), xw + side * 0.035, 2.05, zs2, DG); sg.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
      mesh(RBOX(0.03, 0.34, 0.96, 0.01), MAT.gunDark, xw + side * 0.017, 2.05, zs2, DG); });
  });
  { const wparts = [engPart(BOX(0.5, 0.6, 0.16), ENGM.cab, 0, 1.4, 0.08), engPart(BOX(0.4, 0.03, 0.01), ENGM.amber, 0, 1.18, 0.162), engPart(BOX(0.05, 0.05, 0.01), ENGM.coreGlow, 0.17, 1.62, 0.162),
      engPart(new THREE.PlaneGeometry(0.3, 0.22), ENGM.face, -0.03, 1.44, 0.161), engPart(CYL(0.04, 0.04, RH - 1.75, 8), ENGM.dark, 0, (1.7 + RH) / 2, 0.06)];
    ENG.props.wbox = kitProps({ root: R }, ENG.disp ? wparts.filter((q) => { if (q.mat !== ENGM.face) return true; ENG.disp.take('wbox', q, wbox); return false; }) : wparts, wbox, 'eng wall boxes'); }
  ENG.props.wrise = kitProps({ root: R }, [engPart(CYL(0.06, 0.06, RH, 10), ENGM.cab, -0.1, RH / 2, 0.1), engPart(CYL(0.06, 0.06, RH, 10), ENGM.dark, 0.1, RH / 2, 0.1), ...[0.5, 1.5, 2.4].map((y) => engPart(BOX(0.36, 0.05, 0.16), ENGM.dark, 0, y, 0.08)),
    engPart(CYL(0.065, 0.065, 0.06, 10), ENGM.coreGlow, 0.1, 1.2, 0.1)], wrise, 'eng wall risers');
  ENG.props.pil = kitProps({ root: R }, [engPart(BOX(0.26, RH, 0.12), ENGM.dark, 0, RH / 2, 0), engPart(BOX(0.06, 0.18, 0.02), ENGM.amber, 0, 1.62, 0.065), engPart(BOX(0.05, 0.05, 0.02), ENGM.coreGlow, 0, 1.9, 0.065)], pil, 'eng pilasters');
  // Deck 5 aft wall: frame the open center passage cleanly with an illuminated header, and mount MAIN ENGINEERING cleanly on the unobstructed starboard bay
  { const RP5 = engP(ENG.plan[5].F.spaces.find((q) => /^Main engineering/.test(q.n)).poly), zA = Math.max(...RP5.map((p) => p[1])) - STD.inset;
    // framed aft passage portal (x = -1..+1, y = 0..2.30)
    [-1, 1].forEach((sd) => {
      mesh(RBOX(0.20, 2.34, 0.16, 0.02), ENGM.dark, sd * 1.10, 1.17, zA - 0.05, ENG.dg[5]);
      mesh(BOX(0.025, 2.0, 0.015), ENGM.amber, sd * 1.005, 1.15, zA - 0.132, ENG.dg[5]);
    });
    mesh(RBOX(2.44, 0.45, 0.16, 0.02), ENGM.dark, 0, 2.525, zA - 0.05, ENG.dg[5]);
    const ch = cnv(1024, 140), gh = ch.getContext('2d');
    gh.fillStyle = '#06080c'; gh.fillRect(0, 0, 1024, 140);
    gh.fillStyle = '#F29A3C'; gh.fillRect(10, 14, 18, 112); gh.fillRect(996, 14, 18, 112);
    gh.fillStyle = '#F2C88F'; gh.font = `700 54px ${DISP}`; gh.textAlign = 'center'; gh.textBaseline = 'middle'; gh.fillText('AFT PASSAGE · IMPULSE ENGINES', 512, 54);
    gh.fillStyle = '#6FB4FF'; gh.font = `600 28px ${DISP}`; gh.fillText('DECK 5 · PROPULSION GALLERY', 512, 106);
    const hm = mesh(new THREE.PlaneGeometry(2.26, 0.31), new THREE.MeshBasicMaterial({ map: tex(ch), toneMapped: false }), 0, 2.525, zA - 0.135, ENG.dg[5]); hm.rotation.y = Math.PI;
    // relocated MAIN ENGINEERING banner on clear starboard aft wall bay (x = +6.8, clear of portal & Jefferies hatches)
    const c = cnv(1600, 280), g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 1600, 280);
    elbow(g, 16, 16, 120, 22, 900, 36, true, '#F29A3C'); elbow(g, 16, 264, 120, 18, 600, 28, false, '#C9683A');
    g.fillStyle = '#F2C88F'; g.font = `700 120px ${DISP}`; g.textBaseline = 'middle'; g.fillText('MAIN ENGINEERING', 170, 140);
    g.fillStyle = '#6FB4FF'; g.font = `500 40px ${DISP}`; g.fillText('DECKS 5 · 6 · 7', 1190, 214);
    mesh(RBOX(4.52, 0.88, 0.05, 0.015), ENGM.dark, 6.8, 1.90, zA - 0.025, ENG.dg[5]);
    const m = mesh(new THREE.PlaneGeometry(4.4, 0.78), new THREE.MeshBasicMaterial({ map: tex(c), toneMapped: false }), 6.8, 1.90, zA - 0.055, ENG.dg[5]); m.rotation.y = Math.PI; }
}

// the fittings: consoles, the master systems display, the injector housing, conduit trunks; instanced across all three
// decks, so each kind costs one draw per material
function engFittings() {
  const P = { wallcon: [], corecon: [], msd: [], injector: [], injectorU: [], conduit: [], cabinet: [], bench: [], regulator: [], crates: [], cart: [], chiefdesk: [], chair: [], hatch: [], island: [], auxcon: [] };
  [5, 6, 7].forEach((n) => { const { L } = ENG.plan[n], K = { root: ENG.dg[n], segs: ENG.segs[n], obs: ENG.obs[n] };
    L.items.forEach((it) => { const [x, z] = ewz(...it.c), ry = Math.atan2(it.f[1], it.f[0]), k = it.k === 'railcon' ? 'corecon' : it.k === 'bench' && n === 5 && typeof engDisplays === 'function' ? 'auxcon' : it.k; // (Deck 5's bench is auxiliary control's console, engfit.js; the upper injector housing is drawn as the lower one: two draws fewer)
      P[k].push({ x, z, y: deckY(n), ry, n, m: it.c[0], sx: it.c[1] });
      if (k === 'chiefdesk') P.chair.push({ x: x + Math.sin(ry) * 0.72, z: z + Math.cos(ry) * 0.72, y: deckY(n), ry: ry + Math.PI });
      const W = engP(it.poly); W.forEach((A, i) => { const B = W[(i + 1) % W.length]; kitSeg(K, A[0], A[1], B[0], B[1], 0.3); });
      // a little amber light from each screen, a blue glow from the injector
      if (it.k === 'injector') ENG.lights.push([x + Math.sin(ry) * 1.0, deckY(n) + 1.4, z + Math.cos(ry) * 1.0, 0.35, 'R', 'o', [0.4, 0.65, 1.0], 6]);
      else if (it.k === 'regulator') ENG.lights.push([x, deckY(n) + 1.2, z, 0.18, 'R', 'o', [0.4, 0.65, 1.0], 4]);
      else if (!/conduit|cabinet|bench|crates|cart/.test(it.k)) ENG.lights.push([x + Math.sin(ry) * 0.5, deckY(n) + 1.15, z + Math.cos(ry) * 0.5, it.k === 'msd' ? 0.3 : ENG.dim < 1 ? 0.22 : 0.12, 'R', 'o', [1.0, 0.62, 0.28], 4]); }); });
  // Jefferies tube hatches on the aft walls (round, flush; not in the plan, nothing to walk into)
  [[7, 102, 6.0], [6, 102, 6.0], [5, 92, 3.0]].forEach(([n, z, x]) => [-1, 1].forEach((s) => P.hatch.push({ x: s * x, z: z - STD.inset - 0.012, y: deckY(n), ry: Math.PI })));
  const B = BOX, RH = STD.room.h, red = CKIT.red || (CKIT.red = new THREE.MeshStandardMaterial({ color: 0xa8322c, metalness: 0.3, roughness: 0.4 }));
  const crate = (x, y, w, h, d, ry) => [engPart(B(w, h, d), ENGM.cab, 0, 0, 0), engPart(B(w + 0.02, 0.05, d + 0.02), ENGM.dark, 0, -h / 2 + 0.03, 0), engPart(B(w + 0.02, 0.05, d + 0.02), ENGM.dark, 0, h / 2 - 0.03, 0),
    engPart(B(w * 0.3, 0.09, 0.005), ENGM.amber, -w * 0.22, h * 0.15, d / 2 + 0.003)].map((q) => { if (ry) q.geo.rotateY(ry); q.geo.translate(x, y, 0); return q; });
  const parts = {
    // the fit-out (Nov 28): equipment cabinets, a workbench, plasma flow regulators, crates, a cart, the chief's desk and chair, hatches
    cabinet: [engPart(B(1.2, 2.3, 0.6), ENGM.cab, 0, 1.15, 0), engPart(B(1.05, 1.9, 0.02), ENGM.dark, 0, 1.1, 0.305), engPart(B(0.03, 1.7, 0.01), ENGM.amber, -0.45, 1.1, 0.316),
      engPart(new THREE.PlaneGeometry(0.5, 0.36), ENGM.face, 0.1, 1.62, 0.317), ...[0.25, 0.35, 0.45].map((y) => engPart(B(0.9, 0.03, 0.02), ENGM.cab, 0, y, 0.316)), engPart(B(1.24, 0.06, 0.64), ENGM.dark, 0, 2.33, 0)],
    bench: [engPart(B(1.8, 0.06, 0.8), ENGM.dark, 0, 0.9, 0), ...[-0.62, 0.62].map((x) => engPart(B(0.5, 0.86, 0.7), ENGM.cab, x, 0.43, 0)), engPart(B(1.8, 0.7, 0.04), ENGM.cab, 0, 1.28, -0.38),
      engPart(B(1.7, 0.02, 0.02), ENGM.amber, 0, 0.93, 0.39), engPart(B(0.42, 0.15, 0.25), red, -0.5, 1.005, -0.12), engPart(CYL(0.11, 0.11, 0.42, 16), MAT.steel, 0.25, 1.04, 0.02, Math.PI / 2),
      engPart(new THREE.PlaneGeometry(0.3, 0.2), ENGM.face, -0.05, 0.934, 0.16, -Math.PI / 2), engPart(new THREE.PlaneGeometry(1.5, 0.4), ENGM.face2, 0, 1.38, -0.355)],
    regulator: [engPart(B(1.0, 0.15, 1.0), ENGM.dark, 0, 0.075, 0), engPart(CYL(0.36, 0.36, 1.8, 20), ENGM.cab, 0, 1.05, 0), ...[0.6, 1.1, 1.6].map((y) => engPart(CYL(0.375, 0.375, 0.06, 20), ENGM.coreGlow, 0, y, 0)),
      engPart(B(0.1, 1.0, 0.02), ENGM.coreGlow2, 0, 1.1, 0.36), engPart(CYL(0.42, 0.42, 0.12, 20), ENGM.dark, 0, 2.0, 0), engPart(CYL(0.14, 0.14, RH - 2.06, 12), ENGM.cab, 0, (2.06 + RH) / 2, 0),
      engPart(B(0.4, 0.3, 0.06), ENGM.dark, 0.32, 1.0, 0.36), engPart(new THREE.PlaneGeometry(0.34, 0.24), ENGM.face, 0.32, 1.0, 0.391)],
    crates: [...crate(-0.48, 0.38, 0.9, 0.76, 0.8), ...crate(0.48, 0.38, 0.9, 0.76, 0.8), ...crate(-0.15, 1.06, 0.8, 0.6, 0.7, 0.18)],
    cart: [engPart(B(0.9, 0.04, 0.55), MAT.steel, 0, 0.88, 0), engPart(B(0.86, 0.03, 0.5), MAT.steel, 0, 0.28, 0), ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].flatMap(([a, b]) => [engPart(CYL(0.018, 0.018, 0.85, 6), MAT.steel, a * 0.42, 0.5, b * 0.25), engPart(CYL(0.05, 0.05, 0.04, 12), ENGM.dark, a * 0.38, 0.05, b * 0.22)]),
      engPart(B(0.38, 0.14, 0.26), red, 0.15, 0.97, 0), engPart(B(0.4, 0.18, 0.3), ENGM.cab, -0.15, 0.39, 0)],
    chiefdesk: [engPart(B(1.8, 0.05, 0.8), ENGM.dark, 0, 0.76, 0), ...[-0.65, 0.65].map((x) => engPart(B(0.45, 0.73, 0.7), ENGM.cab, x, 0.365, 0)), ...[-0.4, 0.4].flatMap((x) => [engPart(B(0.05, 0.22, 0.05), ENGM.dark, x, 0.89, -0.28),
      engPart(B(0.72, 0.44, 0.04), ENGM.dark, x, 1.15, -0.28), engPart(new THREE.PlaneGeometry(0.66, 0.38), x < 0 ? ENGM.face2 : ENGM.msd, x, 1.15, -0.258)]), engPart(B(1.8, 0.02, 0.02), ENGM.amber, 0, 0.74, 0.4), engPart(B(0.5, 0.015, 0.16), ENGM.dark, 0, 0.79, 0.12)],
    chair: [engPart(RBOX(0.46, 0.06, 0.46, 0.02), MAT.leather, 0, 0.46, 0), engPart(RBOX(0.46, 0.5, 0.06, 0.02), MAT.leather, 0, 0.75, -0.22), engPart(CYL(0.03, 0.03, 0.42, 8), MAT.steel, 0, 0.22, 0), engPart(CYL(0.24, 0.24, 0.03, 16), MAT.steel, 0, 0.02, 0)],
    // a free-standing console island on the galleries: screens on both long sides
    island: [engPart(B(1.9, 0.86, 0.6), ENGM.cab, 0, 0.43, 0), ...[-1, 1].flatMap((sd) => [engPart(B(2.0, 0.06, 0.48), ENGM.dark, 0, 0.92, sd * 0.24, sd * 0.3), engPart(new THREE.PlaneGeometry(1.8, 0.4), ENGM.face, 0, 0.955, sd * 0.24, sd > 0 ? -Math.PI / 2 + 0.3 : -Math.PI / 2 - 0.3),
      engPart(B(1.9, 0.02, 0.02), ENGM.amber, 0, 0.8, sd * 0.31)]), engPart(B(0.3, 0.5, 0.3), ENGM.dark, 0, 1.2, 0), engPart(new THREE.PlaneGeometry(0.26, 0.2), ENGM.face2, 0, 1.3, 0.151)],
    hatch: [engPart(new THREE.TorusGeometry(0.46, 0.06, 8, 32), ENGM.dark, 0, 0.95, 0.03), engPart(new THREE.CircleGeometry(0.43, 32), ENGM.cab, 0, 0.95, 0.02), engPart(new THREE.TorusGeometry(0.5, 0.012, 4, 32), ENGM.amber, 0, 0.95, 0.04),
      engPart(B(0.5, 0.05, 0.05), ENGM.dark, 0, 0.95, 0.05), engPart(B(0.3, 0.1, 0.01), ENGM.amber, 0, 1.6, 0.012)],
    wallcon: [engPart(B(2.2, 0.9, 0.7), ENGM.cab, 0, 0.45, 0), engPart(B(2.24, 0.05, 0.74), ENGM.dark, 0, 0.925, 0.01), engPart(new THREE.PlaneGeometry(1.9, 0.42), ENGM.face, 0, 1.02, 0.06, -1.25),
      engPart(B(2.2, 1.05, 0.1), ENGM.cab, 0, 1.47, -0.3), engPart(new THREE.PlaneGeometry(1.9, 0.72), ENGM.face2, 0, 1.5, -0.245), engPart(B(2.1, 0.03, 0.02), ENGM.amber, 0, 0.1, 0.355)],
    corecon: [engPart(B(0.55, 0.85, 0.42), ENGM.cab, 0, 0.425, -0.05), engPart(B(1.4, 0.07, 0.7), ENGM.dark, 0, 0.92, 0, 0.32), engPart(new THREE.PlaneGeometry(1.22, 0.56), ENGM.face, 0, 0.962, 0.0, -1.25),
      engPart(B(1.3, 0.025, 0.02), ENGM.amber, 0, 0.82, 0.36)],
    msd: [engPart(B(2.8, 0.85, 1.1), ENGM.cab, 0, 0.425, 0), engPart(B(3.2, 0.08, 1.5), ENGM.dark, 0, 0.89, 0), engPart(new THREE.PlaneGeometry(3.0, 1.3), ENGM.msd, 0, 0.932, 0, -Math.PI / 2),
      engPart(B(3.1, 0.02, 0.02), ENGM.amber, 0, 0.86, 0.76), engPart(B(3.1, 0.02, 0.02), ENGM.amber, 0, 0.86, -0.76)],
    injector: [engPart(B(5.0, RH, 1.6), ENGM.dark, 0, RH / 2, 0), ...[-1.6, 0, 1.6].map((x) => engPart(B(0.16, RH - 0.6, 0.02), ENGM.coreGlow, x, RH / 2, 0.81)), engPart(B(4.6, 0.04, 0.02), ENGM.amber, 0, 0.3, 0.81)],
    injectorU: [engPart(B(5.0, RH, 1.6), ENGM.dark, 0, RH / 2, 0), ...[-1.6, 0, 1.6].map((x) => engPart(B(0.16, RH - 0.6, 0.02), ENGM.coreGlow, x, RH / 2, 0.81))],
    conduit: [engPart(B(2.2, RH, 2.2), ENGM.cab, 0, RH / 2, 0), ...[0.5, 1.2, 1.9].map((y) => engPart(B(2.26, 0.08, 2.26), ENGM.dark, 0, y, 0)), engPart(B(0.12, RH - 0.4, 0.02), ENGM.coreGlow, 0, RH / 2, 1.11)],
  };
  // the screens (visual pass part 3): engfit.js takes every screen part off these props and draws them all as one mesh from
  // one image, each console showing its own system (without it, the three shared faces above are used as before)
  // (part 4: it also builds the stations themselves, wall consoles, core consoles, kiosks, the table, the chief's desk: ENG.disp.owns)
  ENG.disp = typeof engDisplays === 'function' ? engDisplays() : null;
  if (ENG.disp) Object.keys(P).forEach((k) => { if (!P[k].length) return; if (ENG.disp.owns[k]) { ENG.disp.station(k, P[k]); return; } if (!parts[k]) return;
    parts[k] = parts[k].filter((q) => { if (q.mat !== ENGM.face && q.mat !== ENGM.face2 && q.mat !== ENGM.msd) return true; ENG.disp.take(k, q, P[k]); return false; }); });
  ENG.props = {}; Object.keys(P).forEach((k) => { if (P[k].length && parts[k] && !(ENG.disp && ENG.disp.owns[k])) ENG.props[k] = kitProps({ root: ENGROOT }, parts[k], P[k], 'eng ' + k); });
  // the ceiling light panels (all three decks, one instanced mesh per material)
  if (ENG.panelPlaces.length) ENG.props.panel = kitProps({ root: ENGROOT }, [engPart(new THREE.PlaneGeometry(1.2, ENG.dim < 1 ? 0.16 : 0.6), ENGM.panel, 0, RH - 0.018, 0, Math.PI / 2), engPart(B(1.3, 0.02, ENG.dim < 1 ? 0.3 : 0.7), MAT.gunDark, 0, RH - 0.004, 0)], ENG.panelPlaces, 'eng panels');
}

function buildEng() {
  if (ENG.built) return; ENG.built = true; ENG.panelPlaces = [];
  STATIONS['eng:office'] = { title: 'Engineering office', role: 'Deck 5', panel: () => ({ read: [['Status', 'Sealed for fitting-out']], note: 'The chief engineer’s office and the duty office, off the passage to the upper gallery. Not fitted out yet.', acts: [] }) };
  [5, 6, 7].forEach(engDeck);
  deck5Build(); deck6Build(); deck7Build(); deck8Build(); // Decks 5 to 8's framework round it (deckshell.js), before cic/tport/bay note which new parts are theirs
  ENG.stairs = ENG.plan[7].L.stairs.concat(ENG.plan[5].L.stairs).map((q) => ({ lo: q.lo, hi: q.hi, x: q.x, m0: q.m0, m1: q.m1 }));
  ENG.stairs.forEach(engStair);
  engCore(); engFittings(); engDetail(); if (ENG.disp) ENG.disp.finish(); // (engfit.js: the displays' mesh, their stations, Deck 7's fit-out)
  if (typeof vdEngBuild === 'function') vdEngBuild(); // the fusion plant, the impulse engines and Deck 5's aft passage (voids.js)
  if (typeof crewPlace === 'function') { // a few engineers at the core consoles and the wall stations (crew.js)
    const I7 = ENG.plan[7].L.items, I6 = ENG.plan[6].L.items, cc = I7.filter((i) => i.k === 'corecon'), w7 = I7.filter((i) => i.k === 'wallcon'), w6 = I6.filter((i) => i.k === 'wallcon');
    crewPlace({ root: ENG.dg[7], obs: ENG.obs[7] }, [crewAt(cc[0], 'ops'), crewAt(cc[2], 'ops'), crewAt(w7[0], 'ops'), crewAt(w7[Math.min(4, w7.length - 1)], 'sci'), crewAt(w7[w7.length - 2], 'ops')], 'eng crew 7', 11, '7-eng');
    if (typeof crewHeroSpots === 'function') { const used = new Set([cc[0], cc[2], w7[0], w7[Math.min(4, w7.length - 1)], w7[w7.length - 2]]); crewHeroSpots('7-eng', ENG.dg[7], cc.concat(w7).filter((it) => !used.has(it)).map((it) => crewAt(it, 'ops'))); } // the rest of Deck 7's consoles (busier at red; crew stage 5)
    if (w6.length > 3) crewPlace({ root: ENG.dg[6], obs: ENG.obs[6] }, [crewAt(w6[1], 'ops'), crewAt(w6[w6.length - 2], 'sci')], 'eng crew 6', 12); }
  if (typeof cicBuild === 'function') cicBuild(); // the combat information center, forward of Deck 7's lobby (cic.js)
  if (typeof tportBuild === 'function') tportBuild(); // the transporter room, forward of Deck 6's lobby (tport.js)
  if (typeof bayBuild === 'function') bayBuild(); // the shuttlebay, aft of Deck 7 through to Deck 8 (bay.js)
  engSideRooms();
  // the whole space is lit by its computed probes (engLight), none of it by a light map
  ENGROOT.traverse((o) => { if (o.isMesh) o.userData.probeLit = true; });
  ENGROOT.updateMatrixWorld(true);
}

// ---------- light: one probe grid for all three decks ----------
// As Deck 3's (d3Light): every probe sums the light from fixtures in its own space, here with colour (the core's blue,
// the consoles' amber) and with the deck floors in the way: a light reaches a probe on another level only through an
// opening (the well, a stair, the core's pit). Bounce: a share of the light on the walls round it, and the floor's back
// up onto the ceiling. The coves are the alert-tinted layer.
// The calculation is self-contained (engLightCalc takes plain data, uses nothing global), so it can run in a background
// thread while the lift rides (speed pass: decks.js deckBuild, runInWorker); engLight() runs it here and now (checks,
// a teleport), engLightAsync() in the background. Either way the result is kept in ENG.L.
function engLightData() {
  const RP = {}; [5, 6, 7].forEach((n) => { RP[n] = engP(ENG.plan[n].F.spaces.find((s) => /^Main engineering/.test(s.n)).poly); });
  const BP = ENG.bay ? engP(SHUTTLEBAY_POLY) : null, BH = ENG.bay ? ENG.bay.holes : []; // the shuttlebay (bay.js): its outline, and the open well in Deck 7's floor
  return { step: 0.5, y0: (BP ? deckY(8) : deckY(7)) + 0.15, yTop: deckY(5) + STD.room.h - 0.4, x0: -12.6, z0: 112 - 64 - 0.5, W: 25.2, D: (BP ? 199.5 : 166) - 112 + 1, CB: ENG.cicBox || null, TB: ENG.tpBox || null, BP, FB: ENG.bayBooth || null, OB: ENG.officeBoxes || null,
    dy: { 5: deckY(5), 6: deckY(6), 7: deckY(7), 8: deckY(8) }, RP, pass: engP(ENG.plan[5].F.spaces.find((s) => s.n === 'Engineering passage').poly), LB: [-2.8, ENG_LIFT2[0], 60, 65.5],
    slabs: [7, 6, 5].map((n) => ({ y: deckY(n) - 0.375, holes: ENG.plan[n].L.holes.map(engP).concat(n === 7 ? BH : []) })), lights: ENG.lights, coves: ENG.coves };
}
function engLightCalc(P) {
  const engIn = (Q, x, z) => { let c = false; for (let i = 0, j = Q.length - 1; i < Q.length; j = i++) { const [ax, az] = Q[i], [bx, bz] = Q[j]; if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) c = !c; } return c; };
  const { step, y0, yTop, x0, z0, RP, pass, LB, slabs, dy } = P, X = Math.ceil(P.W / step) + 1, Z = Math.ceil(P.D / step) + 1, Y = Math.floor((yTop - y0) / step) + 1;
  const deckAt = (y) => (y >= dy[5] - 0.375 ? 5 : y >= dy[6] - 0.375 ? 6 : y >= dy[7] - 0.375 ? 7 : 8), BP = P.BP;
  const CB = P.CB, TB = P.TB, OB = P.OB, inB = (b, x, z) => b && x > b[0] && x < b[1] && z > b[2] && z < b[3];
  const sp0 = (x, z, n) => (x > LB[0] && x < LB[1] && z > LB[2] && z < LB[3] ? 'L' + n : n === 5 && engIn(pass, x, z) ? 'P' : n === 5 && OB && inB(OB.O5S, x, z) ? 'O5S' : n === 5 && OB && inB(OB.O5P, x, z) ? 'O5P' : RP[n] && engIn(RP[n], x, z) ? 'R' : n === 7 && inB(CB, x, z) ? 'C' : n === 6 && inB(TB, x, z) ? 'T' : n === 7 && inB(P.FB, x, z) ? 'F' : (n === 7 || n === 8) && BP && engIn(BP, x, z) ? 'B' : '');
  // a probe just outside a space (beyond its walls) takes the space beside it, so walls are lit to their edges
  const spaceAt = (x, z, n) => sp0(x, z, n) || [[0.45, 0], [-0.45, 0], [0, 0.45], [0, -0.45]].map(([a, b]) => sp0(x + a, z + b, n)).find(Boolean) || '';
  // the floors between levels and their openings (light passes only through these)
  const open = (ax, ay, az, bx, by, bz) => { for (const s of slabs) { if ((ay - s.y) * (by - s.y) >= 0) continue; const t = (s.y - ay) / (by - ay), x = ax + t * (bx - ax), z = az + t * (bz - az);
    if (!s.holes.some((h) => engIn(h, x, z))) return false; } return true; };
  const cell = (x, z) => Math.floor(x / 4) + ',' + Math.floor(z / 4), hash = (list) => { const m = new Map(); list.forEach((l) => { const k = cell(l[0], l[2]); if (!m.has(k)) m.set(k, []); m.get(k).push(l); }); return m; };
  const HL = hash(P.lights), HC = hash(P.coves), near = (M, x, z, R) => { const out = [], cx = Math.floor(x / 4), cz = Math.floor(z / 4); for (let i = -R; i <= R; i++) for (let j = -R; j <= R; j++) { const l = M.get((cx + i) + ',' + (cz + j)); if (l) out.push(...l); } return out; };
  const PW = 2.4, PS = 0.3, IP = 1.9, IC = 0.035, WARM = [1.0, 0.95, 0.9], N = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  const data = new Uint8Array(6 * X * Y * Z * 4), E = new Float32Array(18), S = new Float32Array(6), FL = new Float32Array(3);
  for (let iz = 0; iz < Z; iz++) for (let ix = 0; ix < X; ix++) {
    const px = x0 + ix * step, pz = z0 + iz * step, LLall = near(HL, px, pz, 3), CCall = near(HC, px, pz, 1), FLC = {};
    for (let iy = 0; iy < Y; iy++) {
      const py = y0 + iy * step, dn = deckAt(py), sp = spaceAt(px, pz, dn), t0 = ((iz * Y + iy) * 6 * X) * 4;
      if (!sp) continue;
      const LL = LLall.filter((l) => l[4] === sp), direct = (qy) => { E.fill(0); LL.forEach(([lx, ly, lz, k, , type, col, rr]) => { const dx = lx - px, dyy = ly - qy, dz = lz - pz, r2 = dx * dx + dyy * dyy + dz * dz, R2 = (rr || 8) * (rr || 8); if (r2 > R2 || r2 < 1e-6) return;
        if ((sp === 'R' || sp === 'B') && !open(lx, ly, lz, px, qy, pz)) return;
        const r = Math.sqrt(r2), a = type === 'd' ? IP * k * Math.pow(Math.max(0, dyy / r), 1.5) / (r2 + 0.35) : k / (r2 + 0.35); if (a <= 0) return; const c = col || WARM;
        N.forEach((n, f) => { const q = (n[0] * dx + n[1] * dyy + n[2] * dz) / r; if (q > 0) { E[f * 3] += a * q * c[0]; E[f * 3 + 1] += a * q * c[1]; E[f * 3 + 2] += a * q * c[2]; } }); }); };
      const fk = dn + sp; if (!FLC[fk]) { direct(dy[dn] + 0.02); FLC[fk] = [E[6], E[7], E[8]]; } FL[0] = FLC[fk][0]; FL[1] = FLC[fk][1]; FL[2] = FLC[fk][2]; // the lit floor below (bounces up onto the ceiling)
      direct(py); S.fill(0);
      CCall.forEach(([lx, ly, lz, csp]) => { if (csp !== sp) return; const dx = lx - px, dyy = ly - py, dz = lz - pz, r2 = dx * dx + dyy * dyy + dz * dz; if (r2 > 16 || !open(lx, ly, lz, px, py, pz)) return;
        const r = Math.sqrt(r2), a = IC / (r2 + 0.25); N.forEach((n, f) => { const q = (n[0] * dx + n[1] * dyy + n[2] * dz) / r; if (q > 0) S[f] += a * q; }); });
      for (let f = 0; f < 6; f++) { const t = t0 + (f * X + ix) * 4;
        for (let j = 0; j < 3; j++) { const avg = (E[j] + E[3 + j] + E[12 + j] + E[15 + j]) / 4, e = E[f * 3 + j] + 0.3 * avg + (f === 3 ? 0.4 * FL[j] : 0); data[t + j] = Math.round(255 * Math.sqrt(Math.min(1, e / PW))); }
        data[t + 3] = Math.round(255 * Math.sqrt(Math.min(1, S[f] / PS))); }
    }
  }
  return { origin: [x0, y0, z0], step, dims: [X, Y, Z], data, pr_max: [PW, PS], lm: 140 };
}
function engLight() { if (!ENG.L) ENG.L = engLightCalc(engLightData()); return ENG.L; }
function engLightAsync() { if (ENG.L) return Promise.resolve(ENG.L); if (!ENG.Lp) ENG.Lp = runInWorker(engLightCalc, engLightData()).then((L) => (ENG.L = ENG.L || L)); return ENG.Lp; }

// ---------- each frame while you're here (render.js) ----------
const _engC = new THREE.Color(0x5aa8ff), _engA = new THREE.Color(0xf29a3c), _engR = new THREE.Color(0xff3a2a);
function engFrame(t) {
  if (!ENG.built) return;
  const k = 0.82 + 0.18 * Math.sin(t * 2.2) * Math.sin(t * 0.7 + 1); ENGM.coreGlow.color.copy(_engC).multiplyScalar(0.75 + 0.35 * k); ENGM.coreGlow2.color.setRGB(0.62 * k + 0.3, 0.82 * k + 0.15, 1);
  const tt = reduceMotion ? 0 : t; ENGM.plasma.uniforms.t.value = tt; ENGM.plasmaW.uniforms.t.value = tt + 1.7; ENGM.halo.uniforms.k.value = 0.85 + 0.15 * k;
  if (typeof engFitFrame === 'function') engFitFrame(t); // (engfit.js: the plasma's pace with the ship's speed, the displays)
  engScreens(t); if (typeof bayShow === 'function') bayShow();
  if (typeof CIC !== 'undefined' && CIC.built && LIFT.deck === 7 && player.z < 66) cicScreens(t); // the CIC's screens, only when it can be seen (in it or the lobby)
  if (typeof TPORT !== 'undefined' && TPORT.built && LIFT.deck === 6 && player.z < 66) tportFrame(t); // the transporter room's pads, beam and screens
  if (typeof SBAY !== 'undefined' && SBAY.built && (LIFT.deck === 8 || (LIFT.deck === 7 && player.z > 96))) bayFrame(t); // the shuttlebay's beacons, screens, doors and craft (bay.js)
  // the amber lines pulse red at red alert
  if (state.alert === 'red') ENGM.amber.color.copy(_engR).multiplyScalar(0.55 + 0.45 * Math.abs(Math.sin(t * 2.6))); else ENGM.amber.color.copy(_engA);
}

// ---------- the deck registry (decks.js): Decks 5 to 7 share this group and its light ----------
// zone: the deck whose light and reflections the three share (bake.js); door2(): Lift 2's landing doors on that deck
// box: the space's reflection box (bake.js, E4), [min, max] in world metres; envAt: where its one snapshot is taken (Deck 7,
// beside the core's rail under the open well, so it sees all three levels)
// a lightOut box on deck n: x0..x1, plan m0..m1, floor to corridor ceiling
function shellBox(n, x0, x1, m0, m1) { return [[x0, deckY(n) - 0.2, m0 - 64], [x1, deckY(n) + STD.corridor.h + 0.2, m1 - 64]]; }
// main engineering's aft spaces (voids.js): engineering's probe grid reaches them but they had no light in it; each box
// reaches from Deck 6's floor to Deck 5's ceiling where the impulse room is two decks tall (Deck 5: the aft passage and the
// impulse room; Deck 6: the fusion plant and the impulse room)
const VD_ENG_BOXES = { 5: [[[-1.3, deckY(5) - 0.2, 156.05 - 64], [1.3, deckY(5) + 3.0, 186.1 - 64]], [[-10.8, deckY(6) - 0.2, 186.05 - 64], [10.8, deckY(5) + 3.0, 200.2 - 64]]],
  6: [[[-12.0, deckY(6) - 0.2, 166.05 - 64], [12.0, deckY(6) + 3.0, 186.05 - 64]], [[-10.8, deckY(6) - 0.2, 186.05 - 64], [10.8, deckY(5) + 3.0, 200.2 - 64]]] };
[5, 6, 7, 8].forEach((n) => deckDef(n, { built: true, zone: 7, envAt: [-4.6, 1.9, 76], box: [[-11.7, deckY(8) - 0.05, 65.4], [11.7, deckY(5) + STD.room.h + 0.05, 135.1]], root: () => ENGROOT, segs: () => deckShellSegs(n, { 5: D5, 6: D6, 7: D7, 8: D8 }[n]),
  door: () => (n === 5 ? D5.door : n === 6 ? D6.door : null),
  door3: () => (n === 5 ? D5.door3 : n === 6 ? D6.door3 : null) || null, door4: () => (n === 5 ? D5.door4 : n === 6 ? D6.door4 : null) || null,
  // Deck 5: the even fallback outside engineering's grid, and in the spine corridor (plan m 110-124, x +-1.1), which lies
  // inside the grid (it starts at m 111.5, for Deck 6's transporter room) but has no light of its own there
  // Deck 6: the passages round the transporter room, in the same grid (cross passage from m 109.5, past the grid's soft
  // edge; port; port inboard to the lobby; starboard)
  lightOut: n === 5 ? { boxes: [shellBox(5, -1.3, 1.3, 109.9, 124.02), ...VD_ENG_BOXES[5]] } : n === 6 ? { boxes: [shellBox(6, -9.7, 9.4, 109.5, 112.2), shellBox(6, -9.7, -7.2, 112.2, 126.2), shellBox(6, -7.2, -2.8, 124, 126.2), shellBox(6, 7.05, 9.4, 112.2, 124), ...VD_ENG_BOXES[6]] }
    // Deck 7: the port passage beside the CIC, the cross passage into the lobby, the EPS room's stub
    : n === 7 ? { boxes: [shellBox(7, -11.6, -9.06, 107.9, 124), shellBox(7, -11.6, -2.8, 124, 126.3), shellBox(7, 1.12, 4.35, 128.35, 129.5)] }
    // Deck 8: the spine and Lift 2's lobby with the cross passage aft of it, the two passages down the warp core's sides,
    // and between them the core's shaft gallery (voids.js, Dec 2)
    : { boxes: [shellBox(8, -4.7, 4.55, 103.9, 131.8), shellBox(8, -7.0, -4.5, 129.4, 166.05), shellBox(8, 4.5, 7.0, 129.4, 166.05), shellBox(8, -4.5, 4.5, 131.8, 166.05)] }, obs: () => ENG.obs[n], rooms: () => ENG.rooms[n],
  door2: () => (n === 8 ? D8.door2 : ENG.door[n]) || null, floor: (x, z) => engFloor(n, x, z), light: () => engLight(), lightAsync: () => engLightAsync(), build: () => buildEng() }));
