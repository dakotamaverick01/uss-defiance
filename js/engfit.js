// USS Santa Fe · engfit.js
// Main engineering's stations and fit-out (Fable visual pass, part 4; Designer: "a serious pass ... a hero space like the
// bridge"; he chose a dramatic light, stations reshaped where they stand, and three signature pieces). eng.js still
// builds the room's shell, the core, the stairs, the light and the smaller props; engdisp.js paints every screen.
// Here, for all three decks (engStationsBuild, called by eng.js with each console's place):
//   - the wall stations: a kick with a line of light, a body, a sloped touch desk, a riser carrying a main display and a
//     status column, cheeks with lit edges, a hood with its system's name on it and a light under it;
//   - the consoles round the core and at the galleries' rails; the two-sided kiosks; the situation table; the chief's desk;
//   - who shows what (engAssign): Deck 7's starboard wall follows the power aft from the computer core to the fuel; its
//     port wall is life support forward, fields and structure aft; the four round the core run the reaction.
// And Deck 7's fit-out (engFit7): the master systems display filling the forward wall, the damage-control and duty
// boards, suit lockers, the chief's glass office, structural ribs with lit edges and beams from them, a cage of struts
// and field coils round the core, the ring of gauges on its rail, the ship in light over the situation table, a crystal
// store, coolant tanks, light channels in the deck, pools of light and painted shade under everything.
// All of it is one mesh per material (lounge.js's builder; ten draws for the lot): lit metal coloured per vertex, glow,
// the three display images, glass, additive light, multiplied shade, and the hologram's lines and skin.
// engFitFrame: the plasma's pace follows the ship's speed, the hologram turns, the glow reddens at red alert.
// Files share one global scope and load in order (see index.html); this one loads after engdisp.js and lounge.js.
'use strict';

const EF = { b: null, root: null, mats: null, holo: null, owns: { wallcon: 1, corecon: 1, msd: 1, island: 1, chiefdesk: 1, auxcon: 1 } };
const EF_P = { dark: [0.022, 0.024, 0.03], cab: [0.06, 0.066, 0.078], mid: [0.11, 0.118, 0.135], steel: [0.3, 0.31, 0.33], amber: [0.55, 0.22, 0.03], red: [0.3, 0.03, 0.02], suit: [0.4, 0.22, 0.05], seat: [0.03, 0.033, 0.045], hide: [0.1, 0.05, 0.028] };
const EF_GA = (k) => [1.0 * k, 0.52 * k, 0.16 * k], EF_GB = (k) => [0.4 * k, 0.72 * k, 1.15 * k], EF_GW = (k) => [1.0 * k, 0.9 * k, 0.76 * k];

// the room's look with this file loaded: the ceiling panels low and slim (eng.js reads ENG.dim), the core's light up, real
// metal on eng.js's own painted surfaces (surfaces.js's world-mapped detail), a deck plate that no longer mirrors the ceiling
ENG.dim = 0.5; ENG.coreK = 1.45;
triSurface(ENGM.cab, { set: 'paint', metres: 0.7, ns: 0.8, rv: 0.8, low: 0.6 }); triSurface(ENGM.dark, { set: 'paint', metres: 0.7, ns: 0.7, rv: 0.8, low: 0.6 });
triSurface(ENGM.slab, { set: 'steel', metres: 0.6, ns: 0.6, rv: 0.7, low: 0 }); triSurface(ENGM.ceil, { set: 'paint', metres: 0.9, ns: 0.6, rv: 0.5, low: 0 });
ENGM.floor.roughness = 0.3; ENGM.floor.color.setHex(0x7c7e82); ENGM.floor.envMapIntensity = 0.7;
// what eng.js asks of this file while it builds (engFittings, engDetail, buildEng)
function engDisplays() { engFitInit(); return { owns: EF.owns, station: engStationsBuild, take: engScreenPart, finish: engFitFinish }; }

// (kind, the consoles' places { n deck, m, sx plan x }) -> each one's system
const ENG_WALL = { 7: { 1: ['COMP', 'EPS', 'FUS', 'IMP', 'WARP', 'PNAC', 'SNAC', 'FUEL'], '-1': ['LIFE', 'ATMO', 'SHLD', 'DEFL', 'SIF'] }, 6: { 1: ['COMP', 'EPS', 'TRANS', 'SENS', 'ATMO', 'LIFE'], '-1': ['DMG', 'DUTY', 'WEAP', 'SHLD'] }, 5: { 1: ['WARP', 'IMP'], '-1': ['WEAP', 'SHLD', 'DEFL'] } };
const ENG_RING = { 7: ['RXN', 'CONT', 'COOL', 'INJ'], 6: ['RXN', 'CONT', 'COOL'], 5: ['INJ', 'RXN', 'CONT'] }, ENG_ISLE = ['DMG', 'DUTY', 'EPS', 'COMP'];
function engAssign(kind, places) {
  const by = {}; places.forEach((p) => { const key = p.n + (kind === 'wallcon' ? (p.sx > 0 ? ':1' : ':-1') : ''); (by[key] = by[key] || []).push(p); });
  Object.keys(by).forEach((key) => { const [n, sd] = key.split(':'), list = by[key].slice().sort((a, c) => (kind === 'island' ? a.sx - c.sx || a.m - c.m : a.m - c.m));
    list.forEach((p, i) => { p.rank = i; p.sys = kind === 'wallcon' ? ENG_WALL[n][sd][i % ENG_WALL[n][sd].length] : kind === 'corecon' ? ENG_RING[n][i % ENG_RING[n].length] : kind === 'island' ? ENG_ISLE[(i + (+n === 7 ? 0 : 2)) % 4] : kind === 'msd' ? 'MSD' : kind === 'chiefdesk' ? 'DUTY' : null; }); });
}
function engFitInit() {
  if (EF.b) return; engDispInit(); EF.b = loungeBuilder();
  EF.root = new THREE.Group(); EF.root.name = 'eng fit-out'; EF.root.userData.noBatch = true; ENGROOT.add(EF.root); // (kept out of batch.js: it would drop the vertex colours)
}
// a place's own frame (+z out toward the operator, +x to their right, y from its deck's floor) and what can be put in it
function engFrameAt(p, b0) { // (b0: another room's builder; cic.js and tport.js use this too)
  const b = b0 || EF.b, f = b.frame(p.x, p.z, p.ry), Y = p.y, one = [1, 1, 1], o = f.W(0, 0), R = (lx, lz) => { const q = f.W(lx, lz); return [q[0] - o[0], 0, q[1] - o[1]]; }, T = (lx, ly, lz) => { const q = f.W(lx, lz); return [q[0], Y + ly, q[1]]; };
  const F = { f, T, R,
    bx: (k, x0, x1, y0, y1, z0, z1, c) => b.add(k, new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), f.m((x0 + x1) / 2, Y + (y0 + y1) / 2, (z0 + z1) / 2), c),
    geo: (k, g, lx, ly, lz, c, ry2, rx, rz, uvr) => b.add(k, g, f.m(lx, Y + ly, lz, ry2, rx, rz), c, uvr),
    scr: (k, x0, x1, y0, y1, z, uvr, ry2) => b.add(k, new THREE.PlaneGeometry(x1 - x0, y1 - y0), f.m((x0 + x1) / 2, Y + (y0 + y1) / 2, z, ry2), one, uvr), // a screen facing +z (or turned ry2)
    slope: (k, w, d, lx, ly, lz, th, uvr) => b.add(k, new THREE.PlaneGeometry(w, d), f.m(lx, Y + ly, lz, 0, -(Math.PI / 2 - th)), one, uvr), // a screen lying back at th from level, its top away from you
    // on the deck: a pool of light fading out from z0 to z1, and painted shade round a footprint
    pool: (x0, x1, z0, z1, c) => b.grid('add', T(x0, 0.011, z0), [R(0, z1 - z0)[0], 0, R(0, z1 - z0)[2]], [R(x1 - x0, 0)[0], 0, R(x1 - x0, 0)[2]], 3, 4, (s, t) => { const k = (1 - s) * (1 - s) * (1 - Math.pow(Math.abs(2 * t - 1), 3)); return [c[0] * k, c[1] * k, c[2] * k]; }),
    shade: (x0, x1, z0, z1, k, sp, y) => { const yy = y === undefined ? 0.004 : y, pc = (za, zb, xa, xb, cf) => b.grid('ao', T(xa, yy, za), [R(0, zb - za)[0], 0, R(0, zb - za)[2]], [R(xb - xa, 0)[0], 0, R(xb - xa, 0)[2]], 1, 1, (s, t) => { const q = cf(s, t); return [q, q, q]; });
      pc(z0, z1, x0, x1, () => k); pc(z1, z1 + sp, x0, x1, (s) => (s ? 1 : k)); pc(z0 - sp, z0, x0, x1, (s) => (s ? k : 1)); pc(z0, z1, x1, x1 + sp, (s, t) => (t ? 1 : k)); pc(z0, z1, x0 - sp, x0, (s, t) => (t ? k : 1));
      pc(z1, z1 + sp, x1, x1 + sp, (s, t) => (s || t ? 1 : k)); pc(z1, z1 + sp, x0 - sp, x0, (s, t) => (!s && t ? k : 1)); pc(z0 - sp, z0, x1, x1 + sp, (s, t) => (s && !t ? k : 1)); pc(z0 - sp, z0, x0 - sp, x0, (s, t) => (s && t ? k : 1)); },
  };
  return F;
}
// the stations eng.js hands over (kind, their places): built for every deck
function engStationsBuild(kind, places) {
  engFitInit(); engAssign(kind, places); const b = EF.b, P = EF_P, GA = EF_GA, GW = EF_GW, uv = ED_UV, one = [1, 1, 1];
  const hit = (id, p, w, h, d, y, lz) => { const q = b.frame(p.x, p.z, p.ry).W(0, lz || 0), m = addHit(BOX(w, h, d), { station: id }, ENGROOT, q[0], p.y + y, q[1]); m.rotation.y = p.ry; };
  places.forEach((p, pi) => { const F = engFrameAt(p), th = 0.32;
    if (kind === 'wallcon') { const S = p.sys, zb = -0.42;
      F.bx('metal', -1.0, 1.0, 0, 0.1, zb + 0.04, 0.2, P.dark); F.bx('glow', -0.98, 0.98, 0.02, 0.045, 0.2, 0.204, GA(0.85));
      F.bx('metal', -1.08, 1.08, 0.1, 0.86, zb, 0.26, P.cab); F.bx('metal', -0.98, 0.98, 0.2, 0.76, 0.26, 0.268, (x, y) => { const q = Math.max(0, (y - p.y - 0.2) / 0.56), k = q * q; return [P.dark[0] + 0.2 * k, P.dark[1] + 0.085 * k, P.dark[2] + 0.02 * k]; }); for (let i = 0; i < 5; i++) F.bx('metal', 0.3, 0.9, 0.3 + i * 0.05, 0.325 + i * 0.05, 0.268, 0.275, P.mid);
      [-0.86, -0.78, -0.7].forEach((x, i) => F.bx('glow', x, x + 0.05, 0.62, 0.67, 0.268, 0.272, i === 1 ? EF_GB(0.8) : GA(0.8))); F.bx('metal', -0.9, -0.3, 0.3, 0.52, 0.268, 0.276, P.mid);
      F.bx('metal', -1.1, 1.1, 0.86, 0.905, -0.12, 0.37, P.dark); F.bx('glow', -1.04, 1.04, 0.868, 0.882, 0.37, 0.374, GA(0.9)); // the desk's front edge, a line of light under it
      F.geo('metal', new THREE.BoxGeometry(2.1, 0.03, 0.47), 0, 0.975, 0.125, P.dark, 0, th); F.slope('art', 1.98, 0.42, 0, 0.975 + 0.017 * Math.cos(th), 0.125 + 0.017 * Math.sin(th), th, uv('L' + (p.rank % 6)));
      F.bx('metal', -1.08, 1.08, 0.9, 2.0, zb, -0.14, P.cab); F.bx('metal', -1.04, 1.04, 1.07, 1.97, -0.14, -0.126, P.dark);
      F.scr('art', -1.0, 0.44, 1.115, 1.925, -0.123, uv(S)); F.scr('art', 0.5, 1.0, 1.115, 1.925, -0.123, uv('K' + ((p.rank * 3 + p.n) % 8)));
      [-1, 1].forEach((s) => { F.bx('metal', Math.min(s * 1.08, s * 1.15), Math.max(s * 1.08, s * 1.15), 0, 0.98, zb, 0.34, P.dark); F.bx('metal', Math.min(s * 1.08, s * 1.15), Math.max(s * 1.08, s * 1.15), 0.98, 2.3, zb, 0.04, P.dark); F.bx('glow', s * 1.115 - 0.012, s * 1.115 + 0.012, 1.0, 1.98, 0.04, 0.044, GA(0.75)); });
      F.bx('metal', -1.15, 1.15, 2.0, 2.3, zb, 0.13, P.dark); F.scr('art', -0.93, 0.93, 2.03, 2.27, 0.134, uv('H' + S)); F.bx('glow', -0.95, 0.95, 1.992, 2.0, -0.06, 0.08, GW(0.9)); // the hood: its name, a light under it
      F.pool(-1.0, 1.0, 0.38, 2.1, GA(0.15)); F.shade(-1.15, 1.15, zb, 0.36, 0.5, 0.35);
      hit('eng:s:' + S, p, 2.2, 1.5, 0.8, 1.15); }
    else if (kind === 'corecon') { const S = p.sys, t2 = 0.5; // a pedestal and a head tipped up to you
      F.bx('metal', -0.42, 0.42, 0, 0.06, -0.3, 0.24, P.dark); F.bx('metal', -0.3, 0.3, 0.06, 0.82, -0.22, 0.12, P.cab); F.bx('metal', -0.24, 0.24, 0.16, 0.7, 0.12, 0.128, P.dark); F.bx('glow', -0.2, 0.2, 0.62, 0.64, 0.128, 0.132, GA(0.8));
      F.geo('metal', new THREE.BoxGeometry(1.44, 0.09, 0.78), 0, 0.99, 0.0, P.dark, 0, t2); F.slope('art', 1.24, 0.6975, 0, 0.99 + 0.047 * Math.cos(t2), 0.047 * Math.sin(t2), t2, uv(S));
      F.geo('glow', new THREE.BoxGeometry(1.36, 0.012, 0.012), 0, 0.99 - 0.39 * Math.sin(t2) - 0.03, 0.39 * Math.cos(t2), GA(0.9), 0, t2);
      [-1, 1].forEach((s) => F.geo('metal', new THREE.CylinderGeometry(0.014, 0.014, 0.6, 6), s * 0.75, 1.0, 0.0, P.steel, 0, Math.PI / 2 + t2));
      F.pool(-0.6, 0.6, 0.3, 1.4, GA(0.12)); F.shade(-0.5, 0.5, -0.35, 0.3, 0.55, 0.3); hit('eng:s:' + S, p, 1.4, 1.5, 0.8, 1.15); }
    else if (kind === 'island' && (p.n === 7 || (p.n === 6 && p.z < 70))) { const S = p.sys, S2 = ENG_ISLE[(ENG_ISLE.indexOf(S) + 2) % 4], t2 = 0.5; // Deck 7's plot desks: low, a head each side tipped up to its operator (the wall display behind stays in view)
      F.bx('metal', -0.9, 0.9, 0, 0.08, -0.36, 0.36, P.dark); F.bx('metal', -0.95, 0.95, 0.08, 0.84, -0.42, 0.42, P.cab); [1, -1].forEach((sg) => { F.bx('glow', -0.9, 0.9, 0.02, 0.04, Math.min(sg * 0.36, sg * 0.364), Math.max(sg * 0.36, sg * 0.364), GA(0.8)); F.bx('metal', -0.85, 0.85, 0.18, 0.74, Math.min(sg * 0.42, sg * 0.428), Math.max(sg * 0.42, sg * 0.428), P.dark); });
      [[1, S], [-1, S2]].forEach(([sg, k], i) => { const ry2 = i ? Math.PI : 0, mm = (ly, lz, rx2) => F.f.m(0, p.y + ly, sg * lz, ry2, rx2);
        b.add('metal', new THREE.BoxGeometry(1.84, 0.07, 0.7), mm(1.0, 0.31, t2), P.dark); const yy = p.y + 1.0 + 0.037 * Math.cos(t2), zz = sg * (0.31 + 0.037 * Math.sin(t2)), rx = -(Math.PI / 2 - t2);
        b.add('art', new THREE.PlaneGeometry(1.16, 0.6525), F.f.m(sg * -0.3, yy, zz, ry2, rx), one, uv(k)); b.add('art', new THREE.PlaneGeometry(0.4, 0.648), F.f.m(sg * 0.58, yy, zz, ry2, rx), one, uv('K' + ((p.rank * 2 + i * 3 + 1) % 8)));
        b.add('glow', new THREE.BoxGeometry(1.8, 0.012, 0.012), mm(1.0 - 0.35 * Math.sin(t2) - 0.028, 0.31 + 0.35 * Math.cos(t2), t2), GA(0.9)); });
      F.pool(-0.9, 0.9, 0.45, 1.7, GA(0.11)); F.pool(-0.9, 0.9, -0.45, -1.7, GA(0.11)); F.shade(-0.95, 0.95, -0.44, 0.44, 0.5, 0.35);
      hit('eng:s:' + S, p, 1.9, 1.3, 0.6, 1.0, 0.3); hit('eng:s:' + S2, p, 1.9, 1.3, 0.6, 1.0, -0.3); }
    else if (kind === 'island') { const S = p.sys, S2 = ENG_ISLE[(ENG_ISLE.indexOf(S) + 2) % 4]; // a kiosk: a body, a slab of screen with a display on each face, a touch shelf each side
      F.bx('metal', -0.9, 0.9, 0, 0.08, -0.26, 0.26, P.dark); F.bx('metal', -0.95, 0.95, 0.08, 0.9, -0.3, 0.3, P.cab); F.bx('glow', -0.9, 0.9, 0.02, 0.04, 0.26, 0.264, GA(0.8)); F.bx('glow', -0.9, 0.9, 0.02, 0.04, -0.264, -0.26, GA(0.8));
      [-0.7, 0.7].forEach((x) => F.bx('metal', x - 0.04, x + 0.04, 0.9, 1.06, -0.03, 0.03, P.steel)); F.bx('metal', -0.82, 0.82, 1.02, 1.94, -0.045, 0.045, P.dark);
      F.scr('art', -0.75, 0.75, 1.06, 1.9, 0.047, uv(S)); F.scr('art', -0.75, 0.75, 1.06, 1.9, -0.047, uv(S2), Math.PI);
      [1, -1].forEach((s, i) => { F.geo('metal', new THREE.BoxGeometry(1.86, 0.03, 0.34), 0, 0.93, s * 0.33, P.dark, 0, s * th); b.add('art', new THREE.PlaneGeometry(1.7, 0.28), F.f.m(0, p.y + 0.93 + 0.017, s * 0.335, i ? Math.PI : 0, -(Math.PI / 2 - th)), one, uv('L' + ((p.rank + i * 3) % 6))); });
      F.bx('glow', -0.82, 0.82, 1.94, 1.948, -0.045, 0.045, GA(0.7)); F.pool(-0.9, 0.9, 0.3, 1.7, GA(0.11)); F.pool(-0.9, 0.9, -0.3, -1.7, GA(0.11)); F.shade(-0.95, 0.95, -0.48, 0.48, 0.5, 0.35);
      hit('eng:s:' + S, p, 1.9, 1.6, 0.6, 1.2, 0.3); hit('eng:s:' + S2, p, 1.9, 1.6, 0.6, 1.2, -0.3); }
    else if (kind === 'msd' && p.n === 6) { // Deck 6's is the briefing table: sat at, eight seats, the turnover's items let into its top, a light hung over it
      const K6 = { segs: ENG.segs[6], obs: ENG.obs[6] }, R = F.R; F.bx('metal', -1.3, 1.3, 0, 0.05, -0.42, 0.42, P.dark); [-0.95, 0.95].forEach((x) => F.bx('metal', x - 0.2, x + 0.2, 0.05, 0.7, -0.32, 0.32, P.cab)); F.bx('metal', -0.75, 0.75, 0.3, 0.62, -0.05, 0.05, P.cab);
      F.bx('metal', -1.6, 1.6, 0.7, 0.76, -0.75, 0.75, P.dark); [[-1.58, 1.58, 0.75, 0.754], [-1.58, 1.58, -0.754, -0.75]].forEach(([a, c, d, e]) => F.bx('glow', a, c, 0.716, 0.73, d, e, GA(0.9))); [[1.6, 1.604], [-1.604, -1.6]].forEach(([a, c]) => F.bx('glow', a, c, 0.716, 0.73, -0.73, 0.73, GA(0.9)));
      b.grid('artC', F.T(-1.3, 0.763, 0.305), R(2.6, 0), R(0, -0.61), 1, 1, one, ED_UVC('BRF')); F.bx('metal', -1.34, 1.34, 0.76, 0.762, -0.345, 0.345, P.cab);
      const seat = (lx, lz, ry2) => { F.geo('metal', new THREE.CylinderGeometry(0.22, 0.24, 0.03, 16), lx, 0.015, lz, P.dark); F.geo('metal', new THREE.CylinderGeometry(0.035, 0.045, 0.42, 8), lx, 0.24, lz, P.steel); F.geo('metal', RBOX(0.46, 0.07, 0.44, 0.02), lx, 0.47, lz, P.hide, ry2);
        F.geo('metal', RBOX(0.44, 0.34, 0.05, 0.02), lx + Math.sin(ry2) * 0.21, 0.72, lz + Math.cos(ry2) * 0.21, P.hide, ry2, 0.1); const q = F.f.W(lx, lz); kitObs(K6, q[0], q[1], 0.28); F.shade(lx - 0.2, lx + 0.2, lz - 0.2, lz + 0.2, 0.6, 0.15); };
      [-1.0, 0, 1.0].forEach((x) => { seat(x, 1.14, 0); seat(x, -1.14, Math.PI); }); seat(2.02, 0, Math.PI / 2); seat(-2.02, 0, -Math.PI / 2);
      [-0.45, 0.45].forEach((z) => { F.bx('metal', -1.35, 1.35, 2.2, 2.27, z - 0.05, z + 0.05, P.dark); F.bx('glow', -1.3, 1.3, 2.194, 2.2, z - 0.035, z + 0.035, GW(1)); }); [-1.35, 1.35].forEach((x) => F.bx('metal', x - 0.05, x + 0.05, 2.2, 2.27, -0.45, 0.45, P.dark));
      [[-1.2, -0.45], [1.2, -0.45], [-1.2, 0.45], [1.2, 0.45]].forEach(([x, z]) => F.bx('metal', x - 0.012, x + 0.012, 2.27, STD.room.h, z - 0.012, z + 0.012, P.steel));
      b.grid('add', F.T(-2.3, 0.012, 1.7), R(4.6, 0), R(0, -3.4), 4, 4, (s, t) => GW(0.07 * (1 - Math.pow(Math.abs(2 * s - 1), 2)) * (1 - Math.pow(Math.abs(2 * t - 1), 2)))); F.shade(-1.45, 1.45, -0.6, 0.6, 0.5, 0.45); hit('eng:brief', p, 3.2, 0.5, 1.5, 0.85); }
    else if (kind === 'auxcon') { // auxiliary control's console (Deck 5; the plan's bench there): helm and ship's systems on a tilted head, repeaters behind them, two seats
      const K5 = { segs: ENG.segs[5], obs: ENG.obs[5] }, t2 = 0.42; F.bx('metal', -0.9, 0.9, 0, 0.08, -0.34, 0.3, P.dark); F.bx('glow', -0.88, 0.88, 0.02, 0.04, 0.3, 0.304, GA(0.85)); F.bx('metal', -0.98, 0.98, 0.08, 0.8, -0.4, 0.34, P.cab);
      F.bx('metal', -0.9, 0.9, 0.18, 0.7, 0.34, 0.348, (x, y) => { const q = Math.max(0, (y - p.y - 0.18) / 0.52), k = q * q; return [P.dark[0] + 0.2 * k, P.dark[1] + 0.085 * k, P.dark[2] + 0.02 * k]; });
      F.geo('metal', new THREE.BoxGeometry(1.98, 0.07, 0.62), 0, 0.93, 0.02, P.dark, 0, t2); [[-0.48, 'AX1'], [0.48, 'AX2']].forEach(([x, k]) => F.slope('artC', 0.88, 0.43, x, 0.93 + 0.037 * Math.cos(t2), 0.02 + 0.037 * Math.sin(t2), t2, ED_UVC(k)));
      F.geo('glow', new THREE.BoxGeometry(1.9, 0.012, 0.012), 0, 0.93 - 0.31 * Math.sin(t2) - 0.03, 0.02 + 0.31 * Math.cos(t2), GA(0.9), 0, t2);
      F.bx('metal', -0.98, 0.98, 0.8, 1.34, -0.4, -0.3, P.dark); [-0.66, 0, 0.66].forEach((x, i) => F.scr('art', x - 0.13, x + 0.13, 0.88, 1.3, -0.297, uv('K' + (i * 3 + 1)))); [-0.33, 0.33].forEach((x, i) => { F.scr('art', x - 0.15, x + 0.15, 1.12, 1.276, -0.297, uv('S' + (i * 2 + 1))); F.scr('art', x - 0.15, x + 0.15, 0.92, 1.076, -0.297, uv('S' + (i * 2 + 4))); });
      [-0.48, 0.48].forEach((x) => { F.geo('metal', new THREE.CylinderGeometry(0.22, 0.24, 0.03, 16), x, 0.015, 0.98, P.dark); F.geo('metal', new THREE.CylinderGeometry(0.035, 0.045, 0.42, 8), x, 0.24, 0.98, P.steel); F.geo('metal', RBOX(0.46, 0.07, 0.44, 0.02), x, 0.47, 0.98, P.hide); F.geo('metal', RBOX(0.44, 0.4, 0.05, 0.02), x, 0.75, 1.19, P.hide, 0, 0.1); const q = F.f.W(x, 0.98); kitObs(K5, q[0], q[1], 0.28); F.shade(x - 0.2, x + 0.2, 0.78, 1.18, 0.6, 0.15); });
      F.pool(-0.95, 0.95, 0.36, 1.9, GA(0.12)); F.shade(-0.98, 0.98, -0.4, 0.34, 0.5, 0.35); hit('eng:aux', p, 1.9, 1.3, 0.8, 0.95); }
    else if (kind === 'msd') { // the situation table: the ship's cutaway under glass, read from the door's side; the hologram stands over it
      F.bx('metal', -1.2, 1.2, 0, 0.08, -0.42, 0.42, P.dark); F.bx('metal', -1.3, 1.3, 0.08, 0.8, -0.5, 0.5, P.cab); F.bx('metal', -1.62, 1.62, 0.8, 0.9, -0.77, 0.77, P.dark);
      [[-1.6, 1.6, 0.77, 0.774], [-1.6, 1.6, -0.774, -0.77]].forEach(([a, c, d, e]) => F.bx('glow', a, c, 0.815, 0.83, d, e, GA(0.9))); [[1.62, 1.624], [-1.624, -1.62]].forEach(([a, c]) => F.bx('glow', a, c, 0.815, 0.83, -0.75, 0.75, GA(0.9)));
      b.grid('artB', F.T(1.5, 0.903, -0.66), [F.R(-3.0, 0)[0], 0, F.R(-3.0, 0)[2]], [F.R(0, 1.32)[0], 0, F.R(0, 1.32)[2]], 1, 1, one, p.n === 7 ? [0.002, 0.004, 0.646, 0.996] : [0.66, 0.004, 0.998, 0.996]);
      F.geo('metal', new THREE.TorusGeometry(0.34, 0.03, 8, 28), 0, 0.915, 0, P.steel, 0, Math.PI / 2); F.geo('glow', new THREE.TorusGeometry(0.3, 0.012, 6, 28), 0, 0.925, 0, EF_GB(1), 0, Math.PI / 2);
      F.shade(-1.3, 1.3, -0.5, 0.5, 0.42, 0.5); F.pool(-1.5, 1.5, 0.78, 2.0, GA(0.1)); F.pool(-1.5, 1.5, -0.78, -2.0, GA(0.1));
      hit('eng:s:MSD', p, 3.2, 0.5, 1.5, 0.95); if (p.n === 7) { EF.table = F.T(0, 0, 0); hit('eng:holo', p, 2.4, 0.9, 1.3, 1.75); } }
    else if (kind === 'chiefdesk') { // the chief's desk: two screens on arms, a strip of keys, a lamp
      F.bx('metal', -0.9, 0.9, 0.74, 0.79, -0.4, 0.4, P.dark); [-0.65, 0.65].forEach((x) => F.bx('metal', x - 0.22, x + 0.22, 0, 0.74, -0.35, 0.35, P.cab)); F.bx('metal', -0.43, 0.43, 0.2, 0.74, -0.36, -0.33, P.cab); F.bx('glow', -0.88, 0.88, 0.725, 0.738, 0.4, 0.404, GA(0.9));
      [[-0.37, 'DUTY'], [0.37, 'RXN']].forEach(([x, k]) => { F.bx('metal', x - 0.025, x + 0.025, 0.79, 0.98, -0.3, -0.26, P.steel); F.bx('metal', x - 0.35, x + 0.35, 0.96, 1.38, -0.3, -0.27, P.dark); F.scr('art', x - 0.33, x + 0.33, 0.985, 1.356, -0.268, uv(k)); });
      F.slope('art', 0.62, 0.13, 0, 0.794, 0.1, 0.02, uv('L1')); F.shade(-0.9, 0.9, -0.4, 0.4, 0.55, 0.3); hit('eng:s:DUTY', p, 1.8, 0.9, 0.8, 1.1); }
  });
}
// a small screen part of one of eng.js's props (cabinets, benches, regulators, wall boxes): into the displays' mesh
function engScreenPart(kind, part, places) {
  engFitInit(); const b = EF.b, f2 = part.mat === ENGM.face2;
  places.forEach((p, i) => { const c = kind === 'bench' ? (f2 ? 'BENCH' : 'S' + (i % 4)) : kind === 'regulator' ? 'S6' : kind === 'cabinet' ? 'S' + (i % 6) : 'S' + ((i * 3 + 1) % 6); b.add('art', part.geo, b.M(p.x, p.y, p.z, p.ry), [1, 1, 1], ED_UV(c)); });
}
// where eng.js's detail pass must leave Deck 7's walls clear: the forward wall, and round each rib
const EF_WALL = { 7: 11.14, 6: 11.84, 5: 12.14 }; // each deck's long walls' inner faces
const EF_RIBS = { 7: { 1: [69.0, 72.9, 77.5, 80.5, 83.5, 86.5, 89.75], '-1': [69.0, 84.0, 87.0, 90.0] }, 6: { 1: [69.0, 74.75, 77.75, 81.25, 84.75, 88.6], '-1': [69.0, 74.75, 77.75, 80.75, 83.75, 87.25] }, 5: { 1: [76.5, 79.5, 82.5, 87.25], '-1': [81.25, 84.75, 88.1] } };
function engKeepOut(n, x, z) {
  const R = EF_RIBS[n], W = EF_WALL[n]; if (!R) return false; if (Math.abs(x) > W - 1.6 && R[x > 0 ? 1 : -1].some((rz) => Math.abs(z - rz) < 0.75)) return true;
  return (n === 7 && z < 66.3 && Math.abs(x) < 10) || (n === 6 && ((z < 66.3 && Math.abs(x) < 8.4) || (x < -10.4 && ((z > 94 && z < 99.8) || (z > 75 && z < 83.6))))) || (n === 5 && x < -11 && z > 74.6 && z < 78.6);
}

// ---------- shared by the three decks' fit-out ----------
// a deck's tools: F its frame (world x and z, y from its floor), boxes, cylinders, wall and floor quads, hit boxes
function engFitTools(n) {
  const b = EF.b, Y = deckY(n), K = { segs: ENG.segs[n], obs: ENG.obs[n] }, F = engFrameAt({ x: 0, z: 0, y: Y, ry: 0 }), { M, add, grid } = b, P = EF_P;
  const box = (k, x0, x1, y0, y1, z0, z1, c) => F.bx(k, Math.min(x0, x1), Math.max(x0, x1), y0, y1, Math.min(z0, z1), Math.max(z0, z1), c), cyl = (k, x, y0, y1, z, rT, rB, c, seg) => add(k, new THREE.CylinderGeometry(rT, rB, y1 - y0, seg || 14), M(x, Y + (y0 + y1) / 2, z), c);
  const wall = (k, a, c, y0, y1, col, uvr) => grid(k, [a[0], Y + y0, a[1]], [c[0] - a[0], 0, c[1] - a[1]], [0, y1 - y0, 0], 1, 1, col, uvr), floor = (k, x0, x1, z0, z1, y, c) => grid(k, [x0, Y + y, z0], [0, 0, z1 - z0], [x1 - x0, 0, 0], 1, 1, c);
  const hit = (id, x, y, z, w, h, d) => addHit(BOX(w, h, d), { station: id }, ENGROOT, x, Y + y, z), chan = (x0, x1, z0, z1) => { floor('metal', x0 - 0.02, x1 + 0.02, z0 - (x1 - x0 > 0.2 ? 0.02 : 0), z1 + (x1 - x0 > 0.2 ? 0.02 : 0), 0.0065, P.dark); floor('glow', x0, x1, z0, z1, 0.0085, EF_GA(0.55)); };
  const room = ENG.plan[n].F.spaces.find((s) => /^Main engineering/.test(s.n)), rd = ewz(...room.door);
  return { b, Y, K, F, M, add, grid, box, cyl, wall, floor, hit, chan, door: rd, RH: STD.room.h };
}
// the ribs on a deck's long walls: a buttress with a line of light down its face, a beam from its head across the ceiling
// (to the well's edge beside the well, right across forward and aft of it; none where a stair climbs through the ceiling)
function engRibs(T, n) {
  const XS = EF_WALL[n], P = EF_P, { Y, box, add, M, F, RH } = T, sh = new THREE.Shape(); [[0, 0], [0.5, 0], [0.5, 0.22], [0.27, 0.95], [0.27, 2.05], [0.78, 2.5], [0.78, 2.75], [0, 2.75]].forEach(([d, y], i) => (i ? sh.lineTo(d, y) : sh.moveTo(d, y))); sh.closePath();
  const rg = new THREE.ExtrudeGeometry(sh, { depth: 0.24, bevelEnabled: false }), up = ENG.plan[n].L.stairs.filter((s) => s.lo === n);
  [1, -1].forEach((sd) => EF_RIBS[n][sd].forEach((rz) => { add('metal', rg, sd > 0 ? M(XS, Y, rz + 0.12, Math.PI) : M(-XS, Y, rz - 0.12), (x, y) => { const q = 0.8 + 0.5 * (y - Y) / 2.75; return [P.dark[0] * q, P.dark[1] * q, P.dark[2] * q]; });
    const xf = sd * (XS - 0.27); box('glow', xf, xf - sd * 0.004, 1.0, 2.0, rz - 0.02, rz + 0.02, EF_GA(0.9)); box('metal', xf, xf - sd * 0.02, 0.28, 0.9, rz - 0.07, rz + 0.07, P.cab);
    const well = rz > 74.5 && rz < 89.5, xa = sd * (XS - 0.78), xb = well ? sd * 5.25 : -sd * (XS - 0.78), stair = up.some((s) => sd * (s.x[0] + s.x[1]) > 0 && rz + 64 > s.m0 - 0.4 && rz + 64 < s.m1 + 0.4);
    if (!stair && (well || sd > 0)) { box('metal', xa, xb, 2.5, RH, rz - 0.1, rz + 0.1, P.dark); box('metal', xa, xb, 2.46, 2.5, rz - 0.15, rz + 0.15, P.cab); }
    F.shade(Math.min(sd * XS, sd * (XS - 0.5)), Math.max(sd * XS, sd * (XS - 0.5)), rz - 0.12, rz + 0.12, 0.55, 0.3); }));
}
// pipe runs under a deck's ceiling, fore and aft either side of the well, on hangers
function engPipes(T, z0, z1) {
  const P = EF_P, { Y, box, add, M, RH } = T, L = z1 - z0;
  [-1, 1].forEach((sd) => { [[6.55, 0.05, P.steel], [6.7, 0.035, [0.3, 0.16, 0.05]], [6.82, 0.035, P.cab], [7.0, 0.06, P.dark]].forEach(([x, r, c]) => add('metal', new THREE.CylinderGeometry(r, r, L, 8), M(sd * x, Y + 2.66, (z0 + z1) / 2, 0, Math.PI / 2), c));
    for (let z = z0 + 1.5; z < z1 - 0.5; z += 3) { box('metal', sd * 6.78 - 0.34, sd * 6.78 + 0.34, 2.56, 2.59, z - 0.03, z + 0.03, P.dark); [-0.32, 0.32].forEach((o) => box('metal', sd * 6.78 + o - 0.012, sd * 6.78 + o + 0.012, 2.59, RH, z - 0.012, z + 0.012, P.steel)); if (Math.round((z - z0 - 1.5) / 3) % 3 === 1) box('glow', sd * 6.7 - 0.05, sd * 6.7 + 0.05, 2.615, 2.62, z + 0.4, z + 0.7, EF_GA(0.9)); } });
}
// a portal round a door (a frame whose +z is into the room, at the door's middle on the wall's face): jambs with a line of
// blue light, a head with the door's name
function engPortal(Ff, mat, uvr) {
  [-1, 1].forEach((s) => { Ff.bx('metal', Math.min(s * 0.64, s * 0.86), Math.max(s * 0.64, s * 0.86), 0, 2.36, 0, 0.18, EF_P.dark); Ff.bx('glow', s * 0.64 - 0.012, s * 0.64 + 0.012, 0.25, 2.2, 0.18, 0.184, EF_GB(0.9)); });
  Ff.bx('metal', -0.86, 0.86, 2.36, 2.68, 0, 0.24, EF_P.dark); Ff.scr(mat, -0.7, 0.7, 2.43, 2.61, 0.244, uvr); Ff.bx('glow', -0.6, 0.6, 2.352, 2.36, 0.06, 0.2, EF_GW(0.9));
}
// a wall board: a bezel on the wall (frame Ff, +z into the room), the picture, lines of light over and under, a plinth
function engBoard(Ff, mat, uvr, x0, x1, y0, y1) {
  Ff.bx('metal', x0 - 0.06, x1 + 0.06, y0 - 0.06, y1 + 0.06, 0, 0.08, EF_P.dark); Ff.scr(mat, x0, x1, y0, y1, 0.084, uvr); Ff.bx('glow', x0 - 0.06, x1 + 0.06, y0 - 0.085, y0 - 0.06, 0.03, 0.085, EF_GA(1)); Ff.bx('glow', x0 - 0.06, x1 + 0.06, y1 + 0.06, y1 + 0.075, 0.03, 0.085, EF_GA(0.7));
  if (y0 > 0.3) Ff.bx('metal', x0, x1, 0, y0 - 0.12, 0, 0.16, EF_P.cab); Ff.pool(x0, x1, 0.17, 2.8, EF_GA(0.12));
}

// ---------- Deck 6's fit-out: the briefing end forward (two boards on the wall, the table before them), a parts crib and a
// coil test stand aft, ribs, pipes, light channels ----------
function engFit6() {
  const T = engFitTools(6), { b, Y, K, F, M, add, grid, box, cyl, wall, floor, hit, chan, RH } = T, P = EF_P, GA = EF_GA, GB = EF_GB, GW = EF_GW, uvC = ED_UVC, one = [1, 1, 1], ZF = 65.56;
  engRibs(T, 6); engPipes(T, 66.1, 101.4);
  // the forward wall: damage control to port of the door, work orders to starboard, a rib at each outer end
  const Fw = engFrameAt({ x: 0, z: ZF, y: Y, ry: 0 }), dx = T.door[0]; engPortal(engFrameAt({ x: dx, z: ZF, y: Y, ry: 0 }), 'artC', uvC('P6'));
  engBoard(Fw, 'artC', uvC('DC'), dx - 6.3, dx - 1.2, 0.55, 2.54); engBoard(Fw, 'artC', uvC('WO'), dx + 1.2, dx + 6.3, 0.55, 2.54); hit('eng:dcboard', dx - 3.75, 1.5, ZF + 0.3, 5.1, 2.0, 0.5); hit('eng:orders', dx + 3.75, 1.5, ZF + 0.3, 5.1, 2.0, 0.5);
  { const sh = new THREE.Shape(); [[0, 0], [0.5, 0], [0.5, 0.22], [0.34, 0.95], [0.34, 2.05], [0.78, 2.5], [0.78, 2.75], [0, 2.75]].forEach(([d, y], i) => (i ? sh.lineTo(d, y) : sh.moveTo(d, y))); sh.closePath(); const fg = new THREE.ExtrudeGeometry(sh, { depth: 0.24, bevelEnabled: false });
    [dx - 6.42, dx + 6.66].forEach((x) => { add('metal', fg, M(x, Y, ZF, -Math.PI / 2), P.dark); box('glow', x - 0.14, x - 0.1, 1.0, 2.0, ZF + 0.34, ZF + 0.344, GA(0.9)); box('metal', x - 0.19, x - 0.05, 0.28, 0.9, ZF + 0.34, ZF + 0.36, P.cab); }); }

  // the parts crib (port, aft): four bays of shelves, bins on them, a light under each shelf, its sign over it
  { const xb = -11.76, xf = -11.2, z0 = 94.5, z1 = 99.3, bay = (z1 - z0) / 4, r = mulberry(61), cols = [[0.34, 0.15, 0.03], [0.1, 0.105, 0.12], [0.06, 0.12, 0.2], [0.2, 0.2, 0.2], [0.3, 0.06, 0.04]];
    box('metal', xb, xb + 0.03, 0, 2.2, z0, z1, P.dark); for (let i = 0; i <= 4; i++) box('metal', xb, xf, 0, 2.24, z0 + i * bay - 0.025, z0 + i * bay + 0.025, P.cab);
    [0.12, 0.62, 1.12, 1.62, 2.2].forEach((y, si) => { box('metal', xb, xf, y, y + 0.035, z0, z1, P.dark); if (si) box('glow', xf - 0.03, xf - 0.012, y - 0.012, y, z0 + 0.05, z1 - 0.05, GW(0.55)); if (si === 4) return;
      for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { if (r() < 0.12) continue; const w = bay / 3 - 0.07, zc = z0 + i * bay + 0.035 + (j + 0.5) * (bay - 0.07) / 3, h = 0.2 + r() * 0.2, c = cols[Math.floor(r() * cols.length)], d = 0.34 + r() * 0.12;
        box('metal', xf - 0.04 - d, xf - 0.04, y + 0.035, y + 0.035 + h, zc - w / 2, zc + w / 2, c); box('glow', xf - 0.04, xf - 0.037, y + 0.06, y + 0.1, zc - w * 0.3, zc + w * 0.1, r() < 0.2 ? GB(0.7) : GA(0.5)); } });
    box('metal', xb, xf + 0.02, 2.2, 2.4, z0, z1, P.dark); wall('artC', [xf + 0.024, (z0 + z1) / 2 + 0.66], [xf + 0.024, (z0 + z1) / 2 - 0.66], 2.205, 2.395, one, uvC('CRIB')); // (kept under eng.js's cable tray, which stands in from the wall here) kitSeg(K, xf, z0, xf, z1, 0.15); hit('eng:crib', xf + 0.2, 1.2, (z0 + z1) / 2, 0.5, 2.2, z1 - z0);
    F.shade(xb, xf, z0, z1, 0.5, 0.35); grid('add', [xf, Y + 0.011, z0], [1.6, 0, 0], [0, 0, z1 - z0], 3, 4, (s, t) => GW(0.07 * (1 - s) * (1 - s) * (1 - Math.pow(Math.abs(2 * t - 1), 3)))); }

  // the coil test stand (starboard, aft): a spare field coil in a cradle under a scanner's arch, its readings beside it
  { const x = 7.4, z = 96.6, cu = [0.36, 0.16, 0.05]; box('metal', x - 0.9, x + 0.9, 0, 0.06, z - 1.05, z + 1.05, P.dark); [[x - 0.9, x + 0.9, z - 1.05, z - 1.02], [x - 0.9, x + 0.9, z + 1.02, z + 1.05], [x - 0.9, x - 0.87, z - 1.05, z + 1.05], [x + 0.87, x + 0.9, z - 1.05, z + 1.05]].forEach(([a, c, d, e]) => box('glow', a, c, 0.06, 0.064, d, e, GA(0.5)));
    add('metal', new THREE.TorusGeometry(0.62, 0.12, 12, 40), M(x, Y + 1.02, z, Math.PI / 2), cu); for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; add('metal', new THREE.TorusGeometry(0.135, 0.022, 6, 14), M(x, Y + 1.02 + Math.sin(a) * 0.62, z + Math.cos(a) * 0.62, 0, a + Math.PI / 2), P.dark); }
    add('glow', new THREE.TorusGeometry(0.48, 0.014, 6, 40), M(x, Y + 1.02, z, Math.PI / 2), GB(1)); [-0.5, 0.5].forEach((o) => { box('metal', x - 0.2, x + 0.2, 0.06, 0.34, z + o - 0.07, z + o + 0.07, P.cab); add('metal', new THREE.BoxGeometry(0.34, 0.1, 0.2), M(x, Y + 0.4, z + o * 0.96, 0, o > 0 ? -0.5 : 0.5), P.dark); });
    [-0.98, 0.98].forEach((o) => { box('metal', x - 0.08, x + 0.08, 0.06, 2.1, z + o - 0.06, z + o + 0.06, P.cab); box('glow', x - 0.03, x + 0.03, 0.4, 1.9, z + o - Math.sign(o) * 0.064, z + o - Math.sign(o) * 0.06, GB(0.8)); }); box('metal', x - 0.1, x + 0.1, 2.1, 2.24, z - 1.04, z + 1.04, P.cab); box('glow', x - 0.04, x + 0.04, 2.094, 2.1, z - 0.9, z + 0.9, GB(0.9));
    cyl('metal', x, 2.24, RH, z, 0.05, 0.05, P.steel, 8); kitObs(K, x, z, 1.0); hit('eng:coil', x, 1.1, z, 1.6, 1.9, 2.0); F.shade(x - 0.9, x + 0.9, z - 1.05, z + 1.05, 0.55, 0.4);
    add('add', new THREE.RingGeometry(0.2, 1.9, 28, 1), M(x, Y + 0.068, z, 0, -Math.PI / 2), (xx, yy, zz) => { const k = Math.max(0, 1 - Math.hypot(xx - x, zz - z) / 1.9); return GB(0.11 * k * k); });
    const Fp = engFrameAt({ x: x - 1.25, z: z - 1.0, y: Y, ry: -Math.PI * 0.75 }); Fp.bx('metal', -0.05, 0.05, 0, 1.0, -0.05, 0.05, P.steel); Fp.bx('metal', -0.2, 0.2, 0, 0.03, -0.16, 0.16, P.dark); Fp.geo('metal', new THREE.BoxGeometry(0.64, 0.05, 0.36), 0, 1.06, 0.02, P.dark, 0, 0.6); Fp.slope('artC', 0.58, 0.29, 0, 1.06 + 0.027 * Math.cos(0.6), 0.02 + 0.027 * Math.sin(0.6), 0.6, uvC('COIL')); kitObs(K, x - 1.25, z - 1.0, 0.25); }

  // repeaters on the port wall beside the stairwell, a bay each between the ribs: three systems with no station on this deck
  [['FUS', 76.25], ['FUEL', 79.25], ['SIF', 82.25]].forEach(([k, z]) => { const Fr = engFrameAt({ x: -EF_WALL[6], z, y: Y, ry: Math.PI / 2 }); Fr.bx('metal', -1.1, 1.1, 0.92, 2.42, 0, 0.07, P.dark); Fr.scr('art', -1.0, 1.0, 1.0, 2.125, 0.074, ED_UV(k)); Fr.scr('art', -0.775, 0.775, 2.17, 2.37, 0.074, ED_UV('H' + k));
    Fr.bx('glow', -1.1, 1.1, 0.895, 0.92, 0.02, 0.074, GA(1)); [-1, 1].forEach((sg) => Fr.bx('glow', sg * 1.06 - 0.01, sg * 1.06 + 0.01, 1.0, 2.1, 0.07, 0.074, GA(0.7))); Fr.pool(-1.0, 1.0, 0.1, 1.7, GA(0.1)); hit('eng:s:' + k, -EF_WALL[6] + 0.3, 1.6, z, 0.5, 1.5, 2.2); });

  // the upper injector's face (aft): two live panels between its lights
  [[-0.625, 2], [0.625, 1]].forEach(([x, i]) => { box('metal', x - 0.54, x + 0.54, 1.12, 1.74, 97.63, 97.7, P.dark); wall('live', [x + 0.5, 97.626], [x - 0.5, 97.626], 1.16, 1.7, one, ED_LIVE(i)); }); F.pool(-1.6, 1.6, 97.6, 95.6, GB(0.08));

  // light channels let into the deck on the operators' side of the wall stations (clear of the stairs)
  [[9.22, 9.26], [-9.26, -9.22]].forEach(([a, c]) => { chan(a, c, 66.4, 74.6); chan(a, c, 83.6, 93.0); });
}

// ---------- Deck 5's fit-out: auxiliary control to port forward (its viewer on the wall, its floor marked out), the hub where
// the core meets the ceiling and a gantry of beams round it, ribs, pipes ----------
function engFit5() {
  const T = engFitTools(5), { b, Y, K, F, M, add, grid, box, cyl, wall, floor, hit, chan, RH } = T, P = EF_P, GA = EF_GA, GB = EF_GB, GW = EF_GW, uvC = ED_UVC, one = [1, 1, 1], XW = EF_WALL[5], CZ = ENG_CORE[1];
  engRibs(T, 5); engPipes(T, 72.3, 91.7); engPortal(engFrameAt({ x: T.door[0], z: 72.06, y: Y, ry: 0 }), 'artC', uvC('P5F'));
  // auxiliary control: the viewer on the port wall (the console eng.js's plan puts before it is engStationsBuild's 'auxcon')
  { const Fv = engFrameAt({ x: -XW, z: 76.6, y: Y, ry: Math.PI / 2 }); engBoard(Fv, 'artC', uvC('AUX'), -1.6, 1.6, 0.86, 2.353); Fv.scr('artC', -0.98, 0.98, 2.44, 2.72, 0.05, uvC('AUXP')); Fv.bx('metal', -1.04, 1.04, 2.42, 2.75, 0, 0.046, P.dark);
    [-1, 1].forEach((s) => { Fv.bx('metal', Math.min(s * 1.66, s * 1.74), Math.max(s * 1.66, s * 1.74), 0, 2.45, 0, 0.14, P.cab); Fv.bx('glow', s * 1.7 - 0.012, s * 1.7 + 0.012, 0.9, 2.3, 0.14, 0.144, GB(0.8)); });
    hit('eng:aux', -XW + 0.3, 1.6, 76.6, 0.5, 1.6, 3.2);
    // its floor: a dark field with a line of light round it, open toward the walkway
    const x0 = -XW + 0.2, x1 = -8.1, z0 = 74.75, z1 = 78.45; floor('metal', x0, x1, z0, z1, 0.0055, [0.012, 0.015, 0.024]); chan(x0, x1, z0, z0 + 0.04); chan(x0, x1, z1 - 0.04, z1); chan(x1 - 0.04, x1, z0, z0 + 0.9); chan(x1 - 0.04, x1, z1 - 0.9, z1);
    // a light bar over the console
    box('metal', -10.3, -9.7, 2.5, 2.56, 75.5, 77.7, P.dark); box('glow', -10.2, -9.8, 2.494, 2.5, 75.6, 77.6, GW(0.9)); [75.7, 77.5].forEach((z) => box('metal', -10.012, -9.988, 2.56, RH, z - 0.012, z + 0.012, P.steel));
    grid('add', [-11.6, Y + 0.012, 75.0], [3.4, 0, 0], [0, 0, 3.2], 4, 4, (s, t) => GW(0.06 * (1 - Math.pow(Math.abs(2 * s - 1), 2)) * (1 - Math.pow(Math.abs(2 * t - 1), 2)))); }

  // where the core meets the ceiling: a collar, a ring on eight arms, light inside it; beams round it across and along the well
  { const yc = RH; add('metal', new THREE.CylinderGeometry(2.0, 1.8, 0.5, 32, 1, true), M(0, Y + yc - 0.25, CZ), P.cab); add('metal', new THREE.TorusGeometry(3.0, 0.13, 8, 56), M(0, Y + yc - 0.2, CZ, 0, Math.PI / 2), P.dark); add('glow', new THREE.TorusGeometry(2.82, 0.025, 6, 56), M(0, Y + yc - 0.32, CZ, 0, Math.PI / 2), GB(1)); add('glow', new THREE.TorusGeometry(1.86, 0.02, 6, 40), M(0, Y + yc - 0.5, CZ, 0, Math.PI / 2), GA(0.9));
    for (let k = 0; k < 8; k++) { const a = (k + 0.5) * Math.PI / 4, sx = Math.sin(a), cz = Math.cos(a); add('metal', new THREE.BoxGeometry(0.2, 0.22, 1.2), M(sx * 2.45, Y + yc - 0.13, CZ + cz * 2.45, a), P.dark); add('metal', new THREE.BoxGeometry(0.34, 0.3, 0.3), M(sx * 3.0, Y + yc - 0.17, CZ + cz * 3.0, a), P.cab); add('glow', new THREE.BoxGeometry(0.2, 0.01, 0.2), M(sx * 3.0, Y + yc - 0.325, CZ + cz * 3.0, a), k % 2 ? GA(0.9) : GB(0.9)); }
    [76.2, 87.8].forEach((z) => { box('metal', -5.2, 5.2, yc - 0.3, yc, z - 0.13, z + 0.13, P.dark); box('metal', -5.2, 5.2, yc - 0.34, yc - 0.3, z - 0.18, z + 0.18, P.cab); [-3.6, -1.2, 1.2, 3.6].forEach((x) => box('glow', x - 0.35, x + 0.35, yc - 0.346, yc - 0.34, z - 0.05, z + 0.05, GA(0.9))); });
    [-3.75, 3.75].forEach((x) => { box('metal', x - 0.13, x + 0.13, yc - 0.3, yc, 74.5, 89.5, P.dark); box('metal', x - 0.18, x + 0.18, yc - 0.34, yc - 0.3, 74.5, 89.5, P.cab); [78.6, 82, 85.4].forEach((z) => box('glow', x - 0.05, x + 0.05, yc - 0.346, yc - 0.34, z - 0.35, z + 0.35, GA(0.9))); });
    [[-3.75, 76.2], [3.75, 76.2], [-3.75, 87.8], [3.75, 87.8]].forEach(([x, z]) => box('metal', x - 0.24, x + 0.24, yc - 0.4, yc, z - 0.24, z + 0.24, P.cab)); }

  // light channels on the operators' side of the wall stations
  chan(-9.46, -9.42, 78.7, 90.6); chan(9.42, 9.46, 83.6, 91.0);
}

// ---------- Deck 7's fit-out ----------
function engFit7() {
  engFitInit(); const b = EF.b, Y7 = deckY(7), K = { segs: ENG.segs[7], obs: ENG.obs[7] }, P = EF_P, GA = EF_GA, GB = EF_GB, GW = EF_GW, uv = ED_UV, one = [1, 1, 1], RH = STD.room.h, CZ = ENG_CORE[1];
  const F = engFrameAt({ x: 0, z: 0, y: Y7, ry: 0 }), { M, add, grid } = b; // (world x and z, y from Deck 7's floor)
  const box = (k, x0, x1, y0, y1, z0, z1, c) => F.bx(k, x0, x1, y0, y1, z0, z1, c), cyl = (k, x, y0, y1, z, rT, rB, c, seg) => add(k, new THREE.CylinderGeometry(rT, rB, y1 - y0, seg || 14), M(x, Y7 + (y0 + y1) / 2, z), c);
  const wall = (k, a, c, y0, y1, col, uvr) => grid(k, [a[0], Y7 + y0, a[1]], [c[0] - a[0], 0, c[1] - a[1]], [0, y1 - y0, 0], 1, 1, col, uvr), floor = (k, x0, x1, z0, z1, y, c) => grid(k, [x0, Y7 + y, z0], [0, 0, z1 - z0], [x1 - x0, 0, 0], 1, 1, c);
  const hit = (id, x, y, z, w, h, d) => addHit(BOX(w, h, d), { station: id }, ENGROOT, x, Y7 + y, z), bez = (x0, x1, y0, y1, z0, z1) => box('metal', x0, x1, y0, y1, z0, z1, P.dark);
  const ZF = 65.56, XS = 11.14;

  // ---- the forward wall: the master systems display fills it to starboard; the damage-control and duty boards and the suit lockers to port ----
  // (two panels of one picture either side of a rib at x 4.245; the picture skips the rib, so nothing of it is hidden. The rib
  // also takes in a door-frame post of the deck shell's that stands there, 0.3 m into the room: see Requests in the log)
  { const x0 = 0.45, x1 = 9.85, y0 = 0.5, y1 = 2.55, xa = 4.125, xb = 4.365, us = (xa - x0) / (xa - x0 + x1 - xb); bez(x0 - 0.06, x1 + 0.06, y0 - 0.06, y1 + 0.06, ZF, ZF + 0.08);
    wall('artB', [x0, ZF + 0.084], [xa, ZF + 0.084], y0, y1, one, [0.001, 0.003, us, 0.997]); wall('artB', [xb, ZF + 0.084], [x1, ZF + 0.084], y0, y1, one, [us, 0.003, 0.999, 0.997]);
    const sh = new THREE.Shape(); [[0, 0], [0.5, 0], [0.5, 0.22], [0.34, 0.95], [0.34, 2.05], [0.78, 2.5], [0.78, 2.75], [0, 2.75]].forEach(([d, y], i) => (i ? sh.lineTo(d, y) : sh.moveTo(d, y))); sh.closePath(); const fg = new THREE.ExtrudeGeometry(sh, { depth: 0.24, bevelEnabled: false });
    [xb, 10.1].forEach((x) => { add('metal', fg, M(x, Y7, ZF, -Math.PI / 2), P.dark); box('glow', x - 0.14, x - 0.1, 1.0, 2.0, ZF + 0.34, ZF + 0.344, GA(0.9)); box('metal', x - 0.19, x - 0.05, 0.28, 0.9, ZF + 0.34, ZF + 0.36, P.cab); });
    box('glow', x0 - 0.06, x1 + 0.06, y0 - 0.085, y0 - 0.06, ZF + 0.03, ZF + 0.085, GA(1)); box('glow', x0 - 0.06, x1 + 0.06, y1 + 0.06, y1 + 0.075, ZF + 0.03, ZF + 0.085, GA(0.7)); box('metal', x0, x1, 0, 0.4, ZF, ZF + 0.16, P.cab);
    F.pool(x0, x1, ZF + 0.17, ZF + 3.2, GA(0.13)); hit('eng:s:MSD', (x0 + x1) / 2, 1.5, ZF + 0.3, x1 - x0, 2.0, 0.5); }
  [['DMG', -5.95], ['DUTY', -3.9]].forEach(([k, x], i) => { bez(x - 0.04, x + 2.0, 1.02, 1.94, ZF, ZF + 0.07); wall('art', [x, ZF + 0.074], [x + 1.44, ZF + 0.074], 1.07, 1.88, one, uv(k)); wall('art', [x + 1.48, ZF + 0.074], [x + 1.96, ZF + 0.074], 1.07, 1.88, one, uv('K' + (i * 3 + 2)));
    bez(x - 0.04, x + 2.0, 1.98, 2.26, ZF, ZF + 0.1); wall('art', [x + 0.05, ZF + 0.104], [x + 1.91, ZF + 0.104], 2.0, 2.24, one, uv('H' + k)); hit('eng:s:' + k, x + 0.98, 1.5, ZF + 0.3, 2.0, 0.9, 0.5); });
  // the door to the lobby: a portal round it, light down its jambs, its name over it
  [[-1.66, -1.44, -1.44], [-0.16, 0.06, -0.16]].forEach(([a, c, e]) => { box('metal', a, c, 0, 2.36, ZF, ZF + 0.18, P.dark); box('glow', e - 0.012, e + 0.012, 0.25, 2.2, ZF + 0.18, ZF + 0.184, GB(0.9)); });
  box('metal', -1.66, 0.06, 2.36, 2.68, ZF, ZF + 0.24, P.dark); wall('art', [-1.5, ZF + 0.244], [-0.1, ZF + 0.244], 2.43, 2.61, one, uv('T2')); box('glow', -1.4, -0.2, 2.352, 2.36, ZF + 0.06, ZF + 0.2, GW(0.9));
  box('metal', -6.0, -1.85, 0.9, 0.96, ZF, ZF + 0.34, P.dark); box('metal', -5.96, -1.89, 0, 0.9, ZF, ZF + 0.28, P.cab); box('glow', -5.96, -1.89, 0.88, 0.895, ZF + 0.34, ZF + 0.344, GA(0.9)); F.pool(-5.96, -1.89, ZF + 0.35, ZF + 1.6, GA(0.06)); F.shade(-6.0, -1.85, ZF, ZF + 0.34, 0.5, 0.3);
  for (let i = 0; i < 4; i++) { const x0 = -9.7 + i * 0.72, x1 = x0 + 0.68, zf = ZF + 0.5; // radiation suit lockers: a lit window with the suit's shape in it
    box('metal', x0, x1, 0, 2.1, ZF, zf, P.cab); box('metal', x0 + 0.04, x1 - 0.04, 0.12, 2.02, zf, zf + 0.012, P.dark); box('glow', x0 + 0.2, x1 - 0.2, 1.18, 1.72, zf + 0.012, zf + 0.016, GA(0.22));
    add('metal', new THREE.SphereGeometry(0.1, 10, 8), M((x0 + x1) / 2, Y7 + 1.58, zf + 0.02, 0, 0, 0, [1, 1.05, 0.2]), P.suit); box('metal', x0 + 0.24, x1 - 0.24, 1.2, 1.46, zf + 0.014, zf + 0.03, P.suit);
    box('glow', x0 + 0.08, x0 + 0.1, 0.4, 1.9, zf + 0.012, zf + 0.016, GA(0.8)); box('metal', x1 - 0.14, x1 - 0.1, 0.95, 1.15, zf + 0.012, zf + 0.04, P.steel); for (let s = 0; s < 4; s++) box('metal', x0 + 0.2, x1 - 0.2, 0.3 + s * 0.06, 0.33 + s * 0.06, zf + 0.012, zf + 0.018, P.steel); }
  box('metal', -9.74, -6.78, 2.1, 2.16, ZF, ZF + 0.54, P.dark); hit('eng:lockers', -8.26, 1.2, ZF + 0.6, 2.9, 2.0, 0.5); kitSeg(K, -9.7, ZF + 0.5, -6.8, ZF + 0.5, 0.15); F.shade(-9.74, -6.78, ZF, ZF + 0.52, 0.5, 0.35);

  engRibs(engFitTools(7), 7); engPipes(engFitTools(7), 66.1, 96.7);

  // ---- the chief engineer's office: glass on every side round the desk, a wall of screens to port, the door to starboard ----
  { const x0 = -7.7, x1 = -3.5, z0 = 70.9, z1 = 74.3, d0 = 71.3, d1 = 72.4, t = 0.04;
    floor('metal', x0, x1, z0, z1, 0.006, [0.012, 0.015, 0.024]); [[x0, x1, z0, z0 + 0.05], [x0, x1, z1 - 0.05, z1], [x0, x0 + 0.05, z0, z1], [x1 - 0.05, x1, z0, z1]].forEach(([a, c, d, e]) => floor('glow', a, c, d, e, 0.008, GA(0.45)));
    [[x0, z0], [x1, z0], [x0, z1], [x1, z1], [x1, d0], [x1, d1], [(x0 + x1) / 2, z0], [(x0 + x1) / 2, z1]].forEach(([x, z]) => box('metal', x - t, x + t, 0, RH, z - t, z + t, P.dark));
    const pane = (ax, az, bx, bz, solid) => { const mx = (ax + bx) / 2, mz = (az + bz) / 2, lx = Math.abs(bx - ax), lz = Math.abs(bz - az), e = (v) => (lz ? [mx - v, mx + v, mz - lz / 2, mz + lz / 2] : [mx - lx / 2, mx + lx / 2, mz - v, mz + v]);
      let q = e(t); box('metal', q[0], q[1], 0, 0.1, q[2], q[3], P.dark); box('metal', q[0], q[1], RH - 0.12, RH, q[2], q[3], P.dark);
      if (solid) { q = e(0.03); box('metal', q[0], q[1], 0.1, RH - 0.12, q[2], q[3], P.cab); } else { q = e(0.008); box('glass', q[0], q[1], 0.1, RH - 0.12, q[2], q[3], one); q = e(0.011); box('glow', q[0], q[1], 1.0, 1.012, q[2], q[3], GA(0.7)); }
      kitSeg(K, ax, az, bx, bz, 0.14); };
    pane(x0, z0, x1, z0); pane(x0, z1, x1, z1); pane(x0, z0, x0, z1, true); pane(x1, z0, x1, d0); pane(x1, d1, x1, z1);
    box('metal', x1 - t, x1 + t, 2.2, RH - 0.12, d0, d1, P.dark); wall('art', [x1 + t + 0.004, d1 - 0.05], [x1 + t + 0.004, d0 + 0.05], 2.25, 2.4, one, uv('T1')); // the door's head, the name on it (read from the room)
    // the port wall of screens (the chief looks left to them): two live panels, structure and power, a status column
    const xs = x0 + 0.064; bez(x0 + 0.03, x0 + 0.06, 0.98, 2.3, z0 + 0.25, z1 - 0.25);
    wall('live', [xs, z1 - 0.4], [xs, z1 - 1.5], 1.62, 2.17, one, ED_LIVE(0)); wall('live', [xs, z1 - 0.4], [xs, z1 - 1.5], 1.03, 1.58, one, ED_LIVE(3));
    wall('art', [xs, z1 - 1.56], [xs, z1 - 2.58], 1.6, 2.174, one, uv('SIF')); wall('art', [xs, z1 - 1.56], [xs, z1 - 2.58], 1.0, 1.574, one, uv('EPS')); wall('art', [xs, z1 - 2.64], [xs, z1 - 3.1], 1.42, 2.165, one, uv('K5'));
    // a low cabinet under them with what a chief keeps: a turbine wheel off the first refit, a hard hat, manuals
    box('metal', x0 + 0.06, x0 + 0.5, 0, 0.8, z0 + 0.4, z1 - 0.4, P.cab); box('metal', x0 + 0.06, x0 + 0.52, 0.8, 0.83, z0 + 0.38, z1 - 0.38, P.dark); box('glow', x0 + 0.5, x0 + 0.504, 0.76, 0.775, z0 + 0.45, z1 - 0.45, GA(0.8));
    add('metal', new THREE.TorusGeometry(0.14, 0.03, 8, 20), M(x0 + 0.28, Y7 + 1.0, z0 + 0.9, Math.PI / 2), P.steel); for (let i = 0; i < 8; i++) add('metal', new THREE.BoxGeometry(0.012, 0.13, 0.05), M(x0 + 0.28, Y7 + 1.0, z0 + 0.9, Math.PI / 2, 0, i * Math.PI / 4), P.steel); cyl('metal', x0 + 0.28, 0.83, 0.86, z0 + 0.9, 0.06, 0.08, P.dark, 10);
    add('metal', new THREE.SphereGeometry(0.12, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), M(x0 + 0.28, Y7 + 0.83, z0 + 1.5), [0.55, 0.32, 0.02]); cyl('metal', x0 + 0.28, 0.83, 0.845, z0 + 1.5, 0.15, 0.15, [0.55, 0.32, 0.02], 14);
    [[0.03, 0.06, 0.02], [0.08, 0.03, 0.02], [0.03, 0.04, 0.07], [0.2, 0.18, 0.14]].forEach((c, i) => box('metal', x0 + 0.14, x0 + 0.4, 0.83, 1.06 - (i % 2) * 0.03, z0 + 2.2 + i * 0.07, z0 + 2.26 + i * 0.07, c));
    [-6.4, -5.5].forEach((x) => { cyl('metal', x, 0, 0.02, z0 + 0.55, 0.2, 0.22, P.dark, 16); cyl('metal', x, 0.02, 0.42, z0 + 0.55, 0.025, 0.03, P.steel, 8); add('metal', RBOX(0.44, 0.07, 0.42, 0.02), M(x, Y7 + 0.46, z0 + 0.55), P.seat); add('metal', RBOX(0.44, 0.42, 0.05, 0.02), M(x, Y7 + 0.72, z0 + 0.34, 0, -0.1), P.seat); });
    hit('eng:chief', x1 + 0.2, 1.4, (d0 + d1) / 2, 0.5, 2.2, 1.2); }

  // ---- the core: a cage of eight struts with rings and field coils, feeds into its foot, the ring of gauges on its rail ----
  { const rc = 2.5, top = STD.deck * 2 + RH; for (let k = 0; k < 8; k++) { const a = (k + 0.5) * Math.PI / 4, sx = Math.sin(a), cz = Math.cos(a);
      add('metal', new THREE.BoxGeometry(0.16, top + 3, 0.1), M(sx * rc, Y7 + (top - 3) / 2, CZ + cz * rc, a), (x, y) => { const q = 0.8 + 0.4 * Math.abs(Math.sin((y - Y7) * 1.8)); return [P.cab[0] * q, P.cab[1] * q, P.cab[2] * q]; });
      [2.28, 4.1, 5.5, 7.6, 8.9, -1.2].forEach((y, j) => { if ((j + k) % 2 && y > 0) return; add('metal', new THREE.BoxGeometry(0.4, 0.5, 0.22), M(sx * (rc - 0.13), Y7 + y, CZ + cz * (rc - 0.13), a), P.dark); add('glow', new THREE.BoxGeometry(0.28, 0.36, 0.01), M(sx * (rc - 0.245), Y7 + y, CZ + cz * (rc - 0.245), a), GB(0.9)); add('glow', new THREE.BoxGeometry(0.4, 0.02, 0.01), M(sx * (rc - 0.015), Y7 + y + 0.27, CZ + cz * (rc - 0.015), a), GA(0.8)); });
      // a feed into the foot, down in the pit
      add('metal', new THREE.CylinderGeometry(0.09, 0.09, 1.5, 8), M(sx * 2.2, Y7 - 2.35, CZ + cz * 2.2, a, 0.75), k % 2 ? [0.3, 0.16, 0.05] : P.steel); add('glow', new THREE.CylinderGeometry(0.1, 0.1, 0.08, 8), M(sx * 2.2, Y7 - 2.35, CZ + cz * 2.2, a, 0.75), k % 2 ? GA(0.9) : GB(0.9)); }
    [-1.7, -0.2, 2.62, 4.45, 6.12, 7.95, 9.45].forEach((y) => add('metal', new THREE.TorusGeometry(rc, 0.05, 6, 48), M(0, Y7 + y, CZ, 0, Math.PI / 2), P.dark));
    // the ring: twenty-four gauges on the rail, tipped up and out to whoever stands at it
    const r0 = 3.0, r1 = 3.36, ya = 1.1, yb = 0.94, N = 24; for (let i = 0; i < N; i++) { const a = (i + 0.5) * 2 * Math.PI / N, ex = Math.sin(a), ez = Math.cos(a), rt = [ez, 0, -ex], hw = Math.tan(Math.PI / N) * r1 * 0.94, c = (r, y, s) => [ex * r + rt[0] * s * (r / r1), Y7 + y, CZ + ez * r + rt[2] * s * (r / r1)];
      const O = c(r1, yb, -hw), U = [rt[0] * 2 * hw, 0, rt[2] * 2 * hw], V = [-ex * (r1 - r0), ya - yb, -ez * (r1 - r0)]; grid('art', O, U, V, 1, 1, one, uv('R' + (i % 8)));
      const O2 = c(r1 + 0.03, yb - 0.035, -hw - 0.03), U2 = [rt[0] * (2 * hw + 0.06), 0, rt[2] * (2 * hw + 0.06)], V2 = [-ex * (r1 - r0 + 0.06), ya - yb + 0.026, -ez * (r1 - r0 + 0.06)]; grid('metal', [O2[0], O2[1] - 0.012, O2[2]], U2, V2, 1, 1, P.dark);
      grid('glow', c(r1 + 0.032, yb - 0.05, -hw), U, [0, 0.022, 0], 1, 1, GA(0.9)); if (i % 3 === 0) add('metal', new THREE.BoxGeometry(0.04, 0.5, 0.04), M(ex * 3.2, Y7 + 0.74, CZ + ez * 3.2, a, 0.5), P.steel); }
    add('glow', new THREE.RingGeometry(3.52, 3.56, 96), M(0, Y7 + 0.009, CZ, 0, -Math.PI / 2), GB(0.9)); hit('eng:ring', 0, 1.0, CZ + 3.2, 2.4, 0.5, 0.6); hit('eng:ring', 0, 1.0, CZ - 3.2, 2.4, 0.5, 0.6); }

  // ---- banners on the gallery's edge facing the atrium; live panels on the injector ----
  [[[2.2, 89.5 - 0.03], [-2.2, 89.5 - 0.03], 'F0'], [[-2.2, 74.5 + 0.03], [2.2, 74.5 + 0.03], 'F1'], [[5 - 0.03, 79.8], [5 - 0.03, 84.2], 'F1'], [[-5 + 0.03, 84.2], [-5 + 0.03, 79.8], 'F0']].forEach(([a, c, k]) => wall('art', a, c, 2.83, 3.38, one, uv(k)));
  [[-0.8, 0], [0.8, 1]].forEach(([x, i]) => { bez(x - 0.62, x + 0.62, 1.16, 1.84, 97.63, 97.7); wall('live', [x + 0.57, 97.626], [x - 0.57, 97.626], 1.21, 1.79, one, ED_LIVE(i)); }); F.pool(-1.6, 1.6, 97.6, 95.6, GB(0.08));

  // ---- the crystal store (starboard): spare reaction crystals on a carousel under glass ----
  { const x = 7.2, z = 83; cyl('metal', x, 0, 0.5, z, 0.5, 0.56, P.cab, 6); cyl('glow', x, 0.44, 0.47, z, 0.515, 0.515, GA(0.9), 6); cyl('metal', x, 0.5, 0.56, z, 0.46, 0.5, P.dark, 24); add('glass', new THREE.CylinderGeometry(0.42, 0.42, 1.1, 24, 1, true), M(x, Y7 + 1.11, z), one);
    cyl('metal', x, 1.66, 1.82, z, 0.5, 0.46, P.dark, 24); cyl('metal', x, 1.82, RH, z, 0.07, 0.07, P.cab, 10); cyl('metal', x, 0.56, 1.66, z, 0.03, 0.03, P.steel, 8); cyl('glow', x, 1.64, 1.66, z, 0.4, 0.4, GA(0.5), 24);
    for (let i = 0; i < 5; i++) { const a = i * Math.PI * 2 / 5, cx = x + Math.cos(a) * 0.24, cz = z + Math.sin(a) * 0.24; add('glow', new THREE.OctahedronGeometry(0.07, 0), M(cx, Y7 + 1.1, cz, a, 0, 0, [1, 2.3, 1]), (xx, yy) => { const k = 0.5 + 1.2 * Math.abs(yy - Y7 - 1.1) / 0.16; return [1.0 * k, 0.5 * k, 0.42 * k]; });
      [0.94, 1.26].forEach((y) => add('metal', new THREE.TorusGeometry(0.075, 0.012, 6, 12), M(cx, Y7 + y, cz, 0, Math.PI / 2), P.steel)); }
    bez(x - 0.2, x + 0.2, 0.1, 0.4, z - 0.53, z - 0.49); wall('art', [x + 0.17, z - 0.534], [x - 0.17, z - 0.534], 0.14, 0.36, one, uv('S7')); kitObs(K, x, z, 0.75); hit('eng:crystals', x, 1.1, z, 1.1, 1.4, 1.1);
    F.shade(x - 0.5, x + 0.5, z - 0.5, z + 0.5, 0.5, 0.4); add('add', new THREE.RingGeometry(0.5, 1.5, 24, 1), M(x, Y7 + 0.011, z, 0, -Math.PI / 2), (xx, yy, zz) => { const k = Math.max(0, 1 - (Math.hypot(xx - x, zz - z) - 0.5)); return [0.12 * k, 0.05 * k, 0.04 * k]; }); }

  // ---- the coolant tanks (port): two tanks on a skid, a sight glass each, pipes up to the trays ----
  [86.3, 88.7].forEach((z, i) => { const x = -7.3; box('metal', x - 0.6, x + 0.6, 0, 0.12, z - 0.6, z + 0.6, P.dark); cyl('metal', x, 0.12, 1.9, z, 0.5, 0.5, P.cab, 24); add('metal', new THREE.SphereGeometry(0.5, 24, 8, 0, Math.PI * 2, 0, Math.PI / 2), M(x, Y7 + 1.9, z, 0, 0, 0, [1, 0.5, 1]), P.cab);
    [0.5, 1.5].forEach((y) => cyl('metal', x, y, y + 0.07, z, 0.515, 0.515, P.dark, 24)); box('metal', x + 0.48, x + 0.53, 0.45, 1.75, z - 0.05, z + 0.05, P.dark); box('glow', x + 0.53, x + 0.534, 0.5, 0.5 + 1.2 * (0.91 - i * 0.03), z - 0.03, z + 0.03, GB(0.9)); box('glow', x + 0.53, x + 0.534, 0.5 + 1.2 * (0.91 - i * 0.03), 1.7, z - 0.03, z + 0.03, GB(0.12));
    cyl('metal', x, 2.14, RH, z, 0.06, 0.06, P.steel, 8); add('metal', new THREE.TorusGeometry(0.11, 0.016, 6, 16), M(x + 0.2, Y7 + 2.28, z, 0, Math.PI / 2), P.red); cyl('metal', x + 0.2, 2.1, 2.28, z, 0.012, 0.012, P.steel, 6); kitObs(K, x, z, 0.72); F.shade(x - 0.6, x + 0.6, z - 0.6, z + 0.6, 0.5, 0.4); });
  add('metal', new THREE.CylinderGeometry(0.05, 0.05, 2.4, 8), M(-7.3, Y7 + 0.35, 87.5, 0, Math.PI / 2), P.steel); box('metal', -7.33, -7.27, 0, 1.0, 87.47, 87.53, P.steel); bez(-7.52, -7.08, 1.0, 1.4, 87.46, 87.54);
  add('art', new THREE.PlaneGeometry(0.4, 0.3), M(-7.3 + 0.221, Y7 + 1.2, 87.5, Math.PI / 2), one, uv('S2')); hit('eng:coolant', -7.0, 1.2, 87.5, 1.4, 2.0, 3.4); F.pool(-6.7, -5.4, 85.9, 89.1, [0, 0, 0]);

  // ---- light channels let into the deck: the operators' side of the consoles, the way from the door to the core; plates round the rail ----
  const chan = (x0, x1, z0, z1) => { floor('metal', x0 - 0.02, x1 + 0.02, z0, z1, 0.0065, P.dark); floor('glow', x0, x1, z0, z1, 0.0085, GA(0.55)); };
  chan(8.72, 8.76, 66.4, 93.2); chan(-8.76, -8.72, 66.4, 75.2); chan(-8.76, -8.72, 84.2, 93.2); chan(1.9, 1.94, 70.8, 78.4); chan(-1.94, -1.9, 74.6, 78.4);
  for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + Math.PI / 4, r = 3.86; add('art', new THREE.PlaneGeometry(1.5, 0.22), M(Math.sin(a) * r, Y7 + 0.008, CZ + Math.cos(a) * r, a + Math.PI, -Math.PI / 2), one, uv('T0')); }
  // the reaction drum's ring of status lamps, top and bottom
  { const du = uv('DOTS', 1); for (let k = 0; k < 32; k++) { const a = (k + 0.5) * Math.PI / 16, s = (k * 5) % 16, u0 = du[0] + (du[2] - du[0]) * s / 16, u1 = du[0] + (du[2] - du[0]) * (s + 1) / 16;
      [0.66, 2.04].forEach((y) => add('art', new THREE.PlaneGeometry(0.2, 0.06), M(Math.sin(a) * 1.965, Y7 + y, CZ + Math.cos(a) * 1.965, a), one, [u0, du[1], u1, du[3]])); } }
  // soft shafts of light in the air under the gallery's edge lights, and the core's blue on the deck round the rail
  add('add', new THREE.RingGeometry(3.4, 8.5, 64, 2), M(0, Y7 + 0.012, CZ, 0, -Math.PI / 2), (x, y, z) => { const k = Math.max(0, 1 - (Math.hypot(x, z - CZ) - 3.4) / 5.1); return GB(0.1 * k * k); });
  engHolo();
}
// the ship in light over the situation table: her real hull in rings and ribs (shipHull), the nacelles, their spars and the
// weapons pod, as lines, with a faint skin that brightens toward its edges
function engHolo() {
  if (!EF.table) return; const G = SHIPGEO, s = 2.75 / 202, P3 = (m, d, a) => [(m - 100) * s, -(d - 14) * s, a * s], lines = [], pos = [], idx = [], NA = 16, rings = [];
  const seg = (A, B) => lines.push(A[0], A[1], A[2], B[0], B[1], B[2]);
  for (let m = 2; m <= 200; m += 6) { const H = shipHull(m), ring = []; for (let j = 0; j < NA; j++) { const a = j / NA * Math.PI * 2, r = H.r(a); ring.push(P3(m, H.dc + r * Math.sin(a), r * Math.cos(a))); } rings.push(ring); }
  rings.forEach((ring, i) => { const base = pos.length / 3; ring.forEach((p, j) => { pos.push(p[0], p[1], p[2]); seg(p, ring[(j + 1) % NA]); if (i + 1 < rings.length) { if (j % 4 === 0) seg(p, rings[i + 1][j]); const j2 = (j + 1) % NA; idx.push(base + j, base + NA + j, base + j2, base + j2, base + NA + j, base + NA + j2); } }); });
  [-1, 1].forEach((sd) => { const N = G.nacelle, rr = N.prof.map(([p, r]) => { const out = []; for (let j = 0; j < 10; j++) { const a = j / 10 * Math.PI * 2; out.push(P3(N.m0 + p, N.d + r * Math.sin(a), sd * N.z + r * N.w * Math.cos(a))); } return out; });
    rr.forEach((ring, i) => ring.forEach((p, j) => { if (i > 0 && i < rr.length - 1) seg(p, ring[(j + 1) % 10]); if (i + 1 < rr.length && j % 2 === 0) seg(p, rr[i + 1][j]); }));
    const sp = G.spar.map(([m, d], i) => P3(m, d, sd * G.sparPlan[i][1])); sp.forEach((p, i) => seg(p, sp[(i + 1) % 4])); });
  { const W = G.wpod, rr = []; for (let i = 0; i <= 8; i++) { const q = i / 8, [w, h] = shipPodAt(q), m = W.m[0] + (W.m[1] - W.m[0]) * q, ring = []; for (let j = 0; j < 10; j++) { const a = j / 10 * Math.PI * 2; ring.push(P3(m, W.d + h * Math.sin(a), w * Math.cos(a))); } rr.push(ring); }
    rr.forEach((ring, i) => ring.forEach((p, j) => { seg(p, ring[(j + 1) % 10]); if (i + 1 < rr.length && j % 2 === 0) seg(p, rr[i + 1][j]); })); }
  // the core where it stands in her, Decks 5 to 8: a bright column (so you can find the room you are in)
  for (let j = 0; j < 6; j++) { const a = j / 6 * Math.PI * 2, c = Math.cos(a) * 1.3, d = Math.sin(a) * 1.3; seg(P3(146 + c, 14.5, d), P3(146 + c, 27.5, d)); [14.5, 21, 27.5].forEach((dd) => seg(P3(146 + c, dd, d), P3(146 + Math.cos(a + Math.PI / 3) * 1.3, dd, Math.sin(a + Math.PI / 3) * 1.3))); }
  const grp = new THREE.Group(); grp.position.set(EF.table[0], EF.table[1] + 1.7, EF.table[2]); grp.name = 'eng hologram'; EF.root.add(grp);
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lines, 3));
  const lm = new THREE.LineBasicMaterial({ color: 0x6fb4ff, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }); grp.add(new THREE.LineSegments(lg, lm));
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); sg.setIndex(idx); sg.computeVertexNormals();
  const sm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide, uniforms: { k: { value: 1 }, c: { value: new THREE.Color(0x4f9dff) } },
    vertexShader: 'varying vec3 vN; varying vec3 vV; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: 'uniform float k; uniform vec3 c; varying vec3 vN; varying vec3 vV; void main() { float f = 1.0 - abs(dot(normalize(vN), normalize(vV))); gl_FragColor = vec4(c * (0.07 + 0.75 * pow(f, 2.2)) * k, 1.0); }' });
  grp.add(new THREE.Mesh(sg, sm)); EF.holo = { grp, lm, sm };
  // the light it stands in: a faint cone up from the table's lens
  const b = EF.b, y0 = EF.table[1] + 0.93, cone = new THREE.CylinderGeometry(1.25, 0.3, 1.1, 24, 1, true); b.add('add', cone, b.M(EF.table[0], y0 + 0.55, EF.table[2]), (x, y) => { const k = 1 - (y - y0) / 1.1; return EF_GB(0.05 * k * k); });
}
// the meshes: one per material (after every station and the fit-out have been collected)
function engFitFinish() {
  if (!EF.b) return; engStations(); engFit7(); engFit6(); engFit5(); const b = EF.b, mk = (o) => new THREE.MeshStandardMaterial(Object.assign({ vertexColors: true }, o));
  const metal = triSurface(mk({ roughness: 0.5, metalness: 0.6, envMapIntensity: 0.65 }), { set: 'paint', metres: 0.7, ns: 0.7, rv: 0.8, low: 0.6 });
  EF.mats = { metal, glow: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), art: ED.mat, artB: ED.matB, artC: ED.matC, live: ED.liveMat,
    glass: new THREE.MeshStandardMaterial({ color: 0x9fb4c4, transparent: true, opacity: 0.16, roughness: 0.05, metalness: 0.6, envMapIntensity: 1.2, depthWrite: false, side: THREE.DoubleSide }),
    add: new THREE.MeshBasicMaterial({ vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }),
    // painted shade: what is under it is multiplied by its colour (white leaves it alone)
    ao: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, depthWrite: false, fog: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }) };
  ['metal', 'ao', 'add', 'glow', 'art', 'artB', 'artC', 'live', 'glass'].forEach((k, i) => { const g = b.geo(k); if (!g) return; const m = mesh(g, EF.mats[k], 0, 0, 0, EF.root); m.name = 'eng fit ' + k; m.renderOrder = k === 'ao' ? 1 : k === 'add' ? 2 : 0; });
  EF.tris = Object.keys(b.B).reduce((a, k) => a + b.B[k].p.length / 9, 0);
}

// ---------- each frame in engineering (from engFrame) ----------
const _efC = new THREE.Color();
function engFitFrame(t) {
  if (!EF.mats) return; const dt = Math.max(0, Math.min(0.2, t - ED.lt)); ED.lt = t;
  // the plasma: faster and brighter at warp, slow at rest; the pool of light on the deck breathes with it
  const w = state.speed === 'warp', im = state.speed === 'impulse', red = state.alert === 'red', rate = w ? 2.2 : im ? 1.0 : 0.55; if (!reduceMotion) ED.ph += dt * rate;
  ENGM.plasma.uniforms.t.value = ED.ph; ENGM.plasmaW.uniforms.t.value = ED.ph + 1.7; const kk = w ? 1.25 : im ? 1.0 : 0.8; ENGM.plasma.uniforms.k.value += (kk - ENGM.plasma.uniforms.k.value) * 0.03; ENGM.plasmaW.uniforms.k.value = ENGM.plasma.uniforms.k.value * 1.25;
  if (ENG.pools) { const br = (0.8 + 0.2 * Math.sin(ED.ph * 2.4)) * (w ? 1.3 : im ? 1 : 0.75); ENG.pools.forEach((m) => { m.uniforms.k.value = br; }); }
  // the glow and the pools of light take the alert's colour at red alert, and pulse
  const pk = red ? 0.55 + 0.45 * Math.abs(Math.sin(t * 2.6)) : 1; if (red) { EF.mats.glow.color.setRGB(1.5 * pk, 0.35 * pk, 0.3 * pk); EF.mats.add.color.setRGB(1.6 * pk, 0.4 * pk, 0.35 * pk); } else { EF.mats.glow.color.setScalar(1); EF.mats.add.color.setScalar(1); }
  if (EF.holo) { if (!reduceMotion) EF.holo.grp.rotation.y = t * 0.16; const hp = 0.85 + 0.15 * Math.sin(t * 1.7); EF.holo.lm.opacity = 0.4 * hp; EF.holo.sm.uniforms.k.value = hp; _efC.setHex(red ? 0xff5a4a : 0x6fb4ff); EF.holo.lm.color.copy(_efC); EF.holo.sm.uniforms.c.value.copy(_efC); }
  engDispFrame(t);
}
