// USS Santa Fe · lift.js
// Lift 1: a real car behind the aft bridge door. Step in, pick a deck on the back-wall panel, the doors close,
// the car rides for a few seconds, and the doors open on the new deck. Lift 2 (aft, Decks 3 to 10, roadmap E2) runs
// the same way: one car serves both shafts (SHAFTS), moved to whichever lift you walk up to while its doors are shut;
// only one deck is ever shown, so you never see both. A car called to a deck it isn't on (you took the engineering
// stairs) fetches itself first. Only one deck is in the scene at a time:
// while you are away from Deck 1, the whole bridge deck is hidden. Decks 2 to 6 are not fitted out yet, so they
// open onto a sealed lift lobby (a placeholder the later build stages replace, Deck 2 first).
//
// Lighting: the car and the lobbies are not part of the light bake (bake.js skips materials flagged noBake).
// Their light is painted into small light-map images instead: a light map is an image that says how much light
// falls on each part of a surface, so no live lights are needed and phones stay fast.
// Files share one global scope and load in order (see index.html).
'use strict';

// Decks Lift 1 serves (from docs/master-systems-display.html)
const LIFT_DECKS = [
  { n: 1, name: 'Main Bridge', short: 'BRIDGE', built: true },
  { n: 2, name: 'Officers’ deck', short: 'OFFICERS', built: true, rooms: ['Lift 1 lobby', 'Captain’s quarters', 'Officers’ corridor', 'First officer’s quarters', 'Senior officers’ cabins', 'Officers’ wardroom', 'Officers’ passage', 'Observation lounge'], sealed: [] },
  { n: 3, name: 'Medical and officers', short: 'MEDICAL', built: true, rooms: ['Sickbay', 'Medical lab', 'Officers’ quarters', 'Forward shield generator'] },
  { n: 4, name: 'Crew deck', short: 'CREW', built: true, rooms: ['Crew lounge and gym', 'Transporter room 1', 'Crew quarters', 'Mess hall (bow)', 'Library and theatre'] },
  { n: 5, name: 'Weapons and transport', short: 'WEAPONS', built: true, rooms: ['Forward torpedo room', 'Marines’ quarter', 'Science labs', 'Cargo bay 1', 'Main engineering, upper gallery'] },
  { n: 6, name: 'Cargo and engineering', short: 'CARGO', built: true, rooms: ['Fighter hangar', 'Torpedo loading', 'Life support and hydroponics', 'Transporter room', 'Main engineering, gallery'] },
  { n: 7, name: 'Engineering and CIC', short: 'ENGINEERING', built: true, rooms: ['Main engineering and warp core', 'Combat information center', 'Shuttlebay gallery', 'Main deflector'] },
  { n: 8, name: 'Propulsion', short: 'PROPULSION', built: true, rooms: ['Shuttlebay', 'Matter and antimatter injection', 'Ventral phaser array'] },
  { n: 9, name: 'Lower engineering', short: 'LOWER ENG', built: true, rooms: ['Brig', 'Deuterium tanks', 'Warp core base', 'Shuttle maintenance'] },
  { n: 10, name: 'Keel', short: 'KEEL', rooms: ['Docking collar', 'Tractor beam', 'Antimatter pods'] },
];
const liftDeck = (n) => LIFT_DECKS[n - 1];

// ---------- geometry (world metres, forward is -z) ----------
const [LIFT_DX, LIFT_DZ] = onEdge(LIFT_GAP.edge, LIFT_GAP.t, 0); // the door, on the aft bridge wall line (z = 6.2)
const CAR = { x0: LIFT_DX - 0.8, x1: LIFT_DX + 0.8, z0: LIFT_DZ + 0.22, z1: LIFT_DZ + 2.22, h: 2.7 };
const LOBBY = { x0: LIFT_DX - 3.0, x1: LIFT_DX + 3.0, z0: LIFT_DZ - 4.2, z1: LIFT_DZ, h: 2.9 };
const LIFT = {
  shaft: 1, carAt: 1, deck: 1, from: 1, to: 1, phase: 'idle', t: 0, dur: 0, door: 0, shake: 0, inside: false,
  root: group(0, 0, 0, 0), stub: group(0, 0, 0, 0), deck1: null, k: -1,
  carSegs: [], stubSegs: [], doorSeg: [LIFT_DX - 0.6, LIFT_DZ, LIFT_DX + 0.6, LIFT_DZ, 0.2], mats: [], panels: [], stubDoor: null, lum: 0.8,
};
LIFT.stub.visible = false;
// the two shafts. The car is built at Lift 1 (above); at Lift 2 the same car is turned and moved (liftPlace), so a point
// in the car's frame is Lift 1's world position. at: the landing doors (world x, z); rot: the car's turn there.
const SHAFTS = {
  1: { n: 1, name: 'Lift 1', decks: [1, 2, 3, 4, 5, 6], at: [LIFT_DX, LIFT_DZ], rot: 0, open: [1, 2, 3, 4, 5, 6], where: 'forward' },
  2: { n: 2, name: 'Lift 2', decks: [3, 4, 5, 6, 7, 8, 9, 10], at: ENG_LIFT2, rot: Math.PI / 2, open: [3, 4, 5, 6, 7, 8, 9], where: 'aft' }, // (Deck 4 since Nov 29: the stop aft of the crew deck's spine)
  // Lifts 3 and 4 (stage B, Nov 29): Decks 3-6 at the ends of Deck 3's side spokes (plan boxes m 56.25-59.75, x +-24..26.3).
  // On Decks 3 and 6 the doors face the ship's centre, on Decks 4 and 5 the hull: faces[n] gives that deck's door and turn.
  // The car turns round with you during the ride (liftSetDeck), so its doors always open in front of you.
  3: { n: 3, name: 'Lift 3', decks: [3, 4, 5, 6], at: [24.0, -6], rot: Math.PI / 2, open: [3, 4, 5, 6], where: 'starboard', faces: { 4: [[26.3, -6], -Math.PI / 2], 5: [[26.3, -6], -Math.PI / 2] } },
  4: { n: 4, name: 'Lift 4', decks: [3, 4, 5, 6], at: [-24.0, -6], rot: -Math.PI / 2, open: [3, 4, 5, 6], where: 'port', faces: { 4: [[-26.3, -6], Math.PI / 2], 5: [[-26.3, -6], Math.PI / 2] } },
};
// a lift's landing door on deck n (world x, z) and the car's turn there
function shaftFace(s, n) { const S = SHAFTS[s], f = S.faces && S.faces[n]; return f || [S.at, S.rot]; }
const shaftOpen = (s, n) => SHAFTS[s].open.includes(n) && deckOf(n).built; // does this lift open onto deck n (else the sealed lobby)
const SH = () => SHAFTS[LIFT.shaft];
function liftXf(s, x, z, dk = LIFT.deck) { const [at, rot] = shaftFace(s, dk), c = Math.cos(rot), n = Math.sin(rot), a = x - LIFT_DX, b = z - LIFT_DZ; return [at[0] + a * c + b * n, at[1] - a * n + b * c]; }
function liftXfInv(s, x, z, dk = LIFT.deck) { const [at, rot] = shaftFace(s, dk), c = Math.cos(rot), n = Math.sin(rot), a = x - at[0], b = z - at[1]; return [LIFT_DX + a * c - b * n, LIFT_DZ + a * n + b * c]; }
const inCar = (x, z) => { const [u, v] = liftXfInv(LIFT.shaft, x, z); return u > CAR.x0 && u < CAR.x1 && v > CAR.z0 - 0.05 && v < CAR.z1; };

// ---------- materials (outside the bake) ----------
function noBake(m, lmBase) { m.userData.noBake = true; if (m.lightMap) { m.userData.lmBase = lmBase || 1; LIFT.mats.push(m); } return m; }
// light map: brightest under the ceiling light, falling off toward the floor
function lmWall(top, mid, low) {
  const c = cnv(4, 128), g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 128);
  gr.addColorStop(0, `rgb(${top},${top},${top})`); gr.addColorStop(0.12, `rgb(${top},${top},${top})`); gr.addColorStop(0.5, `rgb(${mid},${mid},${mid})`); gr.addColorStop(1, `rgb(${low},${low},${low})`);
  g.fillStyle = gr; g.fillRect(0, 0, 4, 128); const t = tex(c, false); t.wrapS = THREE.RepeatWrapping; return t;
}
function lmFloor(w, d, spots, base) {
  const S = 64, c = cnv(Math.round(S * w / Math.max(w, d)) + 2, Math.round(S * d / Math.max(w, d)) + 2), g = c.getContext('2d');
  g.fillStyle = `rgb(${base},${base},${base})`; g.fillRect(0, 0, c.width, c.height);
  spots.forEach(([u, v, r, a]) => { const gr = g.createRadialGradient(u * c.width, (1 - v) * c.height, 0, u * c.width, (1 - v) * c.height, r * c.width); gr.addColorStop(0, `rgba(255,255,255,${a})`); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, c.width, c.height); });
  // darker along the walls, where less of the ceiling is visible
  const e = g.createLinearGradient(0, 0, c.width, 0); e.addColorStop(0, 'rgba(0,0,0,0.35)'); e.addColorStop(0.15, 'rgba(0,0,0,0)'); e.addColorStop(0.85, 'rgba(0,0,0,0)'); e.addColorStop(1, 'rgba(0,0,0,0.35)'); g.fillStyle = e; g.fillRect(0, 0, c.width, c.height);
  const f = g.createLinearGradient(0, 0, 0, c.height); f.addColorStop(0, 'rgba(0,0,0,0.35)'); f.addColorStop(0.15, 'rgba(0,0,0,0)'); f.addColorStop(0.85, 'rgba(0,0,0,0)'); f.addColorStop(1, 'rgba(0,0,0,0.35)'); g.fillStyle = f; g.fillRect(0, 0, c.width, c.height);
  return tex(c, false);
}
// padded wall bays: dark kick panel, steel rail at hand height, warm upholstered upper panel, dark frieze under the ceiling
function liftWallCanvas(H, upper) {
  const Wd = 192, Hp = Math.round(H * 160), Y = (m) => Hp - m * 160, c = cnv(Wd, Hp), g = c.getContext('2d');
  g.fillStyle = '#26241f'; g.fillRect(0, 0, Wd, Hp);
  g.fillStyle = '#2f2c28'; g.fillRect(0, Y(0.9), Wd, Y(0.12) - Y(0.9));
  noise(g, Wd, Hp, 2500, 0.03, 53);
  const gr = g.createLinearGradient(0, Y(H - 0.3), 0, Y(1.0)); gr.addColorStop(0, upper[0]); gr.addColorStop(1, upper[1]);
  g.fillStyle = gr; g.fillRect(0, Y(H - 0.3), Wd, Y(1.0) - Y(H - 0.3));
  const r = mulberry(61); for (let i = 0; i < 3000; i++) { g.fillStyle = r() < 0.5 ? 'rgba(255,240,220,0.04)' : 'rgba(0,0,0,0.05)'; g.fillRect(r() * Wd, Y(H - 0.3) + r() * (Y(1.0) - Y(H - 0.3)), 1.2, 1.2); }
  [0, 96].forEach((x) => { g.fillStyle = 'rgba(20,16,12,0.6)'; g.fillRect(x, Y(H - 0.3), 3, Y(0.9) - Y(H - 0.3)); g.fillStyle = 'rgba(255,240,220,0.12)'; g.fillRect(x + 3, Y(H - 0.3), 1, Y(0.9) - Y(H - 0.3)); });
  g.fillStyle = '#8f887f'; g.fillRect(0, Y(1.0), Wd, Y(0.9) - Y(1.0)); g.fillStyle = 'rgba(255,255,255,0.3)'; g.fillRect(0, Y(1.0), Wd, 2);
  g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth = 2; g.strokeRect(12, Y(0.82), 72, Y(0.2) - Y(0.82)); g.strokeRect(108, Y(0.82), 72, Y(0.2) - Y(0.82));
  g.fillStyle = '#181614'; g.fillRect(0, Y(0.12), Wd, Hp - Y(0.12));
  return c;
}
function liftWallMat(H, upper, lm) {
  const c = liftWallCanvas(H, upper), map = tex(c), nm = normalTex(c, 2.5); map.wrapS = nm.wrapS = THREE.RepeatWrapping;
  return noBake(new THREE.MeshStandardMaterial({ map, normalMap: nm, roughness: 0.85, metalness: 0.05, envMapIntensity: 0.25, lightMap: lm, lightMapIntensity: 1 }), 1);
}
function plainMat(color, metal, rough, env, lm, lmK) { return noBake(new THREE.MeshStandardMaterial({ color, metalness: metal, roughness: rough, envMapIntensity: env, lightMap: lm || null, lightMapIntensity: lmK || 1 }), lmK || 1); }
const LM_CAR = lmWall(255, 215, 150), LM_LOBBY = lmWall(250, 210, 150);
function liftCarFloorCanvas() {
  const S = 256, c = cnv(S, S), g = c.getContext('2d'), r = mulberry(137);
  g.fillStyle = '#3f3c38'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 3600; i++) { g.fillStyle = r() < 0.5 ? 'rgba(255,245,230,0.045)' : 'rgba(0,0,0,0.08)'; g.fillRect(r() * S, r() * S, 1.4, 1.4); }
  // brushed recessed deck panel with non-slip ribs and subtle brass perimeter inlay
  g.strokeStyle = 'rgba(18,16,14,0.75)'; g.lineWidth = 6; g.strokeRect(8, 8, S - 16, S - 16);
  g.strokeStyle = 'rgba(202,166,112,0.52)'; g.lineWidth = 2; g.strokeRect(18, 18, S - 36, S - 36);
  g.strokeStyle = 'rgba(255,240,215,0.16)'; g.lineWidth = 1; g.strokeRect(22, 22, S - 44, S - 44);
  for (let y = 34; y <= S - 34; y += 12) {
    g.fillStyle = 'rgba(18,16,14,0.55)'; g.fillRect(32, y, S - 64, 4);
    g.fillStyle = 'rgba(235,225,210,0.15)'; g.fillRect(32, y + 4, S - 64, 2);
  }
  g.fillStyle = 'rgba(16,14,12,0.45)'; g.fillRect(S / 2 - 2, 24, 4, S - 48);
  return c;
}
function liftCarFloorMat(lm) {
  const c = liftCarFloorCanvas(), map = tex(c), nm = normalTex(c, 2.4);
  return noBake(new THREE.MeshStandardMaterial({ map, normalMap: nm, normalScale: new THREE.Vector2(0.45, 0.45), metalness: 0.48, roughness: 0.46, envMapIntensity: 0.62, lightMap: lm, lightMapIntensity: 1 }), 1);
}
const LIFT_MAT = {
  carWall: liftWallMat(CAR.h, ['#cbbfac', '#bcae9a'], LM_CAR),
  lobbyWall: liftWallMat(LOBBY.h, ['#c2b6a4', '#b2a592'], LM_LOBBY),
  steel: plainMat(0xa29c94, 0.9, 0.28, 1.1, LM_CAR, 0.6),
  gun: plainMat(0x34322f, 0.6, 0.45, 0.6, LM_CAR, 0.8),
  ceil: plainMat(0x9a948b, 0.2, 0.8, 0.2, LM_LOBBY, 0.6),
  carFloor: liftCarFloorMat(lmFloor(1.6, 2.0, [[0.5, 0.5, 0.62, 0.92]], 124)),
  lobbyFloor: plainMat(0x6a6f78, 0.45, 0.6, 0.45, lmFloor(6.0, 4.2, [[0.5, 0.5, 0.42, 0.85], [0.5, 0.88, 0.22, 0.5]], 95), 1),
  panel: plainMat(0x9a9184, 0.15, 0.6, 0.45, LM_LOBBY, 0.9),
  hazard: noBake(new THREE.MeshStandardMaterial({ map: MAT.hazard.map, roughness: 0.6, lightMap: LM_LOBBY, lightMapIntensity: 0.8 }), 0.8),
};
// luminous ceiling: warm white diffuser behind a dark grid
function lumCanvas(w, d, cols, rows) {
  const c = cnv(Math.round(w * 160), Math.round(d * 160)), g = c.getContext('2d');
  const gr = g.createRadialGradient(c.width / 2, c.height / 2, 0, c.width / 2, c.height / 2, Math.max(c.width, c.height) * 0.7); gr.addColorStop(0, '#fff6e8'); gr.addColorStop(1, '#e8d8c0');
  g.fillStyle = gr; g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = '#26231f'; for (let i = 0; i <= cols; i++) g.fillRect(i * (c.width - 6) / cols, 0, 6, c.height); for (let j = 0; j <= rows; j++) g.fillRect(0, j * (c.height - 6) / rows, c.width, 6);
  return tex(c);
}
const LUM = [];
// the car's corner light slots follow the alert colour and scroll subtle vertical transit bands while the car rides
const CAR_SLOT_TEX = (() => {
  const c = cnv(16, 128), g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 128);
  gr.addColorStop(0, '#b0b0b0'); gr.addColorStop(0.2, '#ffffff'); gr.addColorStop(0.45, '#969696');
  gr.addColorStop(0.7, '#f2f2f2'); gr.addColorStop(0.9, '#a0a0a0'); gr.addColorStop(1, '#b0b0b0');
  g.fillStyle = gr; g.fillRect(0, 0, 16, 128);
  g.fillStyle = '#ffffff'; g.fillRect(0, 22, 16, 6); g.fillRect(0, 86, 16, 6);
  const t = tex(c); t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 2.5); return t;
})();
const CAR_SLOT = new THREE.MeshBasicMaterial({ color: 0x000000, map: CAR_SLOT_TEX, toneMapped: false });
function lumPanel(parent, x, y, z, w, d, cols, rows) {
  const m = new THREE.MeshBasicMaterial({ map: lumCanvas(w, d, cols, rows), toneMapped: false }); LUM.push(m);
  const p = mesh(new THREE.PlaneGeometry(w, d), m, x, y, z, parent); p.rotation.x = Math.PI / 2;
  const f = mesh(BOX(w + 0.1, 0.04, d + 0.1), LIFT_MAT.gun, x, y + 0.012, z, parent);
  return p;
}
function liftSlab(parent, mat, x0, x1, z0, z1, y, down) {
  const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0), m = mesh(g, mat, (x0 + x1) / 2, y, (z0 + z1) / 2, parent);
  m.rotation.x = down ? Math.PI / 2 : -Math.PI / 2; OCCLUDERS.push(m); return m;
}
function segs(list, pts, r) { for (let i = 0; i + 1 < pts.length; i++) list.push([pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], r]); }

// ---------- the car ----------
{
  const R = LIFT.root, { x0, x1, z0, z1, h } = CAR, W2 = x1 - x0, D2 = z1 - z0, M = LIFT_MAT.carWall;
  liftSlab(R, LIFT_MAT.carFloor, x0, x1, LIFT_DZ - 0.02, z1, 0.002, false);
  liftSlab(R, LIFT_MAT.gun, LIFT_DX - 0.62, LIFT_DX + 0.62, LIFT_DZ, z0, 2.3, true);
  liftSlab(R, LIFT_MAT.ceil, x0, x1, z0, z1, h, true);
  // front wall (door side, faces into the car) with the 1.2 x 2.3 m opening; back wall; sides
  const ds = LIFT_DX - 0.6 - x0;
  wallPiece(M, [x0, z0], [1, 0], [0, 1], 0, ds, 0, h, h, 1.2, R);
  wallPiece(M, [x0, z0], [1, 0], [0, 1], ds + 1.2, W2, 0, h, h, 1.2, R);
  wallPiece(M, [x0, z0], [1, 0], [0, 1], ds, ds + 1.2, 2.3, h, h, 1.2, R);
  wallPiece(M, [x0, z1], [1, 0], [0, -1], 0, W2, 0, h, h, 1.2, R);
  wallPiece(M, [x0, z0], [0, 1], [1, 0], 0, D2, 0, h, h, 1.2, R);
  wallPiece(M, [x1, z0], [0, 1], [-1, 0], 0, D2, 0, h, h, 1.2, R);
  // the gap between the bridge wall and the car: a short lined tunnel
  [[LIFT_DX - 0.62, 1], [LIFT_DX + 0.62, -1]].forEach(([x, s]) => wallPiece(LIFT_MAT.gun, [x, LIFT_DZ], [0, 1], [s, 0], 0, 0.22, 0, 2.3, 2.3, 1.2, R));
  lumPanel(R, (x0 + x1) / 2, h - 0.03, (z0 + z1) / 2, W2 - 0.3, D2 - 0.3, 2, 3);
  // light slots in the four corners, deck strips, handrails
  [[x0 + 0.03, z0 + 0.03], [x1 - 0.03, z0 + 0.03], [x0 + 0.03, z1 - 0.03], [x1 - 0.03, z1 - 0.03]].forEach(([x, z]) => mesh(BOX(0.025, h - 0.5, 0.025), CAR_SLOT, x, (h - 0.5) / 2 + 0.25, z, R));
  [[x0 + 0.012, (z0 + z1) / 2, 0.02, D2 - 0.1], [x1 - 0.012, (z0 + z1) / 2, 0.02, D2 - 0.1], [(x0 + x1) / 2, z1 - 0.012, W2 - 0.1, 0.02]].forEach(([x, z, w, d]) => mesh(BOX(w, 0.025, d), STRIP, x, 0.07, z, R));
  const rail = (ax, az, bx, bz) => {
    const len = Math.hypot(bx - ax, bz - az), r = mesh(new THREE.CylinderGeometry(0.022, 0.022, len, 12), LIFT_MAT.steel, (ax + bx) / 2, 0.95, (az + bz) / 2, R);
    r.rotation.z = Math.PI / 2; r.rotation.y = -Math.atan2(bz - az, bx - ax);
    [0.12, 0.88].forEach((f) => { const px = ax + (bx - ax) * f, pz = az + (bz - az) * f; const b = mesh(BOX(0.025, 0.025, 0.09), LIFT_MAT.steel, px, 0.95, pz, R); b.rotation.y = -Math.atan2(bz - az, bx - ax) + Math.PI / 2; });
  };
  rail(x0 + 0.07, z0 + 0.35, x0 + 0.07, z1 - 0.25); rail(x1 - 0.07, z0 + 0.35, x1 - 0.07, z1 - 0.25); rail(x0 + 0.3, z1 - 0.07, x1 - 0.3, z1 - 0.07);
  segs(LIFT.carSegs, [[x0, LIFT_DZ], [x0, z1], [x1, z1], [x1, LIFT_DZ]], 0.3);
  // the car's own doors, just behind its front wall: they shut with the landing doors, so during the ride the opening
  // shows door, not the shaft and the decks sliding past. Open, they tuck in behind the front wall.
  const zc = z0 - 0.05, mk = (sd) => { const d = mesh(RBOX(0.6, 2.3, 0.05, 0.015), LIFT_MAT.panel, LIFT_DX + sd * 0.3, 1.15, zc, R);
    mesh(BOX(0.02, 1.9, 0.02), CAR_SLOT, -sd * 0.27, 0, 0.03, d); mesh(BOX(0.4, 0.05, 0.02), LIFT_MAT.steel, 0, 0.1, 0.03, d); return d; };
  LIFT.carDoor = { L: mk(-1), Rr: mk(1) };
}

// ---------- displays: the car's deck panel, the indicator over the door, lobby signs ----------
function liftPanelDraw(p) {
  const c = p.c, g = c.getContext('2d'), P = pal(), W = c.width, H = c.height;
  const red = state.alert === 'red', yel = state.alert === 'yellow';
  const PE = red ? '#e25c50' : '#E8A06A', LI = red ? '#b04848' : '#B693C4', TAN = red ? '#c47068' : '#D9B07E', ICE = red ? '#f5b8b0' : '#7FD0FF', PALE = '#F2E6D2', BG = '#04060a';
  const pill = (x, y, w, h, col) => { g.fillStyle = col; g.beginPath(); g.roundRect(x, y, w, h, h / 2); g.fill(); };
  g.fillStyle = BG; g.fillRect(0, 0, W, H);
  const moving = LIFT.phase === 'moving' || LIFT.phase === 'fetch', shown = liftShownDeck();
  if (p.kind === 'car') {
    // Bridge/CIC curved LCARS elbow spine + top header bar
    elbow(g, 12, 12, 54, 18, W - 24, 38, true, PE);
    g.fillStyle = BG; g.fillRect(12, 128, 54, 4); g.fillRect(12, 232, 54, 4);
    g.fillStyle = LI; g.fillRect(12, 134, 54, 96);
    g.fillStyle = TAN; g.fillRect(12, 238, 54, H - 252);
    // small spine telemetry code
    g.fillStyle = BG; g.font = `700 13px ${MONO}`; g.textBaseline = 'middle'; g.textAlign = 'center';
    g.fillText('TL-' + SH().n, 39, 98); g.fillText('SYS', 39, 182); g.textAlign = 'left';
    // top header bar title & transit status pill
    g.fillStyle = BG; g.font = `700 24px ${DISP}`; g.fillText(SH().name.toUpperCase() + ' · TURBOLIFT', 78, 32);
    const stCol = moving ? ICE : yel ? '#f0c850' : LI;
    pill(W - 134, 16, 118, 28, stCol);
    g.fillStyle = BG; g.font = `700 16px ${DISP}`; g.textAlign = 'center';
    g.fillText(moving ? (LIFT.to > LIFT.from ? '▼ DESCEND' : '▲ ASCEND') : 'READY', W - 75, 31); g.textAlign = 'left';
    // active deck readout box
    g.fillStyle = '#0a0f18'; g.beginPath(); g.roundRect(78, 60, W - 92, 198, 12); g.fill();
    g.strokeStyle = moving ? ICE : 'rgba(232,160,106,0.35)'; g.lineWidth = 2; g.stroke();
    g.fillStyle = PALE; g.font = `700 124px ${DISP}`; g.textAlign = 'center'; g.fillText(String(shown), 78 + (W - 92) / 2, 136);
    g.fillStyle = ICE; g.font = `600 22px ${DISP}`; g.fillText(liftDeck(shown).name.toUpperCase(), 78 + (W - 92) / 2, 214);
    // live transit progress bar inside the readout box
    const prog = moving ? clamp(LIFT.t / Math.max(0.1, LIFT.dur), 0, 1) : 1;
    g.fillStyle = '#151d2b'; g.beginPath(); g.roundRect(96, 236, W - 128, 10, 5); g.fill();
    g.fillStyle = moving ? PE : 'rgba(127,208,255,0.45)'; g.beginPath(); g.roundRect(96, 236, Math.max(12, (W - 128) * prog), 10, 5); g.fill();
    g.textAlign = 'left';
    // deck selector pills
    const list = SH().decks.map(liftDeck), avail = H - 280, sp = Math.min(44, avail / list.length), bh = Math.max(24, sp - 6);
    list.forEach((d, i) => {
      const y = 270 + i * sp, on = d.n === shown, tgt = moving && d.n === LIFT.to, open = shaftOpen(LIFT.shaft, d.n);
      const col = on ? PE : tgt ? ICE : '#151a24';
      pill(78, y, 52, bh, col);
      g.fillStyle = on || tgt ? BG : PALE; g.font = `700 ${bh < 30 ? 17 : 20}px ${DISP}`; g.textAlign = 'center'; g.fillText(String(d.n), 104, y + bh / 2 + 1); g.textAlign = 'left';
      g.fillStyle = on ? 'rgba(232,160,106,0.22)' : tgt ? 'rgba(127,208,255,0.18)' : '#0c1018';
      g.beginPath(); g.roundRect(136, y, W - 150, bh, bh / 2); g.fill();
      g.fillStyle = on || tgt ? PALE : '#a8a298'; g.font = `600 ${bh < 30 ? 15 : 18}px ${DISP}`; g.fillText(d.short, 150, y + bh / 2 + 1);
      pill(W - 86, y + 4, 66, bh - 8, open ? (on ? TAN : '#1e3244') : '#1c181d');
      g.fillStyle = open ? (on ? BG : ICE) : '#7c7478'; g.font = `600 12px ${MONO}`; g.textAlign = 'center';
      g.fillText(open ? 'OPEN' : 'SEALED', W - 53, y + bh / 2 + 1); g.textAlign = 'left';
    });
  } else if (p.kind === 'ind') {
    // sleek LCARS over-door indicator
    pill(10, 14, 58, H - 28, PE); pill(W - 68, 14, 58, H - 28, LI);
    g.fillStyle = BG; g.font = `700 18px ${DISP}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('L' + SH().n, 39, H / 2 + 1); g.fillText('DK', W - 39, H / 2 + 1);
    g.fillStyle = '#0c111a'; g.beginPath(); g.roundRect(76, 14, W - 152, H - 28, 10); g.fill();
    g.fillStyle = moving ? ICE : PALE; g.font = `700 54px ${DISP}`;
    const arrow = moving ? (LIFT.to > LIFT.from ? '▼' : '▲') : '';
    g.fillText((arrow ? arrow + '  ' : '') + 'DECK ' + shown + (arrow ? '  ' + arrow : ''), W / 2, H / 2 + 2); g.textAlign = 'left';
  } else if (p.kind === 'sign') {
    const d = liftDeck(LIFT.deck);
    elbow(g, 14, 14, 72, 20, 320, 32, true, PE);
    elbow(g, 14, H - 14, 72, 16, 220, 26, false, TAN);
    pill(344, 14, W - 358, 32, LI);
    g.fillStyle = BG; g.font = `700 20px ${DISP}`; g.textBaseline = 'middle'; g.fillText('TURBOLIFT LANDING', 360, 31);
    g.fillStyle = PALE; g.font = `700 148px ${DISP}`; g.fillText(String(d.n), 108, 136);
    g.fillStyle = PE; g.font = `700 42px ${DISP}`; g.fillText('DECK ' + d.n, 224, 92);
    g.fillStyle = ICE; g.font = `600 26px ${DISP}`; g.fillText(d.name.toUpperCase(), 226, 140);
    g.fillStyle = TAN; g.font = `500 20px ${MONO}`; g.fillText(`${SH().name.toUpperCase()} · DECKS ${SH().decks[0]}–${SH().decks[SH().decks.length - 1]}`, 226, 186);
  } else if (p.kind === 'dir') {
    const d = liftDeck(LIFT.deck);
    elbow(g, 12, 12, 54, 16, W - 24, 34, true, PE);
    g.fillStyle = LI; g.fillRect(12, 140, 54, H - 196);
    g.fillStyle = TAN; g.fillRect(12, H - 50, 54, 38);
    g.fillStyle = BG; g.font = `700 24px ${DISP}`; g.textBaseline = 'middle'; g.fillText('DECK ' + d.n + ' · DIRECTORY', 78, 30);
    (d.rooms || []).forEach((rm, i) => {
      const y = 78 + i * 48; pill(78, y - 14, 40, 28, i % 2 ? LI : TAN);
      g.fillStyle = BG; g.font = `700 16px ${DISP}`; g.textAlign = 'center'; g.fillText('0' + (i + 1), 98, y + 1); g.textAlign = 'left';
      g.fillStyle = PALE; g.font = `600 22px ${DISP}`; g.fillText(rm.toUpperCase(), 130, y + 1);
      pill(W - 98, y - 12, 82, 24, '#1b1a22'); g.fillStyle = '#9a8a8e'; g.font = `600 13px ${MONO}`; g.textAlign = 'center'; g.fillText('SEALED', W - 57, y + 1); g.textAlign = 'left';
      g.fillStyle = 'rgba(232,160,106,0.14)'; g.fillRect(78, y + 22, W - 94, 1);
    });
    pill(78, H - 46, W - 94, 30, '#3a2414'); g.fillStyle = COLORS.warn; g.font = `600 18px ${MONO}`; g.fillText('FITTING-OUT IN PROGRESS', 96, H - 30);
  } else if (p.kind === 'seal') {
    elbow(g, 10, 10, 48, 14, W - 20, 28, true, COLORS.warn);
    pill(10, H - 36, 48, 26, PE);
    g.fillStyle = BG; g.font = `700 18px ${DISP}`; g.textBaseline = 'middle'; g.fillText('BULKHEAD INTERLOCK', 70, 25);
    g.fillStyle = COLORS.warn; g.font = `700 42px ${DISP}`; g.textAlign = 'center'; g.fillText('SECTION SEALED', W / 2 + 24, 72);
    g.fillStyle = PALE; g.font = `600 20px ${MONO}`; g.fillText('DECK ' + LIFT.deck + ' · AUTHORIZED CREWS ONLY', W / 2 + 24, 118); g.textAlign = 'left';
  }
  p.t.needsUpdate = true; p.key = liftPanelKey();
}
function liftPanelKey() {
  const mv = LIFT.phase === 'moving' || LIFT.phase === 'fetch';
  return LIFT.phase + ':' + liftShownDeck() + ':' + LIFT.deck + ':' + LIFT.shaft + ':' + state.alert + ':' + (mv ? Math.floor(LIFT.t * 4) : 0);
}
function liftPanel(parent, kind, w, h, cw, ch, x, y, z, rotY, station) {
  const fr = group(x, y, z, rotY, parent);
  mesh(RBOX(w + 0.1, h + 0.1, 0.05, 0.015), LIFT_MAT.gun, 0, 0, -0.025, fr);
  const c = cnv(cw, ch), t = tex(c), p = { kind, c, t, key: '' };
  const mat = new THREE.MeshBasicMaterial({ map: t, toneMapped: false });
  if (typeof patchMat === 'function' && typeof SCREEN_PATCH !== 'undefined') patchMat(mat, 'screen', SCREEN_PATCH);
  mesh(new THREE.PlaneGeometry(w, h), mat, 0, 0, 0.003, fr);
  if (station) addHit(BOX(w + 0.3, h + 0.3, 0.6), { station }, fr, 0, 0, 0.3);
  liftPanelDraw(p); LIFT.panels.push(p); return p;
}
function liftShownDeck() {
  if (LIFT.phase !== 'moving' && LIFT.phase !== 'fetch') return LIFT.phase === 'idle' && LIFT.carAt !== LIFT.deck ? LIFT.carAt : LIFT.deck;
  const a = clamp(LIFT.t / LIFT.dur, 0, 1), e = a * a * (3 - 2 * a);
  return Math.round(LIFT.from + (LIFT.to - LIFT.from) * e);
}
liftPanel(LIFT.root, 'car', 0.5, 0.78, 400, 624, (CAR.x0 + CAR.x1) / 2, 1.42, CAR.z1 - 0.004, Math.PI, 'liftcar');
liftPanel(LIFT.root, 'ind', 0.5, 0.14, 360, 100, LIFT_DX, 2.5, CAR.z0 + 0.03, 0);

// ---------- the sealed lobby used for Decks 2 to 6 ----------
{
  const S = LIFT.stub, { x0, x1, z0, z1, h } = LOBBY, W2 = x1 - x0, D2 = z1 - z0, M = LIFT_MAT.lobbyWall;
  liftSlab(S, LIFT_MAT.lobbyFloor, x0, x1, z0, z1, 0.001, false);
  liftSlab(S, LIFT_MAT.ceil, x0, x1, z0, z1, h, true);
  const ds = LIFT_DX - 0.6 - x0;
  wallPiece(M, [x0, z1], [1, 0], [0, -1], 0, ds, 0, h, h, 1.2, S);
  wallPiece(M, [x0, z1], [1, 0], [0, -1], ds + 1.2, W2, 0, h, h, 1.2, S);
  wallPiece(M, [x0, z1], [1, 0], [0, -1], ds, ds + 1.2, 2.3, h, h, 1.2, S);
  wallPiece(M, [x0, z0], [1, 0], [0, 1], 0, W2, 0, h, h, 1.2, S);
  wallPiece(M, [x0, z0], [0, 1], [1, 0], 0, D2, 0, h, h, 1.2, S);
  wallPiece(M, [x1, z0], [0, 1], [-1, 0], 0, D2, 0, h, h, 1.2, S);
  lumPanel(S, LIFT_DX, h - 0.03, (z0 + z1) / 2 - 0.1, 1.2, 2.8, 2, 5);
  // cove light where walls meet the ceiling, deck strips at the floor
  [[x0 + 0.1, (z0 + z1) / 2, 0.04, D2 - 0.3], [x1 - 0.1, (z0 + z1) / 2, 0.04, D2 - 0.3], [(x0 + x1) / 2, z0 + 0.1, W2 - 0.3, 0.04]].forEach(([x, z, w, d]) => mesh(BOX(w, 0.04, d), SLOT, x, h - 0.16, z, S));
  [[x0 + 0.012, (z0 + z1) / 2, 0.02, D2 - 0.2], [x1 - 0.012, (z0 + z1) / 2, 0.02, D2 - 0.2]].forEach(([x, z, w, d]) => mesh(BOX(w, 0.025, d), STRIP, x, 0.07, z, S));
  [[x0 + 0.2, ds - 0.75], [ds + 1.95, W2 - 0.2]].forEach(([a, b]) => mesh(BOX(b - a, 0.025, 0.02), STRIP, x0 + (a + b) / 2, 0.07, z1 - 0.012, S));
  // the lift doors on this side: same frame as the bridge's
  const g = group(LIFT_DX, 0, LIFT_DZ, Math.PI, S);
  [-1, 1].forEach((sd) => mesh(RBOX(0.22, 2.6, 0.3, 0.03), LIFT_MAT.gun, sd * 0.71, 1.3, 0.12, g));
  mesh(RBOX(1.64, 0.3, 0.3, 0.03), LIFT_MAT.gun, 0, 2.45, 0.12, g);
  mesh(BOX(1.2, 0.004, 0.1), LIFT_MAT.hazard, 0, 0.003, 0.16, g);
  const L = mesh(RBOX(0.6, 2.3, 0.06, 0.015), LIFT_MAT.panel, -0.3, 1.15, 0.06, g), Rr = mesh(RBOX(0.6, 2.3, 0.06, 0.015), LIFT_MAT.panel, 0.3, 1.15, 0.06, g);
  [L, Rr].forEach((d, k) => { mesh(BOX(0.02, 1.9, 0.02), SLOT, k ? -0.27 : 0.27, 0, 0.04, d); mesh(BOX(0.4, 0.05, 0.02), LIFT_MAT.steel, 0, 0.1, 0.04, d); });
  addHit(BOX(1.6, 2.6, 0.8), { station: 'lift' }, g, 0, 1.3, 0.45);
  LIFT.stubDoor = { L, Rr };

  // deck sign beside the doors, the directory on the port wall, the sealed bulkhead facing the lift
  liftPanel(S, 'sign', 1.1, 0.5, 560, 256, LIFT_DX + 1.75, 1.75, z1 - 0.03, Math.PI);
  liftPanel(S, 'dir', 1.3, 0.9, 520, 360, x0 + 0.03, 1.45, (z0 + z1) / 2, Math.PI / 2, 'deckdir');
  const b = group(LIFT_DX, 0, z0 + 0.12, 0, S);
  mesh(RBOX(2.3, 2.7, 0.24, 0.03), LIFT_MAT.gun, 0, 1.35, 0, b);
  mesh(RBOX(1.9, 2.35, 0.06, 0.02), LIFT_MAT.carFloor, 0, 1.2, 0.12, b);
  [0.25, 2.2].forEach((y) => mesh(BOX(1.9, 0.12, 0.02), LIFT_MAT.hazard, 0, y, 0.16, b));
  liftPanel(b, 'seal', 1.2, 0.36, 520, 160, 0, 1.55, 0.16, 0);
  addHit(BOX(2.3, 2.7, 0.8), { station: 'sealed' }, b, 0, 1.35, 0.4);
  segs(LIFT.stubSegs, [[LIFT_DX - 0.6, z1], [x0, z1], [x0, z0 + 0.24], [x1, z0 + 0.24], [x1, z1], [LIFT_DX + 0.6, z1]], 0.33);
}
// the car's and the lobby's collision as built (at Lift 1); liftPlace turns and moves copies of them to the shaft in use
LIFT.carSegs0 = LIFT.carSegs.map((q) => q.slice()); LIFT.stubSegs0 = LIFT.stubSegs.map((q) => q.slice()); LIFT.doorSeg0 = LIFT.doorSeg.slice();
const liftXfSeg = (s, [ax, az, bx, bz, r], dk) => [...liftXf(s, ax, az, dk), ...liftXf(s, bx, bz, dk), r];
const shaftSeg = (s, dk) => liftXfSeg(s, LIFT.doorSeg0, dk); // a lift's landing doors on deck dk, for collision
function liftPlace(s) {
  LIFT.shaft = s; const [ox, oz] = liftXf(s, 0, 0), rot = shaftFace(s, LIFT.deck)[1];
  [LIFT.root, LIFT.stub].forEach((g) => { g.rotation.y = rot; g.position.x = ox; g.position.z = oz; g.updateMatrixWorld(true); });
  LIFT.carSegs.length = 0; LIFT.carSegs0.forEach((q) => LIFT.carSegs.push(liftXfSeg(s, q)));
  LIFT.stubSegs.length = 0; LIFT.stubSegs0.forEach((q) => LIFT.stubSegs.push(liftXfSeg(s, q)));
  LIFT.doorSeg = shaftSeg(s, LIFT.deck); LIFT.panels.forEach(liftPanelDraw);
}
// each lift's landing doors on the deck you're on, for collision: [seg, shut] (shut: no open car behind them)
function liftDoorSegs() {
  return Object.values(SHAFTS).filter((S) => S.decks.includes(LIFT.deck) && (S.n === LIFT.shaft || shaftOpen(S.n, LIFT.deck)))
    .map((S) => [shaftSeg(S.n, LIFT.deck), S.n !== LIFT.shaft || LIFT.door < 0.75 || liftLocked() || LIFT.carAt !== LIFT.deck]);
}
// The bridge's own lift doors and door reveal face into the car, where the bake has no good light (it was baked
// before the car existed), so they take the car's materials. Seen from the bridge they still match the other doors.
{
  const d = DOORS.find((q) => q.station === 'lift'), swap = new Map([[MAT.gun, LIFT_MAT.gun], [MAT.panel, LIFT_MAT.panel], [MAT.steel, LIFT_MAT.steel]]);
  [d.L, d.Rr, ...d.reveal].forEach((o) => o.traverse((c) => { if (c.isMesh && swap.has(c.material)) c.material = swap.get(c.material); }));
}
// fewer draw calls (batch.js): merge the car's and the lobby's fixed parts, each in its own frame so the car still
// rides as one; the doors slide, so each leaf stays separate
batchMerge(LIFT.root, { movers: new Set([LIFT.carDoor.L, LIFT.carDoor.Rr]), label: 'lift car' });
batchMerge(LIFT.stub, { movers: new Set([LIFT.stubDoor.L, LIFT.stubDoor.Rr]), label: 'lift lobby' });

// ---------- sound: the doors and the ride ----------
function liftDoorSound() {
  if (!AC || !soundOn || !noiseBuf) return; const t0 = AC.currentTime;
  const n = AC.createBufferSource(); n.buffer = noiseBuf; const hp = AC.createBiquadFilter(); hp.type = 'bandpass'; hp.frequency.value = 900; hp.Q.value = 0.7;
  const g = AC.createGain(); g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(0.18, t0 + 0.06); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.7);
  n.connect(hp); hp.connect(g); g.connect(master); n.start(t0, Math.random() * 2); n.stop(t0 + 0.75);
}
// the doors sealing before the car moves: a short low thunk (roadmap 3)
function liftSealSound() {
  if (!AC || !soundOn) return; const t0 = AC.currentTime, o = AC.createOscillator(), g = AC.createGain(); o.type = 'sine';
  o.frequency.setValueAtTime(90, t0); o.frequency.exponentialRampToValueAtTime(38, t0 + 0.18);
  g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(0.22, t0 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.28);
  o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + 0.3);
}
function liftRideSound(dur, down) {
  if (!AC || !soundOn || !noiseBuf) return; const t0 = AC.currentTime, t1 = t0 + dur;
  const o = AC.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(48, t0); o.frequency.linearRampToValueAtTime(down ? 62 : 78, t0 + dur * 0.4); o.frequency.linearRampToValueAtTime(48, t1);
  const lp = AC.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 220;
  const og = AC.createGain(); og.gain.setValueAtTime(0.0001, t0); og.gain.linearRampToValueAtTime(0.09, t0 + 0.5); og.gain.setValueAtTime(0.09, t1 - 0.6); og.gain.exponentialRampToValueAtTime(0.0001, t1);
  o.connect(lp); lp.connect(og); og.connect(master); o.start(t0); o.stop(t1 + 0.05);
  const n = AC.createBufferSource(); n.buffer = noiseBuf; n.loop = true; const bp = AC.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.2;
  bp.frequency.setValueAtTime(260, t0); bp.frequency.linearRampToValueAtTime(down ? 420 : 620, t0 + dur * 0.5); bp.frequency.linearRampToValueAtTime(260, t1);
  const ng = AC.createGain(); ng.gain.setValueAtTime(0.0001, t0); ng.gain.linearRampToValueAtTime(0.22, t0 + 0.6); ng.gain.setValueAtTime(0.22, t1 - 0.7); ng.gain.exponentialRampToValueAtTime(0.0001, t1);
  n.connect(bp); bp.connect(ng); ng.connect(master); n.start(t0); n.stop(t1 + 0.05);
}

// ---------- switching decks: only one deck is in the scene at a time ----------
function liftSetDeck(n) {
  if (n !== 1 && !LIFT.deck1) {
    // first time away: gather everything that makes up Deck 1 into one group so it can be hidden in one go
    LIFT.deck1 = new THREE.Group(); LIFT.deck1.name = 'Deck 1';
    const roots = new Set(Object.values(DECKS).map((d) => (d.n === 1 ? null : d.root())));
    scene.children.slice().forEach((o) => { if (o !== LIFT.root && o !== LIFT.stub && !roots.has(o) && !o.userData.keep && !o.isLight && !o.isCamera) LIFT.deck1.add(o); });
    scene.add(LIFT.deck1);
  }
  const open = shaftOpen(LIFT.shaft, n);
  // Lifts 3 and 4 open on different sides on different decks: the car (and you, if you're in it) turns to the new door
  const f0 = shaftFace(LIFT.shaft, LIFT.deck), f1 = shaftFace(LIFT.shaft, n), turn = f0 !== f1 && (f0[0] !== f1[0] || f0[1] !== f1[1]);
  const wasIn = turn && inCar(player.x, player.z), loc = wasIn ? liftXfInv(LIFT.shaft, player.x, player.z) : null;
  if (n !== LIFT.deck && typeof rkFreeDeck === 'function') rkFreeDeck(LIFT.deck); // the deck you leave gives its rooms back first (roomkit.js)
  if (open) deckBuild(n, LIFT.phase === 'moving'); // the first visit builds the deck (decks.js); the car's doors are shut while it runs, and during a ride its light comes from a background thread
  LIFT.deck = n;
  if (turn) { liftPlace(LIFT.shaft); if (wasIn) { [player.x, player.z] = liftXf(LIFT.shaft, loc[0], loc[1]); player.yaw += f1[1] - f0[1]; } }
  if (typeof engSideRooms === 'function' && typeof ENG !== 'undefined' && ENG.built) engSideRooms();
  if (LIFT.phase === 'idle') { LIFT.carAt = n; LIFT.root.position.y = deckY(n); } // put straight there (start-up, checks), not riding
  // show only this deck: its own group if this lift opens onto it, otherwise the sealed placeholder lobby at its height
  // (decks sharing one group, as main engineering's three do, show it for any of them)
  const mine = open ? deckOf(n).root() : null;
  Object.values(DECKS).forEach((d) => { const r = d.root(); if (r) r.visible = r === mine; });
  deckMemChanged(mine); // decks you've left give their memory back a few seconds later (decks.js)
  LIFT.stub.visible = !open; LIFT.stub.position.y = deckY(n);
  SURFU.deckFloor.value = deckY(n); SURFU.walkOn.value = n === 1 ? 1 : 0;
  if (!open || deckOf(n).ready !== false) { bakeUse(n); bakeEnv(); } // this deck's baked light (bake.js) and reflections (cached after the first visit); a deck still being lit gets them when it's ready (decks.js deckFinish)
  LIFT.panels.forEach(liftPanelDraw);
}
function liftGo(n) {
  if (n === LIFT.deck && LIFT.phase === 'idle' && LIFT.door < 0.5 && LIFT.carAt === n) { LIFT.phase = 'opening'; LIFT.t = 0; closePanel(); return; } // this deck: open the doors (Designer, Dec 1: Lift 2 stayed shut on Deck 7)
  if (LIFT.phase !== 'idle' || n === LIFT.deck || !SH().decks.includes(n)) return;
  if (!inCar(player.x, player.z)) { toast('Step into the lift car first, then choose a deck on the panel.', 'Lift'); return; }
  LIFT.from = LIFT.deck; LIFT.to = n; LIFT.phase = 'closing'; LIFT.t = 0;
  closePanel(); beep([1046, 784], 0.07, 0.035);
}
function liftUpdate(dt) {
  const inside = inCar(player.x, player.z); LIFT.inside = inside;
  let want = 0; LIFT.t += dt; LIFT.shake = 0;
  if (LIFT.phase === 'idle') {
    // the car goes to whichever lift you walk up to (only while its doors are shut and you're not in it)
    if (!inside && LIFT.door < 0.05) { const S = Object.values(SHAFTS).find((q) => q.n !== LIFT.shaft && q.decks.includes(LIFT.deck) && shaftOpen(q.n, LIFT.deck) && Math.hypot(player.x - shaftFace(q.n, LIFT.deck)[0][0], player.z - shaftFace(q.n, LIFT.deck)[0][1]) < 2.4);
      if (S) liftPlace(S.n); }
    STATIONS.lift.title = SH().name; // the landing doors' hover label: the lift the car is at (you're near it)
    const [ax, az] = shaftFace(LIFT.shaft, LIFT.deck)[0];
    want = !state.sitting && (inside || Math.hypot(player.x - ax, player.z - az) < 1.7) ? 1 : 0;
    // called from a deck the car isn't on (you took the engineering stairs): it comes to you first, doors shut
    if (want && LIFT.carAt !== LIFT.deck) { want = 0; if (LIFT.door < 0.05) { LIFT.phase = 'fetch'; LIFT.t = 0; LIFT.from = LIFT.carAt; LIFT.to = LIFT.deck; LIFT.dur = Math.min(4, 1.8 + 0.45 * Math.abs(LIFT.to - LIFT.from)); beep([784, 1046], 0.06, 0.03); } }
    if (want && LIFT.door < 0.05 && !LIFT.hiss) { LIFT.hiss = true; liftDoorSound(); } else if (!want && LIFT.door > 0.95 && LIFT.hiss) { LIFT.hiss = false; liftDoorSound(); }
  } else if (LIFT.phase === 'closing') {
    if (LIFT.hiss) { LIFT.hiss = false; liftDoorSound(); }
    if (LIFT.door < 0.02 && LIFT.t > 0.6) {
      LIFT.phase = 'moving'; LIFT.t = 0; LIFT.dur = Math.min(5, 2.2 + 0.55 * Math.abs(LIFT.to - LIFT.from));
      LIFT.dip = 0; liftSealSound(); // the doors seal: a low thunk and the car's lights dip for a moment (roadmap 3)
      liftSetDeck(LIFT.to); liftRideSound(LIFT.dur, LIFT.to > LIFT.from);
    }
  } else if (LIFT.phase === 'fetch') {
    const a = clamp(LIFT.t / LIFT.dur, 0, 1), e = a * a * a * (a * (6 * a - 15) + 10);
    LIFT.root.position.y = deckY(LIFT.from) + (deckY(LIFT.to) - deckY(LIFT.from)) * e;
    if (a >= 1) { LIFT.root.position.y = deckY(LIFT.to); LIFT.carAt = LIFT.to; LIFT.phase = 'opening'; LIFT.t = 0; beep([784, 1046, 1318], 0.1, 0.04); liftDoorSound(); LIFT.hiss = true; }
  } else if (LIFT.phase === 'moving') {
    const a = clamp(LIFT.t / LIFT.dur, 0, 1), dir = LIFT.to > LIFT.from ? 1 : -1;
    // a little lift when the car starts down (and a sink when it starts up), easing out as it settles
    // and a slow, slight sway on the way (roadmap 3)
    if (!reduceMotion) LIFT.shake = 0.03 * dir * Math.sin(Math.PI * a) * (1 - a) + 0.0025 * Math.sin(LIFT.t * 43) * Math.sin(Math.PI * a) + 0.005 * Math.sin(LIFT.t * 5.3) * Math.sin(Math.PI * a);
    const e = a * a * a * (a * (6 * a - 15) + 10); // smootherstep: starts and stops more gently than smoothstep LIFT.root.position.y = deckY(LIFT.from) + (deckY(LIFT.to) - deckY(LIFT.from)) * e;
    if (inside) player.y = LIFT.root.position.y + EYE;
    // the deck you're heading for may still be getting its light and shaders ready (a first visit): the car waits there,
    // doors shut, until it is (at most 12 s)
    const notReady = a >= 1 && shaftOpen(LIFT.shaft, LIFT.to) && deckOf(LIFT.to).ready === false && (LIFT.hold = (LIFT.hold || 0) + dt) < 12;
    if (notReady) LIFT.root.position.y = deckY(LIFT.to);
    else if (a >= 1) {
      LIFT.hold = 0; LIFT.root.position.y = deckY(LIFT.to); LIFT.carAt = LIFT.to;
      LIFT.phase = 'opening'; LIFT.t = 0; beep([784, 1046, 1318], 0.1, 0.04); liftDoorSound(); LIFT.hiss = true;
      const d = liftDeck(LIFT.deck); toast(shaftOpen(LIFT.shaft, d.n) ? `Deck ${d.n}, ${d.name}.` : `Deck ${d.n}, ${d.name}. This part of the deck is still sealed for fitting-out.`, SH().name);
    }
  } else if (LIFT.phase === 'opening') {
    want = 1; if (LIFT.door > 0.97) LIFT.phase = 'idle';
    if (!reduceMotion && LIFT.t < 0.45) LIFT.shake = -0.012 * Math.sin(Math.PI * LIFT.t / 0.45) * (1 - LIFT.t / 0.45); // the car settles as it stops
  }
  // a watchdog (Dec 1): a ride or a fetch that hasn't finished in 25 s (a deck that never reports ready, a lost frame
  // budget on the phone) arrives where it was going and opens, rather than leaving you shut in the car
  if (LIFT.phase === 'idle') LIFT.stuck = 0; else if ((LIFT.stuck = (LIFT.stuck || 0) + dt) > 25) { LIFT.stuck = 0; LIFT.hold = 0; LIFT.root.position.y = deckY(LIFT.deck); LIFT.carAt = LIFT.deck; LIFT.phase = 'opening'; LIFT.t = 0; if (inside) player.y = LIFT.root.position.y + EYE; }
  LIFT.door += (want - LIFT.door) * Math.min(1, dt * 4.5);
  // the landing doors: the lift in use opens on the deck you're on; every other lift's stay shut (each deck's exist once built)
  const slide = (s, k) => { if (s) { s.L.position.x = -0.3 - k * 0.56; s.Rr.position.x = 0.3 + k * 0.56; } };
  slide(LIFT.stubDoor, LIFT.door);
  Object.values(DECKS).forEach((d) => { const on = d.n === LIFT.deck; [d.door, d.door2, d.door3, d.door4].forEach((f, i) => slide(f && f(), on && LIFT.shaft === i + 1 ? LIFT.door : 0)); });
  LIFT.carDoor.L.position.x = LIFT_DX - 0.3 - LIFT.door * 0.56; LIFT.carDoor.Rr.position.x = LIFT_DX + 0.3 + LIFT.door * 0.56;
  // light level follows the ship's lighting setting and dims at red alert, like the baked decks
  let k = LIGHT_LEVELS[state.light] * (state.alert === 'red' ? 0.34 : 1);
  if (LIFT.dip !== undefined && LIFT.dip < 0.6) { LIFT.dip += dt; k *= 1 - 0.35 * Math.sin(Math.PI * Math.min(1, LIFT.dip / 0.6)); if (LIFT.dip >= 0.6) k = LIGHT_LEVELS[state.light] * (state.alert === 'red' ? 0.34 : 1); }
  if (k !== LIFT.k) { LIFT.k = k; LIFT.mats.forEach((m) => { m.lightMapIntensity = m.userData.lmBase * k; }); LUM.forEach((m) => m.color.setHex(state.alert === 'red' ? 0xffb0a0 : 0xffffff).multiplyScalar(LIFT.lum * Math.min(1, 0.4 + 0.6 * k))); }
  const riding = LIFT.phase === 'moving' || LIFT.phase === 'fetch';
  const rideEnv = riding ? Math.sin(Math.PI * clamp(LIFT.t / Math.max(0.1, LIFT.dur), 0, 1)) : 0;
  if (riding && !reduceMotion) {
    const dir = LIFT.to > LIFT.from ? -1 : 1;
    CAR_SLOT_TEX.offset.y = (CAR_SLOT_TEX.offset.y + dir * dt * (1.2 + 2.8 * rideEnv) + 10) % 1;
  }
  CAR_SLOT.color.copy(SLOT.color).multiplyScalar(0.24 + 0.34 * rideEnv);
  const key = liftPanelKey(); LIFT.panels.forEach((p) => { if (p.key !== key) liftPanelDraw(p); });
  if (state.alert === 'yellow' && (LIFT.blink = (LIFT.blink || 0) + dt) > 0.15) { LIFT.blink = 0; LIFT.panels.forEach((p) => { if (inside || LIFT.deck !== 1) liftPanelDraw(p); }); }
}
const liftLocked = () => LIFT.phase === 'closing' || LIFT.phase === 'moving' || LIFT.phase === 'fetch';
function liftLocation(roomLabel) {
  const d = liftDeck(LIFT.deck);
  if (LIFT.inside) return `${SH().name} · Deck ${d.n}`;
  const D = deckOf(LIFT.deck);
  if (LIFT.deck === 1) return (roomLabel || 'Main Bridge') + ' · Deck 1';
  const r = D.rooms().find((q) => q.test ? q.test(player.x, player.z) : player.x > q.x0 && player.x < q.x1 && player.z > q.z0 && player.z < q.z1);
  return `${r ? r.label : d.name} · Deck ${d.n}`;
}
// is this object (and every group above it) showing? Used to ignore stations and walls on hidden decks.
function shown(o) { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; }

// ---------- stations ----------
Object.assign(STATIONS, {
  lift: { title: 'Lift 1', role: '', panel: () => {
    const d = liftDeck(LIFT.deck), S = SH(); STATIONS.lift.role = `Deck ${d.n} · ${d.name}`; STATIONS.lift.title = S.name;
    return { read: [['Car', LIFT.phase === 'idle' && LIFT.carAt === LIFT.deck ? `Here, at Deck ${d.n}` : 'In motion'], ['Serves', `Decks ${S.decks[0]} to ${S.decks[S.decks.length - 1]}, ${S.where}`]],
      note: 'Step into the car and use the panel on its back wall to choose a deck.', acts: [] };
  } },
  liftcar: { title: 'Lift 1', role: 'Choose a deck', panel: () => {
    const d = liftDeck(LIFT.deck), S = SH(); STATIONS.liftcar.title = S.name;
    return { read: [['Now at', `Deck ${d.n} · ${d.name}`], ['Opens onto', 'Decks ' + S.open.join(', ')]],
      note: !LIFT.inside ? 'Step into the car first.' : S.n === 1 ? 'Deck 2 is the officers’ deck: quarters, the wardroom and the observation lounge. Deck 3 is medical and officers: sickbay, the lab and the cabins. Lift 1 serves Decks 1 to 6.'
        : 'Decks 5, 6 and 7 aft are main engineering: the warp core rises through all three, and stairs join the levels. Decks 8 and 9 are the lower engineering hull. Decks 4 and 10 open onto a sealed lobby for now.',
      acts: [{ label: 'Open doors', disabled: LIFT.door > 0.5 || LIFT.phase !== 'idle', fn: () => liftGo(LIFT.deck) }].concat(S.decks.map(liftDeck).map((x) => ({ label: `${x.n} · ${x.short.charAt(0) + x.short.slice(1).toLowerCase()}`, on: x.n === LIFT.deck, disabled: x.n === LIFT.deck || LIFT.phase !== 'idle', fn: () => liftGo(x.n) }))) };
  } },
  deckdir: { title: 'Deck directory', role: '', panel: () => {
    const d = liftDeck(LIFT.deck); STATIONS.deckdir.role = `Deck ${d.n} · ${d.name}`;
    if (d.n === 2) return { read: [['Open', d.rooms.join(', ')]].concat(d.sealed.length ? [['Still sealed', d.sealed.join(', ')]] : []), note: 'The captain’s quarters are forward through the door ahead of the lift. The corridor runs aft past the officers’ cabins to the wardroom, and double doors at the back of the wardroom open into the observation lounge. The passage to port at the corridor’s end also leads there.', acts: [] };
    return { read: [['On this deck', (d.rooms || []).join(', ') || 'Main bridge, ready room, conference room'], ['Status', d.built ? 'Open' : 'Sealed for fitting-out']],
      note: 'Not built yet. Take the lift back up, or look around another deck.', acts: [] };
  } },
  sealed: { title: 'Sealed bulkhead', role: '', panel: () => {
    STATIONS.sealed.role = `Deck ${LIFT.deck} · fitting-out`;
    return { read: [['Beyond', 'The rest of the deck'], ['Access', 'Closed to the crew']], note: `Construction crews are still fitting out this part of the deck. Ride back in ${SH().name}.`, acts: [] };
  } },
});
// a synthesizer niche: pick an order, it is ready in the niche
function galleyStation(key, role, note, menu) {
  return { title: 'Galley', role, panel: () => ({ read: [['Synthesizer', 'Ready'], ['Last order', state[key] || 'None']], note,
    acts: menu.map((n) => ({ label: n, on: state[key] === n, fn: () => { state[key] = n; beep([660, 990], 0.08, 0.04); toast(`${n}. Ready in the niche.`, 'Galley'); renderPanel(); } })) }) };
}
Object.assign(STATIONS, {
  capq: { title: 'Captain’s quarters', role: 'Deck 2 · forward', panel: () => ({ read: [['Inside', 'Day cabin, dining table, desk, galley, sleeping cabin'], ['Viewport', 'Forward, armored, shuttered at Red Alert']], note: 'Walk up to the door to go in.', acts: [] }) },
  wardoor: { title: 'Officers’ wardroom', role: 'Deck 2 · aft', panel: () => ({ read: [['Inside', 'Table for ten, two sideboards, the ship’s crest'], ['Viewport', 'Starboard'], ['Aft', 'Double doors to the observation lounge']], note: 'Where the officers dine. Walk up to the door to go in.', acts: [] }) },
  wlink: { title: 'Observation lounge', role: 'Deck 2 · through the wardroom', panel: () => ({ read: [['Inside', 'Window over the stern, tables, the bar'], ['Doors', 'Double, open whenever someone walks up']], note: 'The officers’ lounge: after dinner the wardroom empties through these doors to the bar and the view aft.', acts: [] }) },
  capbank: { title: 'Pod capacitor bank', role: 'Deck 2 · restricted', panel: () => ({ read: [['Access', 'Engineering only'], ['Charge', state.alert === 'red' ? 'Full, feeding the pod' : 'Held at 40%']], note: 'Power banks that feed the weapons pod and its torpedo launchers, up on the rollbar. Sealed to everyone but engineering.', acts: [] }) },
  lngdoor: { title: 'Observation lounge', role: 'Deck 2 · aft', panel: () => ({ read: [['Inside', 'Window over the stern, tables, the bar'], ['View', 'The rollbar and its weapons pod']], note: 'Walk up to the door to go in.', acts: [] }) },
  lounge: { title: 'Observation lounge', role: 'View aft', panel: () => ({ read: [['Weapons pod', state.alert === 'red' ? 'Armed' : 'Safe'], ['Rollbar', state.alert === 'red' ? 'Floods off' : 'Floodlit'], ['Shutters', state.alert === 'red' ? 'Closed for Red Alert' : 'Open']], note: 'The crew’s favourite window: the rollbar arching over the ship’s back with the weapons pod on its crown, 38 m aft, and a nacelle out to either side.', acts: [] }) },
  lgalley: galleyStation('lcup', 'Observation lounge', 'The lounge bar’s synthesizer.', ['Coffee', 'Iced tea', 'Ginger ale', 'Hot toddy (synthehol)']),
  qdesk: { title: 'Captain’s desk', role: 'Personal log', panel: () => ({ read: [['Entry', LOG[state.logIdx].d], ['Reports', state.reports ? state.reports + ' to sign' : 'All signed']], note: LOG[state.logIdx].t,
    acts: [{ label: 'Next entry', fn: () => { state.logIdx = (state.logIdx + 1) % LOG.length; redrawStation('qdesk'); redrawStation('desk'); renderPanel(); } }, { label: 'Sign a report', disabled: !state.reports, fn: () => { state.reports = Math.max(0, state.reports - 1); toast('Report signed.', 'Yeoman'); renderPanel(); } }] }) },
  qgalley: galleyStation('qcup', 'Captain’s quarters', 'A small galley for the captain’s own table.', ['Coffee, black', 'Mint tea', 'Hot chocolate', 'Soup of the day']),
  xoq: { title: 'First officer’s quarters', role: 'Deck 2 · port', panel: () => ({ read: [['Inside', 'Day cabin, desk, table for two, galley, sleeping cabin'], ['Viewport', 'Port, shuttered at Red Alert']], note: 'Walk up to the door to go in.', acts: [] }) },
  xodesk: { title: 'First officer’s desk', role: 'Duty roster', panel: () => ({ read: [['On watch', 'Alpha'], ['Next drill', state.alert === 'red' ? 'Now' : 'Day 3'], ['Department reports', 'Five, all filed']], note: 'The first officer keeps the duty roster and the department reports here, and briefs the captain from them each morning.', acts: [] }) },
  so1q: { title: 'Senior officer’s cabin', role: 'Deck 2 · starboard', panel: () => ({ read: [['Inside', 'Bed, desk, armchair, galley niche'], ['Viewport', 'Starboard, shuttered at Red Alert']], note: 'A department head’s cabin. Walk up to the door to go in.', acts: [] }) },
  so1desk: { title: 'Senior officer’s desk', role: 'Cabin 1', panel: () => ({ read: [['Messages', '2 new from home'], ['Watch', 'Alpha']], note: 'A department head’s own desk: letters, reports and the watch bill.', acts: [] }) },
  so1galley: galleyStation('so1cup', 'Senior officer’s cabin 1', 'A galley niche on the cabin’s inner wall.', ['Coffee, black', 'Black tea', 'Lemon water']),
  so2q: { title: 'Senior officer’s cabin', role: 'Deck 2 · starboard', panel: () => ({ read: [['Inside', 'Bed, desk, armchair, galley niche'], ['Viewport', 'Starboard, shuttered at Red Alert']], note: 'A department head’s cabin. Walk up to the door to go in.', acts: [] }) },
  so2desk: { title: 'Senior officer’s desk', role: 'Cabin 2', panel: () => ({ read: [['Messages', '1 new from home'], ['Watch', 'Beta']], note: 'A department head’s own desk: letters, reports and the watch bill.', acts: [] }) },
  so2galley: galleyStation('so2cup', 'Senior officer’s cabin 2', 'A galley niche on the cabin’s inner wall.', ['Espresso', 'Herbal tea', 'Tomato soup']),
  xogalley: galleyStation('xocup', 'First officer’s quarters', 'A galley niche beside the door.', ['Coffee, white', 'Green tea', 'Spiced cider', 'Vegetable broth']),
  wardroom: { title: 'Wardroom', role: 'Mess board', panel: () => ({ read: [['Next meal', 'Officers’ dinner, 1830'], ['Host', 'First officer'], ['Seats', '10, two guests tonight']], note: 'The officers eat here and meet off watch. The captain dines here on the first night of every patrol.', acts: [] }) },
});
FUNC.liftcar = FUNC.deckdir = FUNC.sealed = 'acc';
// Deck 2 is in the light bake (it had to be showing when the bake layout was made); hide it until you ride down
DECK2.visible = false;
