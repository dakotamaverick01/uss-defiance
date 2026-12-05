// USS Santa Fe · bowmess.js
// The bow mess hall (4-mess), hero room, part 1 (Nov 30): the ship's big dining room, across the whole bow of Deck 4.
// Designer's picks: a zoned crescent (a raised lounge along the bow windows, dining tables in the middle, a serving line at
// the back, the galley's pass behind it), warm wood and soft pools of light; the look and feel, no functions yet.
// Part 2 (galley.js) opens the pass: four windows in the back wall (gyRuns) onto the galley behind it.
// The room is an annular sector about the saucer's centre (plan m 58, x 0): the back wall a circle 37.7 m out, the bow
// windows on the hull 52.4-54.8 m out, the sides radial at about ±24°. Everything here is placed in those terms, r out
// from the centre and θ round from dead ahead (world x = r sin θ, z = -6 - r cos θ).
// It plugs into roomkit.js (RK.hero): the door, building when you first come near and drawing only while the door is
// open or you're inside are the kit's. bmBuild makes the room the lounge's way (lounge.js loungeBuilder): every surface
// merged per material with its colour per vertex, so the light is painted in (shade along the walls and under the
// furniture, pools under the pendants), about a dozen draws for the whole hall.
// bmFloor raises the window lounge a step (mess.js messFloor); bowMessFrame gives the glow the alert's colour.
// Files share one global scope and load in order (see index.html).
'use strict';

const BM = { mats: null, geo: null, root: null };
// linear albedos (as LG_PAL): warm shell, a darker plinth, the ceiling, metals, upholstery
const BM_PAL = { shell: [0.25, 0.21, 0.165], shellD: [0.09, 0.072, 0.058], header: [0.15, 0.125, 0.1], ceil: [0.1, 0.088, 0.075], char: [0.014, 0.013, 0.012],
  bronze: [0.045, 0.032, 0.022], brass: [0.5, 0.33, 0.12], steel: [0.3, 0.31, 0.32], stone: [0.06, 0.05, 0.04], tile: [0.2, 0.17, 0.13],
  rust: [0.11, 0.026, 0.011], camel: [0.085, 0.04, 0.016], teal: [0.01, 0.034, 0.037], cream: [0.36, 0.31, 0.22], plum: [0.05, 0.018, 0.03], leather: [0.07, 0.028, 0.012] };
const BM_MENU = [
  ['HOT LINE', [['Braised short rib, root mash', 'FRESH'], ['Kessra kelp noodles', 'FRESH'], ['Roast vegetables, herb oil', 'FRESH'], ['Lentil and tomato soup', 'FRESH'], ['Plain rice, steamed greens', 'FRESH']]],
  ['GRILL · BAKERY', [['Flatbread of the day', 'BAKED'], ['Herb roast chicken', 'FRESH'], ['Sourdough, from last night', 'BAKED'], ['Grilled fish, lemon', 'FRESH'], ['Anything else', 'REPLICATOR']]],
  ['DRINKS · SWEETS', [['Coffee, real beans', 'FRESH'], ['Mira Vey iced tea', 'FRESH'], ['Hot chocolate', 'REPLICATOR'], ['Fruit tart', 'BAKED'], ['Ice cream, three kinds', 'FRESH']]]];

// ---------- the images: the carpet's weave, the menu boards and the hall's sign ----------
function bmCarpet() {
  const S = 256, c = cnv(S, S), g = c.getContext('2d'), r = mulberry(4040); g.fillStyle = '#3e1d14'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 9000; i++) { const v = r(); g.fillStyle = v < 0.5 ? 'rgba(235,180,130,0.07)' : 'rgba(0,0,0,0.14)'; g.fillRect(r() * S, r() * S, 1.4, 1.4); }
  g.strokeStyle = 'rgba(0,0,0,0.08)'; g.lineWidth = 1; for (let i = -S; i < S; i += 6) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + S, S); g.stroke(); }
  g.strokeStyle = 'rgba(214,160,96,0.16)'; g.lineWidth = 2; for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { const x = i * 128 + 64, y = j * 128 + 64; g.beginPath(); g.moveTo(x, y - 10); g.lineTo(x + 10, y); g.lineTo(x, y + 10); g.lineTo(x - 10, y); g.closePath(); g.stroke(); }
  const t = tex(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
const BM_CELLS = { MENU0: [0, 0, 672, 256], MENU1: [680, 0, 672, 256], MENU2: [1360, 0, 672, 256], SIGN: [0, 272, 1024, 112] };
function bmBoards() {
  const W = 2048, H = 512, cv = cnv(W, H), g = cv.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
  const PE = '#E8A06A', LI = '#B693C4', TAN = '#D9B07E', PALE = '#F2E6D2';
  BM_MENU.forEach(([title, rows], i) => { const [x, y, w, h] = BM_CELLS['MENU' + i]; g.save(); g.translate(x, y);
    g.fillStyle = '#07060a'; g.fillRect(0, 0, w, h);
    // the LCARS elbow: a bar down the left, round into the title bar
    g.fillStyle = [PE, LI, TAN][i]; g.beginPath(); g.moveTo(10, h - 10); g.lineTo(10, 34); g.quadraticCurveTo(10, 10, 40, 10); g.lineTo(w - 10, 10); g.lineTo(w - 10, 40); g.lineTo(58, 40); g.quadraticCurveTo(44, 40, 44, 54); g.lineTo(44, h - 10); g.closePath(); g.fill();
    g.fillStyle = '#07060a'; g.font = `700 24px ${DISP}`; g.textBaseline = 'middle'; g.fillText(title, 56, 26);
    g.fillStyle = '#07060a'; g.fillRect(10, 96, 34, 4); g.fillRect(10, 170, 34, 4);
    rows.forEach(([name, tag], j) => { const yy = 70 + j * 36; g.fillStyle = PALE; g.font = `500 24px ${DISP}`; g.textAlign = 'left'; g.fillText(name.toUpperCase(), 62, yy);
      g.fillStyle = tag === 'REPLICATOR' ? LI : tag === 'BAKED' ? TAN : PE; g.font = `600 17px ${DISP}`; g.textAlign = 'right'; g.fillText(tag, w - 20, yy); g.textAlign = 'left';
      g.fillStyle = 'rgba(242,230,210,0.14)'; g.fillRect(58, yy + 15, w - 74, 1); });
    g.restore(); });
  { const [x, y, w, h] = BM_CELLS.SIGN; g.fillStyle = '#0a0806'; g.fillRect(x, y, w, h); g.fillStyle = '#d9b07e'; g.font = `600 60px ${DISP}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('B O W   M E S S', x + w / 2, y + h / 2 + 2); g.fillStyle = 'rgba(217,176,126,0.5)'; g.fillRect(x + 90, y + h / 2, 170, 2); g.fillRect(x + w - 260, y + h / 2, 170, 2); }
  const t = tex(cv), uv = (k, p) => { const [x, y, w, h] = BM_CELLS[k]; p = p === undefined ? 2 : p; return [(x + p) / W, 1 - (y + h - p) / H, (x + w - p) / W, 1 - (y + p) / H]; };
  return { t, uv };
}
function bmMats() {
  if (BM.mats) return BM.mats;
  const A = loungeAtlas(), bd = BM.boards = bmBoards(), mk = (o) => new THREE.MeshStandardMaterial(Object.assign({ vertexColors: true }, o));
  BM.mats = { carpet: mk({ map: bmCarpet(), roughness: 0.95, metalness: 0, envMapIntensity: 0.15 }), matte: mk({ roughness: 0.86, metalness: 0, envMapIntensity: 0.22 }),
    gloss: mk({ roughness: 0.2, metalness: 0.04, envMapIntensity: 0.85 }), metal: mk({ roughness: 0.32, metalness: 0.88, envMapIntensity: 1.1 }), wood: WOOD, stars: MS.stars, glass: new THREE.MeshStandardMaterial({ color: 0xc8dce6, transparent: true, opacity: 0.07, roughness: 0.05, metalness: 0.3, envMapIntensity: 0.5, depthWrite: false }),
    glow: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), art: new THREE.MeshBasicMaterial({ map: bd.t, toneMapped: false }),
    add: new THREE.MeshBasicMaterial({ map: A.t, vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }) };
  ['carpet', 'matte', 'gloss'].forEach((k) => BM.mats[k].color.setScalar(0.6)); // (the deck's even light is bright for a dining room: the pools and glow carry it)
  bowMessFrame(0); return BM.mats;
}

// ---------- the shape: r and θ about the saucer's centre ----------
const BM_O = [0, -6];
const bmP = (r, th) => [r * Math.sin(th), BM_O[1] - r * Math.cos(th)];
const bmR = (x, z) => Math.hypot(x - BM_O[0], z - BM_O[1]), bmTh = (x, z) => Math.atan2(x - BM_O[0], -(z - BM_O[1]));
// the room's outline (world) → its side angle and the bow edge's radius at each angle (sampled), for building and bmFloor
function bmGeo(Q) {
  const th0 = Math.max(...Q.map((p) => Math.abs(bmTh(p[0], p[1])))), N = 240, rf = [], rb = [];
  const ray = (th) => { const d = [Math.sin(th), -Math.cos(th)], rs = [];
    Q.forEach((A, i) => { const Bq = Q[(i + 1) % Q.length], e = [Bq[0] - A[0], Bq[1] - A[1]], a = [A[0] - BM_O[0], A[1] - BM_O[1]], det = -d[0] * e[1] + e[0] * d[1]; if (Math.abs(det) < 1e-9) return;
      const r = (-a[0] * e[1] + e[0] * a[1]) / det, t = (d[0] * a[1] - d[1] * a[0]) / det; if (t >= -1e-6 && t <= 1 + 1e-6 && r > 0) rs.push(r); });
    return rs; };
  for (let i = 0; i <= N; i++) { const th = (-1 + 2 * i / N) * (th0 - 2e-4), rs = ray(th); rf.push(Math.max(...rs)); rb.push(Math.min(...rs)); }
  const look = (A, th) => { const f = Math.max(0, Math.min(N - 1e-6, (th / (th0 - 2e-4) + 1) / 2 * N)), i = Math.floor(f); return A[i] + (A[i + 1] - A[i]) * (f - i); };
  return { th0, rF: (th) => look(rf, th), rB: (th) => look(rb, th) };
}
const BM_LIFT = 0.2, BM_LDEEP = 3.3; // the window lounge: a step up, this deep from the windows
const bmRP = (G, th) => G.rF(th) - BM_LDEEP;
// mess.js messFloor: the window lounge's step
function bmFloor(x, z) {
  const G = BM.geo; if (!G || z > -38) return 0; const th = bmTh(x, z); if (Math.abs(th) > G.th0) return 0;
  const r = bmR(x, z); return r >= bmRP(G, th) && r <= G.rF(th) + 0.1 ? BM_LIFT : 0;
}

// ---------- the build (roomkit's rkBuildRoom, the first time you come near) ----------
function bmBuild(R, Bk, M) {
  const t0 = performance.now(), H = STD.room.h, P = BM_PAL, mats = bmMats(), A = loungeAtlas(), b = loungeBuilder(), { C, M: Mx, add, wall } = b;
  const Q = rkClean(R.s.poly.map(RK_W)), G = BM.geo = bmGeo(Q), th0 = G.th0, rB0 = 37.7, YL = BM_LIFT;
  const bk = (k) => b.B[k] || (b.B[k] = { p: [], n: [], c: [], u: [] }), dW = R.dW, nearDoor = (p, d) => Math.hypot(p[0] - dW[0], p[1] - dW[1]) < d;
  const G1 = (k, t) => (t || [1, 1, 1]).map((q) => q * k), WARM = [1, 0.82, 0.6], AMBER = [1, 0.62, 0.28], COOL = [0.72, 0.82, 1];
  const ryOut = (th) => Math.PI - th, ryTo = (f) => Math.atan2(f[0], f[1]);
  // shapes made once and kept (non-indexed, as add wants them): the build makes thousands of parts from a few dozen shapes
  const GC = BM.gc || (BM.gc = new Map()), gk = (key, mk) => { let g = GC.get(key); if (!g) { g = mk(); if (g.index) g = g.toNonIndexed(); GC.set(key, g); } return g; };
  const boxG = (w, h, d) => gk('b' + w.toFixed(3) + ',' + h.toFixed(3) + ',' + d.toFixed(3), () => new THREE.BoxGeometry(w, h, d));
  const cylG = (rt, rb, h, sg) => gk('c' + rt.toFixed(3) + ',' + rb.toFixed(3) + ',' + h.toFixed(3) + ',' + sg, () => new THREE.CylinderGeometry(rt, rb, h, sg));
  const cyl = (k, x, y0, y1, z, rt, rb, c, sg) => add(k, cylG(rt, rb, y1 - y0, sg || 14), Mx(x, (y0 + y1) / 2, z), c);
  const frame = (x, z, ry) => { const f = b.frame(x, z, ry); f.box = (k, lx, ly, lz, w, h, d, c) => add(k, boxG(w, h, d), f.m(lx, ly, lz), c);
    f.cyl = (k, lx, y0, y1, lz, rt, rb, c, sg) => { const q = f.W(lx, lz); cyl(k, q[0], y0, y1, q[1], rt, rb, c, sg); }; return f; };
  b.F = frame; b.boxG = boxG; b.gk = gk;
  // the walls' collision and the door's frame are the kit's (rkWalls); its wall faces are dropped, the hall draws its own
  { const tmp = new Map(); rkWalls(R, tmp, M.live); tmp.forEach((D, k) => { if (k !== M.live) Bk.set(k, D); }); }

  // ---- shade: the furniture's footprints (circles), for the painted light on the floor ----
  const shade = [], bins = new Map(), bin = (x, z) => Math.floor(x / 2) * 1000 + Math.floor(z / 2);
  const binAll = () => { bins.clear(); shade.forEach((s) => { for (let x = Math.floor((s[0] - s[2] - 0.5) / 2); x <= Math.floor((s[0] + s[2] + 0.5) / 2); x++) for (let z = Math.floor((s[1] - s[2] - 0.5) / 2); z <= Math.floor((s[1] + s[2] + 0.5) / 2); z++) {
    const key = x * 1000 + z; (bins.get(key) || bins.set(key, []).get(key)).push(s); } }); };
  const occ = (x, z) => { let k = 1; const L = bins.get(bin(x, z)); if (!L) return 1; for (let i = 0; i < L.length; i++) { const s = L[i], d = Math.hypot(x - s[0], z - s[1]) - s[2]; if (d > 0.45) continue;
    k *= s[3] + (1 - s[3]) * Math.min(1, Math.max(0, d) / 0.45); } return k; };
  // a surface over the room in (θ, r): rows of quads between ra(θ) and rb(θ) at height y, colour per node
  const surf = (k, ta, tb, nt, ra, rb, nr, y, up, col, uvf) => {
    const D = bk(k), N = [], ny = up ? 1 : -1;
    for (let i = 0; i <= nt; i++) { const th = ta + (tb - ta) * i / nt, a = ra(th), c = rb(th), row = [];
      for (let j = 0; j <= nr; j++) { const r = a + (c - a) * j / nr, p = bmP(r, th); row.push({ p, c: col(p[0], p[1], r, th), u: uvf ? uvf(p[0], p[1], r, th) : [0, 0] }); } N.push(row); }
    const put = (q) => { D.p.push(q.p[0], y, q.p[1]); D.n.push(0, ny, 0); D.c.push(q.c[0], q.c[1], q.c[2]); D.u.push(q.u[0], q.u[1]); };
    for (let i = 0; i < nt; i++) for (let j = 0; j < nr; j++) { const a = N[i][j], b2 = N[i + 1][j], c = N[i + 1][j + 1], d = N[i][j + 1];
      const cr = (b2.p[1] - a.p[1]) * (d.p[0] - a.p[0]) - (b2.p[0] - a.p[0]) * (d.p[1] - a.p[1]); // y of (b - a) x (d - a)
      if ((cr > 0) === up) { put(a); put(b2); put(c); put(a); put(c); put(d); } else { put(a); put(d); put(c); put(a); put(c); put(b2); } } };
  // a band along an arc at radius r (or ra(θ) + off), w wide, flat at y; or standing (y0..y1) facing in (toward the centre) or out
  const arcBand = (k, rf, w, ta, tb, nt, y, up, c) => surf(k, ta, tb, nt, (th) => rf(th) - w / 2, (th) => rf(th) + w / 2, 1, y, up, () => c);
  const arcWall = (k, rf, ta, tb, nt, y0, y1, faceIn, c, uvr) => { for (let i = 0; i < nt; i++) { const t1 = ta + (tb - ta) * i / nt, t2 = ta + (tb - ta) * (i + 1) / nt;
    const p1 = bmP(rf(t1), t1), p2 = bmP(rf(t2), t2); faceIn ? wall(k, p1, p2, y0, y1, c, uvr) : wall(k, p2, p1, y0, y1, c, uvr); } }; // (rising θ faces in: wall() faces (-dz, dx))
  const cst = (r) => () => r;
  const pool = (p, y, rad, k, tint) => { const D = bk('add'), uv = A.uv('POOL', 3), c = G1(k, tint || WARM);
    [[-1, -1, 0, 0], [1, -1, 1, 0], [1, 1, 1, 1], [-1, -1, 0, 0], [1, 1, 1, 1], [-1, 1, 0, 1]].forEach(([sx, sz, u, v]) => { D.p.push(p[0] + sx * rad, y, p[1] + sz * rad); D.n.push(0, 1, 0); D.c.push(...c); D.u.push(uv[0] + (uv[2] - uv[0]) * u, uv[1] + (uv[3] - uv[1]) * v); }); };
  const lights = []; // [x, z, radius, k]: where the ceiling's light falls, for the painted floor
  const seats = [];  // [x, z, facing ry, colour]

  // ---- the plan of the furniture: the serving line at the back, three rows of tables, the window lounge ----
  const SV = { r0: 38.95, r1: 39.75, th: 0.305, soffit: 40.3 }, ROWS = [[42.8, 'round'], [45.2, 'long'], [47.6, 'round']];
  const tables = []; // { p, th, kind }
  ROWS.forEach(([r, kind], ri) => { const sp = kind === 'long' ? 3.1 : 2.6, tm = th0 - (kind === 'long' ? 1.6 : 1.35) / r, n = Math.floor(2 * tm * r / sp);
    for (let i = 0; i <= n; i++) { const th = (i - n / 2) * sp / r, p = bmP(r, th); if (nearDoor(p, 3.2)) continue; tables.push({ p, th, r, kind, ri }); } });
  const UPH = [P.rust, P.camel, P.teal];
  tables.forEach((T) => { const { p, th, kind, ri } = T, f = frame(p[0], p[1], ryOut(th)), up = UPH[ri];
    if (kind === 'round') { // a round four: pedestal, wooden top with a brass edge, chairs on the diagonals
      f.cyl('metal', 0, 0, 0.02, 0, 0.26, 0.28, P.bronze, 16); f.cyl('metal', 0, 0.02, 0.7, 0, 0.045, 0.06, P.bronze, 10); f.cyl('wood', 0, 0.7, 0.74, 0, 0.46, 0.46, [1, 1, 1], 28); f.cyl('metal', 0, 0.735, 0.745, 0, 0.465, 0.465, P.brass, 28);
      [0.785, 2.356, 3.927, 5.498].forEach((a) => { const q = f.W(Math.sin(a) * 0.68, Math.cos(a) * 0.68); seats.push([q[0], q[1], ryOut(th) + a + Math.PI, up]); });
      shade.push([p[0], p[1], 0.42, 0.55]); }
    else { // a long six: two trestles, a wooden top, three chairs a side
      [-0.72, 0.72].forEach((x) => { [-0.22, 0.22].forEach((z) => f.box('metal', x, 0.36, z, 0.05, 0.68, 0.05, P.bronze)); f.box('metal', x, 0.02, 0, 0.08, 0.04, 0.66, P.bronze); f.box('metal', x, 0.66, 0, 0.06, 0.04, 0.66, P.bronze); });
      f.box('wood', 0, 0.72, 0, 1.95, 0.04, 0.86, [1, 1, 1]); f.box('metal', 0, 0.7, 0, 1.97, 0.012, 0.88, P.brass);
      [-0.62, 0, 0.62].forEach((x) => [-1, 1].forEach((sd) => { const q = f.W(x, sd * 0.68); seats.push([q[0], q[1], ryOut(th) + (sd > 0 ? Math.PI : 0), up]); }));
      [-0.6, 0, 0.6].forEach((x) => { const q = f.W(x, 0); shade.push([q[0], q[1], 0.42, 0.6]); }); }
    // the pendants over it, and the light they put on the table and the floor
    (kind === 'round' ? [0] : [-0.5, 0.5]).forEach((x) => { const q = f.W(x, 0); cyl('metal', q[0], 2.12, H, q[1], 0.006, 0.006, P.brass, 6);
      add('metal', gk('shade', () => new THREE.LatheGeometry([[0.02, 0.2], [0.09, 0.17], [0.17, 0.08], [0.2, 0]].map(([a, c]) => new THREE.Vector2(a, c)), 16)), Mx(q[0], 1.95, q[1]), P.brass);
      add('glow', gk('disc', () => new THREE.CircleGeometry(0.19, 16)), Mx(q[0], 1.952, q[1], 0, Math.PI / 2), G1(0.9, WARM));
      lights.push([q[0], q[1], 1.5, 0.35]); pool(q, 0.747, kind === 'round' ? 0.6 : 0.55, 0.16); pool(q, 0.012, kind === 'round' ? 1.3 : 1.1, kind === 'round' ? 0.15 : 0.12); }); });
  // the window lounge: low tables with two club chairs each, angled to the view
  const lounge = []; { const sp = 3.5, r0 = 52.6, tm = th0 - 1.7 / r0, n = Math.floor(2 * tm * r0 / sp);
    for (let i = 0; i <= n; i++) { const th = (-1 + 2 * i / n) * tm, rr = G.rF(th) - 1.55, p = bmP(rr, th); lounge.push({ p, th });
      const f = frame(p[0], p[1], ryOut(th)); f.cyl('metal', 0, YL, YL + 0.02, 0, 0.2, 0.22, P.bronze, 14); f.cyl('metal', 0, YL + 0.02, YL + 0.4, 0, 0.04, 0.04, P.bronze, 8); f.cyl('wood', 0, YL + 0.4, YL + 0.44, 0, 0.38, 0.38, [1, 1, 1], 24);
      shade.push([p[0], p[1], 0.32, 0.6]);
      [-1, 1].forEach((sd) => { const q = f.W(sd * 0.95, -0.45), ry = ryOut(th) + sd * 0.6; bmClub(b, q[0], YL, q[1], ry, i % 2 ? P.leather : P.plum); shade.push([q[0], q[1], 0.42, 0.45]); }); } }
  BM.t = { furn: performance.now() - t0 };
  // the dining chairs
  seats.forEach(([x, z, ry, c]) => { bmChair(b, x, 0, z, ry, c); shade.push([x, z, 0.24, 0.62]); });
  if (typeof crewHeroSpots === 'function' && !CREW_HERO['4-mess']) { // the live crew eats here (crewlive.js); the stewards on duty stand behind the serving line
    crewHeroSpots('4-mess', () => R.g, [0, -0.17, 0.17].map((th) => { const p = bmP(SV.r0 - 0.6, th); return { x: p[0], z: p[1], ry: ryOut(th), pose: 'stand', post: true }; }));
    crewHeroSpots('4-mess', () => R.g, seats.map(([x, z, ry]) => ({ x, z, ry, pose: 'sit' }))); }

  BM.t.chairs = performance.now() - t0; binAll();
  // ---- the floor: polished stone round the serving line, the carpet (bordered, shaded), the window lounge a step up ----
  const ta = -th0 + 3e-4, tb = th0 - 3e-4, NT = 110, rCarp = 41.4;
  const lit = (x, z) => { let k = 0; for (const [lx, lz, rad, kk] of lights) { const d = Math.hypot(x - lx, z - lz); if (d < rad) k += kk * (1 - d / rad) * (1 - d / rad); } return k; };
  const edgeK = (r, th, rIn, rOut) => { const de = Math.min(r - rIn, rOut - r, (th0 - Math.abs(th)) * r); return 0.62 + 0.38 * Math.min(1, Math.max(0, de) / 0.9); };
  surf('gloss', ta, tb, NT, (th) => G.rB(th) + 0.01, cst(rCarp), 12, 0.004, true, (x, z, r, th) => { const dc = Math.abs(th) < SV.th + 0.01 ? Math.max(0, r - SV.r1 - 0.05) : 9;
    return C(P.stone, edgeK(r, th, rB0, 99) * (0.85 + 0.15 * occ(x, z)) * (0.5 + 0.5 * Math.min(1, dc / 0.7)) * (1 + 0.6 * lit(x, z))); });
  const carpUV = (x, z) => [x / 0.9, z / 0.9];
  surf('carpet', ta, tb, NT, cst(rCarp), (th) => bmRP(G, th), 20, 0.003, true, (x, z, r, th) => { const rp = bmRP(G, th), bd = Math.abs(r - rCarp - 0.55) < 0.22 || Math.abs(rp - 0.55 - r) < 0.22 || Math.abs((th0 - Math.abs(th)) * r - 0.75) < 0.22;
    const k = edgeK(r, th, rCarp - 1, rp) * occ(x, z) * (bd ? 0.55 : 1) * (1 + 0.5 * lit(x, z)); return [k, k, k]; }, carpUV);
  surf('carpet', ta, tb, NT, (th) => bmRP(G, th), (th) => G.rF(th) - 0.01, 6, YL + 0.003, true, (x, z, r, th) => { const k = 0.62 * edgeK(r, th, bmRP(G, th) - 0.6, G.rF(th) + 0.4) * occ(x, z); return [k * 0.8, k * 0.85, k]; }, carpUV);
  arcBand('metal', cst(rCarp), 0.03, ta, tb, NT, 0.006, true, P.brass); // the brass line where stone meets carpet
  // the step: its face, a brass nosing and a light line under the lip
  arcWall('matte', (th) => bmRP(G, th), ta, tb, NT, 0, YL - 0.012, true, P.shellD);
  arcWall('glow', (th) => bmRP(G, th) - 0.004, ta, tb, NT, 0.02, 0.045, true, G1(0.55, WARM));
  arcBand('metal', (th) => bmRP(G, th) + 0.01, 0.04, ta, tb, NT, YL + 0.005, true, P.brass);
  arcWall('metal', (th) => bmRP(G, th) - 0.008, ta, tb, NT, YL - 0.012, YL + 0.005, true, P.brass);
  surf('add', ta, tb, NT, (th) => bmRP(G, th) - 0.9, (th) => bmRP(G, th) - 0.01, 1, 0.011, true, (x, z, r, th) => { const k = 0.05 * (1 - (bmRP(G, th) - r) / 0.9); return G1(Math.max(0, k), WARM); }, () => { const u = A.uv('POOL', 3); return [(u[0] + u[2]) / 2, (u[1] + u[3]) / 2]; });
  // starlight on the lounge floor, and the serving line's heat lamps on the stone
  lounge.forEach(({ p, th }) => pool(bmP(G.rF(th) - 0.7, th), YL + 0.012, 1.6, 0.035, COOL));

  BM.t.floor = performance.now() - t0;
  // ---- the ceiling: a plain field with two cove lines between the rows, a light line over the step, the soffit ----
  const cove = [44.0, 46.4];
  surf('matte', ta, tb, NT, (th) => G.rB(th) + 0.01, (th) => G.rF(th) - 0.01, 26, H, false, (x, z, r, th) => { let k = 0.55 + 0.45 * Math.min(1, Math.min(r - rB0, G.rF(th) - r, (th0 - Math.abs(th)) * r) / 1.2);
    cove.forEach((rc) => { const d = Math.abs(r - rc); if (d < 1.4) k += 0.35 * (1 - d / 1.4); }); const dp = Math.abs(r - bmRP(G, th) - 0.3); if (dp < 1.2) k += 0.3 * (1 - dp / 1.2); return C(P.ceil, k); });
  cove.forEach((rc) => { arcBand('matte', cst(rc), 0.3, ta, tb, NT, H - 0.003, false, P.char); arcBand('glow', cst(rc), 0.1, ta, tb, NT, H - 0.006, false, G1(0.85, WARM)); });
  arcBand('glow', (th) => bmRP(G, th) + 0.3, 0.06, ta, tb, NT, H - 0.006, false, G1(0.7, WARM));

  BM.t.ceil = performance.now() - t0;
  // ---- the walls ----
  const wp = R.wp, sg = R.sg, segs = []; // each outline edge: kind (bow, back, side), ends, inward normal, length
  wp.forEach((Ap, i) => { const Bp = wp[(i + 1) % wp.length], L = Math.hypot(Bp[0] - Ap[0], Bp[1] - Ap[1]); if (L < 1e-3) return; const u = [(Bp[0] - Ap[0]) / L, (Bp[1] - Ap[1]) / L], nI = [-u[1] * sg, u[0] * sg];
    const mid = [(Ap[0] + Bp[0]) / 2, (Ap[1] + Bp[1]) / 2], rm = bmR(...mid); segs.push({ A: Ap, B: Bp, u, nI, L, kind: rm > 50 ? 'bow' : rm < 38.6 ? 'back' : 'side' }); });
  // a wall piece from a to b (both on the edge), facing in
  const wq = (k, sgm, a, b2, y0, y1, c, uvr, nv) => { const d = [b2[0] - a[0], b2[1] - a[1]]; (-d[1] * sgm.nI[0] + d[0] * sgm.nI[1]) > 0 ? wall(k, a, b2, y0, y1, c, uvr, 1, nv) : wall(k, b2, a, y0, y1, c, uvr && [uvr[2], uvr[1], uvr[0], uvr[3]], 1, nv); }; // (an image keeps running a to b)
  const vshade = (c, y0, y1, lo, hi) => (s, t, p) => { const y = p[1], k = Math.min(1, 0.6 + 0.4 * Math.min(1, (y - lo) / 0.6)) * Math.min(1, 0.7 + 0.3 * Math.min(1, (hi - y) / 0.5)); return C(c, k); };
  let su = 0;
  segs.forEach((S) => { const { A: Ap, B: Bp, u, nI, L } = S, P2 = (t, o) => [Ap[0] + u[0] * t + nI[0] * (o || 0), Ap[1] + u[1] * t + nI[1] * (o || 0)];
    if (S.kind === 'bow') { // under the sill, the sill, the window, its rails, the header
      wq('matte', S, Ap, Bp, YL, 0.66, P.shellD); wq('stars', S, P2(0, -0.04), P2(L, -0.04), 0.66, 2.4, [1, 1, 1], [su * 0.045, 0.04, (su + L) * 0.045, 0.96]); su += L;
      wq('matte', S, Ap, Bp, 2.4, H, vshade(P.header, 2.4, H, 2.0, H), null, 2);
      const f = frame(...P2(L / 2), ryTo(nI)); f.box('gloss', 0, 0.645, 0.1, L + 0.02, 0.04, 0.24, P.stone); f.box('metal', 0, 0.675, -0.01, L, 0.03, 0.06, P.bronze); f.box('metal', 0, 2.39, -0.01, L, 0.04, 0.06, P.bronze); return; }
    // the door's opening in this edge, if any (as rkWalls)
    const ax = Ap[0] - dW[0], az = Ap[1] - dW[1], bb = u[0] * ax + u[1] * az, perp = Math.abs(u[0] * az - u[1] * ax); let h0 = null, h1 = null;
    if (perp < 0.25) { const c = ax * ax + az * az - 0.36, disc = bb * bb - c; if (disc > 0) { h0 = Math.max(0, -bb - Math.sqrt(disc)); h1 = Math.min(L, -bb + Math.sqrt(disc)); if (h1 - h0 < 0.02) h0 = h1 = null; } }
    const runs = h0 === null ? [[0, L]] : [[0, h0], [h1, L]].filter(([a, c]) => c - a > 0.005);
    if (h0 !== null) wq('matte', S, P2(h0), P2(h1), STD.door.h, H, P.shell);
    if (S.kind === 'back') { runs.forEach(([a0, c0]) => gyRuns(P2, a0, c0).forEach(([a, c, open]) => { wq('metal', S, P2(a), P2(c), 0, 1.0, vshade(P.steel, 0, 1, -0.4, 1.4)); wq('gloss', S, P2(a), P2(c), 1.0, 1.42, P.tile, null, 1); // (galley.js: the pass windows open 1.42-2.4)
      wq('matte', S, P2(a), P2(c), open ? GY_Y1 : 1.42, H, vshade(P.shellD, 1.42, H, 1.0, H), null, 3); })); return; }
    runs.forEach(([a, c]) => { wq('wood', S, P2(a, 0.012), P2(c, 0.012), 0, 0.95, [1, 1, 1]); wq('matte', S, P2(a), P2(c), 0.95, H, vshade(P.shell, 0.95, H, 0.6, H), null, 4);
      const L2 = c - a, f = frame(...P2((a + c) / 2, 0.012), ryTo(nI)); f.box('metal', 0, 0.96, 0.012, L2, 0.03, 0.03, P.brass); f.box('matte', 0, 0.04, 0.006, L2, 0.08, 0.02, P.char); }); });
  // mullions at the bow edge's corners
  { const seen = new Set(); segs.filter((S) => S.kind === 'bow').forEach((S) => [S.A, S.B].forEach((q) => { const key = q[0].toFixed(2) + ',' + q[1].toFixed(2); if (seen.has(key)) return; seen.add(key);
    const f = frame(q[0] + S.nI[0] * 0.03, q[1] + S.nI[1] * 0.03, ryTo(S.nI)); f.box('metal', 0, 1.53, 0, 0.09, 1.78, 0.1, P.bronze); })); }

  // ---- the serving line: the counter, its sneeze glass and tray rail, the soffit and heat lamps, the menus, the hall's sign ----
  const sa = -SV.th, sb = SV.th, NS = 34;
  arcWall('wood', cst(SV.r1), sa, sb, NS, 0.1, 0.88, false, [1, 1, 1]); // its front, wood
  arcWall('matte', cst(SV.r1 - 0.03), sa, sb, NS, 0, 0.1, false, P.char); arcWall('glow', cst(SV.r1 - 0.025), sa, sb, NS, 0.04, 0.07, false, G1(0.45, WARM)); // the kick, lit
  arcWall('metal', cst(SV.r0), sa, sb, NS, 0, 0.88, true, P.steel); // its back, steel
  surf('gloss', sa, sb, NS, cst(SV.r0 - 0.02), cst(SV.r1 + 0.05), 2, 0.92, true, () => P.stone); arcWall('gloss', cst(SV.r1 + 0.05), sa, sb, NS, 0.88, 0.92, false, P.stone);
  [sa, sb].forEach((th) => { const p = bmP((SV.r0 + SV.r1) / 2, th), f = frame(p[0], p[1], ryOut(th)); f.box('wood', 0, 0.46, 0, 0.04, 0.9, SV.r1 - SV.r0 + 0.06, [1, 1, 1]); });
  surf('metal', sa + 0.004, sb - 0.004, NS, cst(SV.r0 + 0.12), cst(SV.r1 - 0.28), 1, 0.925, true, () => C(P.steel, 0.5)); // the wells
  { const r2 = mulberry(77), food = [[0.3, 0.09, 0.02], [0.13, 0.2, 0.04], [0.32, 0.22, 0.08], [0.25, 0.04, 0.02], [0.36, 0.3, 0.14], [0.06, 0.12, 0.03], [0.4, 0.2, 0.03]];
    for (let th = sa + 0.012; th < sb - 0.02; th += 0.0125) { const p = bmP(SV.r0 + 0.36, th + 0.006), f = frame(p[0], p[1], ryOut(th)), c = food[Math.floor(r2() * food.length)].map((v) => v * 0.3);
      f.box('metal', 0, 0.935, 0, 0.42, 0.02, 0.3, C(P.steel, 0.6)); f.box('matte', 0, 0.947, 0, 0.36, 0.012, 0.24, c); } }
  surf('glass', sa, sb, NS, cst(SV.r1 - 0.23), cst(SV.r1 - 0.21), 1, 1.42, true, () => [1, 1, 1]); arcWall('glass', cst(SV.r1 - 0.22), sa, sb, NS, 1.04, 1.42, false, [1, 1, 1]);
  for (let th = sa; th <= sb + 1e-6; th += (sb - sa) / 12) { const p = bmP(SV.r1 - 0.22, th); cyl('metal', p[0], 0.92, 1.42, p[1], 0.008, 0.008, P.steel, 6); }
  { const rr = SV.r1 + 0.26; for (let i = 0; i < NS; i++) { const t1 = sa + (sb - sa) * i / NS, t2 = sa + (sb - sa) * (i + 1) / NS, p1 = bmP(rr, t1), p2 = bmP(rr, t2), L = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
      add('metal', cylG(0.018, 0.018, L, 8), Mx((p1[0] + p2[0]) / 2, 0.84, (p1[1] + p2[1]) / 2, ryOut((t1 + t2) / 2), 0, Math.PI / 2), P.steel); }
    for (let th = sa; th <= sb + 1e-6; th += (sb - sa) / 8) { const p = bmP(SV.r1 + 0.13, th), f = frame(p[0], p[1], ryOut(th)); f.box('metal', 0, 0.83, 0, 0.02, 0.02, 0.26, P.steel); } }
  // the soffit over it all, the heat lamps in its underside, a light line along its face
  surf('matte', sa - 0.02, sb + 0.02, NS, (th) => G.rB(th) + 0.01, cst(SV.soffit), 3, 2.45, false, (x, z, r) => C(P.ceil, 0.75 + 0.25 * (r - rB0) / (SV.soffit - rB0)));
  arcWall('matte', cst(SV.soffit), sa - 0.02, sb + 0.02, NS, 2.45, H, false, P.header);
  arcWall('glow', cst(SV.soffit + 0.004), sa - 0.02, sb + 0.02, NS, 2.47, 2.5, false, G1(0.6, WARM));
  [sa - 0.02, sb + 0.02].forEach((th) => { const r0 = G.rB(th) + 0.01, p1 = bmP(r0, th), p2 = bmP(SV.soffit, th); th < 0 ? wall('matte', p2, p1, 2.45, H, P.header) : wall('matte', p1, p2, 2.45, H, P.header); });
  for (let th = sa + 0.01; th < sb; th += 0.024) { const p = bmP(39.3, th); cyl('metal', p[0], 2.3, 2.45, p[1], 0.07, 0.05, P.bronze, 10); add('glow', gk('lamp', () => new THREE.CircleGeometry(0.045, 10)), Mx(p[0], 2.298, p[1], 0, Math.PI / 2), G1(0.9, AMBER)); pool(bmP(39.35, th), 0.935, 0.32, 0.025, AMBER); }
  for (let th = sa + 0.03; th < sb; th += 0.06) pool(bmP(40.5, th), 0.012, 1.0, 0.05, AMBER);
  // wood battens up the back wall above the splash, all along it
  const MENUS = [-0.165, 0, 0.165];
  for (let th = -th0 + 0.02; th < th0 - 0.01; th += 0.016) { if (MENUS.some((m) => Math.abs(th - m) < 1.3 / 37.8) || gyOpenAt(th, 0.04 / 37.8)) continue; const p = bmP(G.rB(th) + 0.1, th), f = frame(p[0], p[1], ryOut(th)); f.box('wood', 0, (1.44 + H) / 2, 0, 0.07, H - 1.44, 0.05, [1, 1, 1]); }
  // the menus over the line (on the back wall, under the soffit's shadow line), framed in bronze
  MENUS.forEach((th, i) => { const p = bmP(G.rB(th) + 0.16, th), f = frame(p[0], p[1], ryOut(th)), w = 2.4, h = w * 256 / 672;
    f.box('metal', 0, 1.93, -0.012, w + 0.08, h + 0.08, 0.02, P.bronze); const q1 = f.W(w / 2, 0.002), q2 = f.W(-w / 2, 0.002); wall('art', q2, q1, 1.93 - h / 2, 1.93 + h / 2, [1, 1, 1], BM.boards.uv('MENU' + i, 3)); });
  // the drinks stations at the line's two ends: a counter, a lit replicator alcove over it
  [-1, 1].forEach((sd) => { const th = sd * (SV.th + 0.055), r0 = G.rB(th) + 0.01, p = bmP(r0 + 0.35, th), f = frame(p[0], p[1], ryOut(th));
    f.box('wood', 0, 0.45, 0, 1.6, 0.9, 0.68, [1, 1, 1]); f.box('gloss', 0, 0.92, 0.01, 1.66, 0.04, 0.72, P.stone);
    f.box('metal', 0, 1.6, -0.25, 1.2, 1.24, 0.14, P.steel); const a1 = f.W(-0.5, -0.17), a2 = f.W(0.5, -0.17); wall('glow', a1, a2, 1.08, 2.1, G1(0.5, COOL));
    [-0.3, 0.3].forEach((x) => { f.cyl('metal', x, 0.94, 1.2, 0.05, 0.05, 0.06, P.steel, 10); });
    shade.push([p[0], p[1], 0.6, 0.6]); pool(bmP(r0 + 1.0, th), 0.012, 1.1, 0.06, COOL); });
  // the hall's name over the line
  { const th = 0, rr = SV.soffit + 0.01, w = 3.4, h = w * 112 / 1024, p1 = bmP(rr, -w / 2 / rr), p2 = bmP(rr, w / 2 / rr); wall('art', p2, p1, 2.53, 2.53 + h, [1, 1, 1], BM.boards.uv('SIGN', 2)); }

  BM.t.serve = performance.now() - t0;
  // ---- collision: the tables, the lounge's furniture, the counter's front and ends, the drinks stations ----
  tables.forEach((T) => { if (T.kind === 'round') R.obs.push({ x: T.p[0], z: T.p[1], r: 0.62 }); else { const f = frame(T.p[0], T.p[1], ryOut(T.th)); [-0.6, 0, 0.6].forEach((x) => { const q = f.W(x, 0); R.obs.push({ x: q[0], z: q[1], r: 0.62 }); }); } });
  lounge.forEach(({ p, th }) => { R.obs.push({ x: p[0], z: p[1], r: 0.42 }); const f = frame(p[0], p[1], ryOut(th)); [-1, 1].forEach((sd) => { const q = f.W(sd * 0.95, -0.45); R.obs.push({ x: q[0], z: q[1], r: 0.42 }); }); });
  for (let i = 0; i < NS; i++) { const p1 = bmP(SV.r1 + 0.05, sa + (sb - sa) * i / NS), p2 = bmP(SV.r1 + 0.05, sa + (sb - sa) * (i + 1) / NS); R.segs.push([p1[0], p1[1], p2[0], p2[1], 0.2]); }
  [sa, sb].forEach((th) => { const p1 = bmP(SV.r0, th), p2 = bmP(SV.r1, th); R.segs.push([p1[0], p1[1], p2[0], p2[1], 0.2]); });
  [-1, 1].forEach((sd) => { const th = sd * (SV.th + 0.055), p = bmP(G.rB(th) + 0.36, th); R.obs.push({ x: p[0], z: p[1], r: 0.55 }); const f = frame(p[0], p[1], ryOut(th)); [-0.55, 0.55].forEach((x) => { const q = f.W(x, 0); R.obs.push({ x: q[0], z: q[1], r: 0.4 }); }); });

  // ---- the meshes: one per material, kept out of batch.js (it would drop the vertex colours) ----
  const baked = BAKE.decks[R.n] && BAKE.decks[R.n].ok, out = [];
  Object.keys(b.B).forEach((k) => { const g = b.geo(k); let m = mats[k]; if (!g || !m) return; if (baked && m.isMeshStandardMaterial) m = bakeFor(m, 'pr');
    const o = new THREE.Mesh(g, m); o.name = 'bow mess ' + k; o.userData.noBatch = true; if (k === 'add') o.renderOrder = 2; if (k === 'glass') o.renderOrder = 1; out.push(o); });
  BM.t.mesh = performance.now() - t0; BM.ms = Math.round(performance.now() - t0); BM.counts = { tables: tables.length, seats: seats.length + lounge.length * 2, lounge: lounge.length };
  return out;
}
// a dining chair (seat towards local +z): bronze legs, an upholstered seat and back
function bmChair(b, x, y, z, ry, c) {
  const f = b.F(x, z, ry);
  [[-0.19, -0.19], [0.19, -0.19], [-0.19, 0.19], [0.19, 0.19]].forEach(([lx, lz]) => f.box('metal', lx, y + 0.22, lz, 0.028, 0.44, 0.028, BM_PAL.bronze));
  b.add('matte', b.boxG(0.46, 0.08, 0.46), f.m(0, y + 0.48, 0), c); // (plain boxes: there are two hundred of them)
  b.add('matte', b.boxG(0.44, 0.4, 0.06), f.m(0, y + 0.8, -0.22, 0, -0.12), c);
  f.box('metal', 0, y + 0.6, -0.215, 0.38, 0.02, 0.02, BM_PAL.bronze);
}
// a club chair for the window lounge (seat towards local +z)
function bmClub(b, x, y, z, ry, c) {
  const f = b.F(x, z, ry), d = (k) => [c[0] * k, c[1] * k, c[2] * k];
  b.add('matte', b.gk('club0', () => RBOX(0.82, 0.3, 0.8, 0.06)), f.m(0, y + 0.2, 0), d(0.7)); b.add('matte', b.gk('club1', () => RBOX(0.6, 0.12, 0.62, 0.05)), f.m(0, y + 0.4, 0.06), c);
  b.add('matte', b.gk('club2', () => RBOX(0.82, 0.42, 0.18, 0.07)), f.m(0, y + 0.56, -0.32, 0, -0.15), c);
  [-1, 1].forEach((sd) => b.add('matte', b.gk('club3', () => RBOX(0.13, 0.26, 0.72, 0.05)), f.m(sd * 0.35, y + 0.47, 0.02), c));
  f.box('metal', 0, y + 0.025, 0, 0.7, 0.05, 0.66, BM_PAL.bronze);
}
RK.hero['4-mess'] = bmBuild;

// ---------- each frame on Deck 4 (mess.js messFrame): the glow takes the alert's colour, red breathes ----------
const _bmC = new THREE.Color();
function bowMessFrame(t) {
  const M = BM.mats; if (!M) return; const red = state.alert === 'red', pk = red ? 0.55 + 0.45 * (0.5 + 0.5 * Math.sin(t * 2)) : 1, amb = typeof raAmb === 'function' ? raAmb() : 1;
  _bmC.setHex(ALERTS[state.alert].strip); const a = 1.5 * pk * amb; M.glow.color.setRGB(_bmC.r * a, _bmC.g * a, _bmC.b * a);
  const p = 1.35 * pk * amb; M.add.color.setRGB(_bmC.r * p, _bmC.g * p, _bmC.b * p);
}
