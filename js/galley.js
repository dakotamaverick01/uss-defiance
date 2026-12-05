// USS Santa Fe · galley.js
// The main galley (4-galley), hero room: the bow mess hall, part 2 (Nov 30). The kitchen behind the mess's serving line,
// seen through four pass windows in the wall between them (GY_OPEN, between and beside the menu boards).
// Layout in the mess's terms (bowmess.js: r out from the saucer's centre, θ round from dead ahead): the pass counter
// along the front wall, the cooks' aisle, the hot line in two island suites under one long hood, the prep islands (one at
// each end, a pot rack over each), and along the inner wall the bakery (port) and the scullery (starboard); walk-in cooler doors
// in both side walls. Bright and cool: white tile, steel, quarry-tile floor, light panels over the aisles.
// It is built the mess's way (loungeBuilder, painted vertex light, bmMats' materials, about ten draws) and plugs into
// roomkit as RK.hero['4-galley']. RK_LINK (roomkit.js) shows and builds the two rooms together, since each sees the
// other through the pass. bowmess.js's back wall uses gyRuns to open the same windows from the mess's side.
'use strict';

const GY_OPEN = [[-0.29, -0.205], [-0.125, -0.04], [0.04, 0.125], [0.205, 0.29]], GY_Y0 = 1.42, GY_Y1 = 2.4;
const gyOpenAt = (th, m) => GY_OPEN.some(([a, b]) => th > a - (m || 0) && th < b + (m || 0));
// a wall run from a to c along a segment (P2(t) is its point t along), cut where it crosses a window's edge: [[a, c, open]]
function gyRuns(P2, a, c) {
  const cut = [a, c];
  GY_OPEN.forEach((o) => o.forEach((tb) => { const f = (t) => bmTh(...P2(t)) - tb; let lo = a, hi = c, flo = f(lo); if (flo * f(hi) >= 0) return;
    for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2, fm = f(m); if (fm * flo > 0) { lo = m; flo = fm; } else hi = m; } cut.push((lo + hi) / 2); }));
  cut.sort((x, y) => x - y); const out = [];
  for (let i = 0; i + 1 < cut.length; i++) if (cut[i + 1] - cut[i] > 1e-4) out.push([cut[i], cut[i + 1], gyOpenAt(bmTh(...P2((cut[i] + cut[i + 1]) / 2)))]);
  return out;
}

const GY_PAL = { tile: [0.62, 0.62, 0.6], upper: [0.42, 0.42, 0.41], quarry: [0.2, 0.075, 0.04], steel: [0.42, 0.43, 0.44], dark: [0.03, 0.03, 0.032],
  board: [0.5, 0.36, 0.2], cream: [0.6, 0.55, 0.45], green: [0.06, 0.2, 0.04], red: [0.35, 0.05, 0.02], orange: [0.5, 0.18, 0.02], paper: [0.8, 0.78, 0.72] };

function gyBuild(R, Bk, M) {
  const t0 = performance.now(), H = STD.room.h, P = GY_PAL, mats = bmMats(), A = loungeAtlas(), b = loungeBuilder(), { C, M: Mx, add, wall } = b;
  const Q = rkClean(R.s.poly.map(RK_W)), G = bmGeo(Q), th0 = G.th0, dW = R.dW, nearDoor = (p, d) => Math.hypot(p[0] - dW[0], p[1] - dW[1]) < d;
  const bk = (k) => b.B[k] || (b.B[k] = { p: [], n: [], c: [], u: [] }), COOL = [0.85, 0.93, 1], AMBER = [1, 0.62, 0.28];
  const ryOut = (th) => Math.PI - th, ryIn = (th) => -th, F = (r, th, ry) => { const p = bmP(r, th); return b.frame(p[0], p[1], ry === undefined ? ryOut(th) : ry); };
  { const tmp = new Map(); rkWalls(R, tmp, M.live); tmp.forEach((D, k) => { if (k !== M.live) Bk.set(k, D); }); } // the kit's collision and door frame; we draw the faces
  const rF0 = G.rF(0), rB0 = G.rB(0); // the front wall (the pass) and the inner wall, dead ahead
  // a surface over the room in (θ, r), as bowmess surf: flat at y, colour per node
  const surf = (k, ta, tb, nt, ra, rb, nr, y, up, col) => { const D = bk(k), N = [], ny = up ? 1 : -1;
    for (let i = 0; i <= nt; i++) { const th = ta + (tb - ta) * i / nt, a = ra(th), c = rb(th), row = []; for (let j = 0; j <= nr; j++) { const r = a + (c - a) * j / nr, p = bmP(r, th); row.push({ p, c: col(p[0], p[1], r, th) }); } N.push(row); }
    const put = (q) => { D.p.push(q.p[0], y, q.p[1]); D.n.push(0, ny, 0); D.c.push(...q.c); D.u.push(0, 0); };
    for (let i = 0; i < nt; i++) for (let j = 0; j < nr; j++) { const a = N[i][j], b2 = N[i + 1][j], c = N[i + 1][j + 1], d = N[i][j + 1], cr = (b2.p[1] - a.p[1]) * (d.p[0] - a.p[0]) - (b2.p[0] - a.p[0]) * (d.p[1] - a.p[1]);
      if ((cr > 0) === up) { put(a); put(b2); put(c); put(a); put(c); put(d); } else { put(a); put(d); put(c); put(a); put(c); put(b2); } } };
  const arcWall = (k, r, ta, tb, nt, y0, y1, faceIn, c) => { for (let i = 0; i < nt; i++) { const t1 = ta + (tb - ta) * i / nt, t2 = ta + (tb - ta) * (i + 1) / nt, p1 = bmP(r, t1), p2 = bmP(r, t2); faceIn ? wall(k, p1, p2, y0, y1, c) : wall(k, p2, p1, y0, y1, c); } };
  const pool = (p, y, rad, k, tint) => { const D = bk('add'), uv = A.uv('POOL', 3), c = (tint || COOL).map((q) => q * k);
    [[-1, -1, 0, 0], [1, -1, 1, 0], [1, 1, 1, 1], [-1, -1, 0, 0], [1, 1, 1, 1], [-1, 1, 0, 1]].forEach(([sx, sz, u, v]) => { D.p.push(p[0] + sx * rad, y, p[1] + sz * rad); D.n.push(0, 1, 0); D.c.push(...c); D.u.push(uv[0] + (uv[2] - uv[0]) * u, uv[1] + (uv[3] - uv[1]) * v); }); };
  const seg = (p1, p2) => R.segs.push([p1[0], p1[1], p2[0], p2[1], 0.15]);
  const arcSegs = (r, ta, tb, n) => { for (let i = 0; i < n; i++) seg(bmP(r, ta + (tb - ta) * i / n), bmP(r, ta + (tb - ta) * (i + 1) / n)); };
  const blockRT = (ra, rb, ta, tb) => { arcSegs(ra, ta, tb, 8); arcSegs(rb, ta, tb, 8); seg(bmP(ra, ta), bmP(rb, ta)); seg(bmP(ra, tb), bmP(rb, tb)); };

  // ---- the floor (quarry tile, darker at the walls and under the line) and the ceiling ----
  const NT = 64, wallK = (r, th) => { const de = Math.min(r - G.rB(th), G.rF(th) - r, (th0 - Math.abs(th)) * r); return 0.6 + 0.4 * Math.min(1, Math.max(0, de) / 0.8); };
  surf('gloss', -th0, th0, NT, (th) => G.rB(th) + 0.01, (th) => G.rF(th) - 0.01, 10, 0.004, true, (x, z, r, th) => C(P.quarry, wallK(r, th) * (0.9 + 0.1 * ((Math.floor(r / 0.3) + Math.floor(th * r / 0.3)) & 1))));
  surf('matte', -th0, th0, NT, (th) => G.rB(th) + 0.01, (th) => G.rF(th) - 0.01, 6, H, false, (x, z, r, th) => C(P.upper, wallK(r, th)));

  // ---- the walls: tile to 2.1 m over a steel cove, painted above; the front wall open at the pass windows ----
  let ar = 0; Q.forEach((p, i) => { const q = Q[(i + 1) % Q.length]; ar += p[0] * q[1] - q[0] * p[1]; });
  Q.forEach((Ap, i) => { const Bp = Q[(i + 1) % Q.length], d = [Bp[0] - Ap[0], Bp[1] - Ap[1]], L = Math.hypot(...d); if (L < 1e-3) return;
    const u = [d[0] / L, d[1] / L], nI = ar > 0 ? [-u[1], u[0]] : [u[1], -u[0]], P2 = (t) => [Ap[0] + u[0] * t, Ap[1] + u[1] * t];
    const wq = (k, a, c, y0, y1, col) => { const p1 = P2(a), p2 = P2(c); (-(p2[1] - p1[1]) * nI[0] + (p2[0] - p1[0]) * nI[1]) > 0 ? wall(k, p1, p2, y0, y1, col) : wall(k, p2, p1, y0, y1, col); };
    const ax = Ap[0] - dW[0], az = Ap[1] - dW[1], bb = u[0] * ax + u[1] * az, perp = Math.abs(u[0] * az - u[1] * ax); let h0 = null, h1 = null;
    if (perp < 0.25) { const cc = ax * ax + az * az - 0.36, disc = bb * bb - cc; if (disc > 0) { h0 = Math.max(0, -bb - Math.sqrt(disc)); h1 = Math.min(L, -bb + Math.sqrt(disc)); if (h1 - h0 < 0.02) h0 = h1 = null; } }
    if (h0 !== null) wq('matte', h0, h1, STD.door.h, H, P.upper);
    const runs = h0 === null ? [[0, L]] : [[0, h0], [h1, L]].filter(([a, c]) => c - a > 0.005), front = bmR(...P2(L / 2)) > rF0 - 0.3;
    runs.forEach(([a0, c0]) => (front ? gyRuns(P2, a0, c0) : [[a0, c0, false]]).forEach(([a, c, open]) => {
      wq('metal', a, c, 0, 0.14, C(P.steel, 0.5));
      if (open) { wq('gloss', a, c, 0.14, GY_Y0, P.tile); wq('matte', a, c, GY_Y1, H, P.upper); return; }
      wq('gloss', a, c, 0.14, 2.1, P.tile); wq('metal', a, c, 2.1, 2.14, P.steel); wq('matte', a, c, 2.14, H, P.upper); })); });

  // ---- the pass: sills, heads and jambs through the wall, heat lamps, the counter and the ticket rail ----
  const rW = 37.72; // the wall's middle (the mess's back wall face is just beyond it)
  GY_OPEN.forEach(([ta, tb]) => { const tm = (ta + tb) / 2, w = (tb - ta) * rW, f = F(rW, tm);
    f.box('metal', 0, GY_Y0 + 0.015, 0, w, 0.03, 0.56, P.steel); f.box('matte', 0, GY_Y1 + 0.03, 0, w, 0.06, 0.48, P.upper);
    [ta, tb].forEach((t) => F(rW, t).box('metal', 0, (GY_Y0 + GY_Y1) / 2, 0, 0.05, GY_Y1 - GY_Y0, 0.5, P.steel));
    for (let t = ta + 0.012; t < tb - 0.008; t += 0.022) { const q = bmP(rW, t); b.cyl('metal', q[0], GY_Y1 - 0.08, GY_Y1, q[1], 0.06, 0.045, C(P.dark, 2), 10);
      add('glow', new THREE.CircleGeometry(0.04, 10), Mx(q[0], GY_Y1 - 0.082, q[1], 0, Math.PI / 2), AMBER.map((v) => v * 0.9)); pool(q, GY_Y0 + 0.032, 0.26, 0.05, AMBER);
      if (Math.sin(t * 977) > -0.2) { const g = F(rW + 0.08, t); g.cyl('matte', 0, GY_Y0 + 0.03, GY_Y0 + 0.045, 0, 0.13, 0.11, P.paper, 16); g.cyl('matte', 0, GY_Y0 + 0.045, GY_Y0 + 0.07, 0, 0.07, 0.08, [P.red, P.green, P.orange, P.cream][Math.floor(Math.abs(Math.sin(t * 331)) * 4)], 10); } } });
  const pr0 = rF0 - 0.75, pt = 0.305; // the counter on the galley side, under the windows
  arcWall('metal', pr0, -pt, pt, 30, 0, 0.9, true, C(P.steel, 0.8)); surf('metal', -pt, pt, 30, () => pr0 - 0.04, () => rF0 - 0.02, 1, 0.92, true, () => P.steel);
  arcWall('metal', pr0 - 0.04, -pt, pt, 30, 0.88, 0.92, true, P.steel); [-pt, pt].forEach((t) => { const f = F((pr0 + rF0) / 2, t, ryIn(t) + Math.PI / 2); f.box('metal', 0, 0.45, 0, 0.75, 0.9, 0.03, C(P.steel, 0.7)); });
  for (let t = -pt + 0.03; t < pt; t += 0.06) { const f = F(pr0 + 0.01, t, ryIn(t)); f.box('metal', 0, 0.45, 0, 0.5, 0.8, 0.012, C(P.steel, 0.9)); f.box('metal', 0, 0.78, 0.02, 0.3, 0.02, 0.02, P.steel); } // drawer and door fronts
  { const rr = pr0 + 0.1; for (let i = 0; i < 30; i++) { const t1 = -pt + 0.02 + (2 * pt - 0.04) * i / 30, t2 = t1 + (2 * pt - 0.04) / 30, p1 = bmP(rr, t1), p2 = bmP(rr, t2), L = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
      add('metal', new THREE.CylinderGeometry(0.012, 0.012, L, 6), Mx((p1[0] + p2[0]) / 2, 1.75, (p1[1] + p2[1]) / 2, ryOut((t1 + t2) / 2), 0, Math.PI / 2), P.steel); }
    for (let t = -pt + 0.04; t < pt - 0.03; t += 0.017) if (Math.sin(t * 541) > 0.1) F(rr, t, ryIn(t)).box('matte', 0, 1.66, 0, 0.09, 0.16, 0.004, P.paper); } // the tickets
  arcSegs(pr0 - 0.05, -pt, pt, 16); seg(bmP(pr0, -pt), bmP(rF0, -pt)); seg(bmP(pr0, pt), bmP(rF0, pt));

  // ---- the hot line: two island suites back to back with the cooks' aisle, under one hood ----
  const HL = { r0: 34.4, r1: 35.6, ta: 0.03, tb: 0.27 }, rH = (HL.r0 + HL.r1) / 2, kinds = ['range', 'griddle', 'fryer', 'range', 'oven', 'chargrill', 'range', 'steam'];
  [-1, 1].forEach((sd) => { const ta = sd < 0 ? -HL.tb : HL.ta, tb = sd < 0 ? -HL.ta : HL.tb, n = Math.max(1, Math.round((tb - ta) * rH / 0.9)), dt = (tb - ta) / n;
    for (let i = 0; i < n; i++) { const t = ta + dt * (i + 0.5), w = dt * rH - 0.02, kind = kinds[(i + (sd < 0 ? 0 : 3)) % kinds.length], f = F(rH, t), d = HL.r1 - HL.r0, q = bmP(rH, t); R.obs.push({ x: q[0], z: q[1], r: 0.45 });
      f.box('metal', 0, 0.43, 0, w, 0.86, d, C(P.steel, 0.85)); f.box('metal', 0, 0.875, 0, w + 0.01, 0.03, d + 0.02, P.steel);
      [-1, 1].forEach((fc) => { f.box('metal', 0, 0.42, fc * (d / 2 + 0.005), w - 0.08, 0.5, 0.01, C(P.steel, 0.7)); f.box('metal', 0, 0.7, fc * (d / 2 + 0.03), w - 0.2, 0.02, 0.02, P.steel);
        for (let k = 0; k < 3; k++) f.cyl('matte', (k - 1) * w * 0.28, 0.79, 0.81, fc * (d / 2 + 0.02), 0.022, 0.022, P.dark, 8); });
      if (kind === 'range') [[-0.22, -0.28], [0.22, -0.28], [-0.22, 0.28], [0.22, 0.28]].forEach(([x, z]) => { f.cyl('matte', x * w / 0.9, 0.89, 0.9, z, 0.15, 0.15, P.dark, 14); f.cyl('glow', x * w / 0.9, 0.9, 0.905, z, 0.07, 0.07, [0.15, 0.25, 0.9], 12);
        if ((x + z + i) % 2 === 0) { f.cyl('metal', x * w / 0.9, 0.905, 1.06, z, 0.13, 0.12, P.steel, 14); } });
      if (kind === 'griddle' || kind === 'chargrill') { f.box('matte', 0, 0.895, 0, w - 0.1, 0.02, d - 0.2, P.dark); if (kind === 'chargrill') for (let k = -4; k <= 4; k++) f.box('glow', 0, 0.9, k * 0.1, w - 0.12, 0.004, 0.012, AMBER.map((v) => v * 0.5)); }
      if (kind === 'fryer') [-1, 1].forEach((x) => { f.box('matte', x * w * 0.22, 0.89, 0, w * 0.36, 0.01, d - 0.3, [0.25, 0.16, 0.04]); f.box('metal', x * w * 0.22, 0.97, -0.1, w * 0.3, 0.12, 0.3, C(P.steel, 0.7)); });
      if (kind === 'oven' || kind === 'steam') { f.box('metal', 0, 1.2, 0, w - 0.06, 0.6, d - 0.3, C(P.steel, 0.9)); [-1, 1].forEach((fc) => f.box('glow', 0, 1.22, fc * (d / 2 - 0.14), w * 0.6, 0.3, 0.01, kind === 'oven' ? AMBER.map((v) => v * 0.6) : [0.3, 0.4, 0.5])); } }
    blockRT(HL.r0 - 0.03, HL.r1 + 0.03, ta, tb);
    // the hood: a steel canopy with lit filters, a duct up into the ceiling
    surf('metal', ta - 0.008, tb + 0.008, 12, () => HL.r0 - 0.35, () => HL.r1 + 0.35, 2, 2.15, false, () => C(P.steel, 0.55));
    surf('glow', ta, tb, 12, () => HL.r0 - 0.25, () => HL.r0 - 0.15, 1, 2.148, false, () => COOL.map((v) => v * 0.7)); surf('glow', ta, tb, 12, () => HL.r1 + 0.15, () => HL.r1 + 0.25, 1, 2.148, false, () => COOL.map((v) => v * 0.7));
    arcWall('metal', HL.r0 - 0.35, ta - 0.008, tb + 0.008, 12, 2.15, 2.6, true, P.steel); arcWall('metal', HL.r1 + 0.35, ta - 0.008, tb + 0.008, 12, 2.15, 2.6, false, P.steel);
    [ta - 0.008, tb + 0.008].forEach((t) => F(rH, t, ryIn(t) + Math.PI / 2).box('metal', 0, 2.375, 0, HL.r1 - HL.r0 + 0.7, 0.45, 0.01, P.steel));
    F(rH, (ta + tb) / 2).box('metal', 0, (2.6 + H) / 2, 0, 0.9, H - 2.6, 0.7, C(P.steel, 0.6));
    for (let t = ta + 0.02; t < tb; t += 0.045) [HL.r0 - 0.6, HL.r1 + 0.6].forEach((r) => pool(bmP(r, t), 0.012, 0.8, 0.035)); });

  // ---- the prep islands, a pot rack over each ----
  // (the room is only ~5 m deep, so they stand radially in the two ends, beyond the hot line)
  [-1, 1].forEach((sd, ii) => { const rc = rH, Li = 2.2, tm = sd * (HL.tb + 1.15 / rc); if (Math.abs(tm) + 1.0 / rc > th0) return; const w = Li, f = F(rc, tm, ryOut(tm) + Math.PI / 2);
    f.box('metal', 0, 0.9, 0, w, 0.04, 0.9, P.steel); f.box('metal', 0, 0.25, 0, w - 0.1, 0.02, 0.8, C(P.steel, 0.7));
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => f.cyl('metal', sx * (w / 2 - 0.05), 0, 0.88, sz * 0.4, 0.02, 0.02, P.steel, 8));
    for (let x = -w / 2 + 0.5; x < w / 2 - 0.3; x += 0.9) { f.box('matte', x, 0.93, -0.15, 0.5, 0.025, 0.33, P.board); f.box('matte', x + 0.05, 0.96, 0.22, 0.35, 0.05, 0.25, [P.green, P.orange, P.red, P.cream][(ii + Math.round(x * 3)) & 3]); }
    for (let x = -w / 2 + 0.3; x < w / 2 - 0.2; x += 0.75) f.box('matte', x, 0.29, 0, 0.5, 0.06, 0.6, P.cream); // stacked tubs underneath
    f.box('metal', 0, 2.05, 0, w - 0.2, 0.03, 0.05, P.steel); [-1, 1].forEach((sx) => f.cyl('metal', sx * (w / 2 - 0.15), 2.05, H, 0, 0.012, 0.012, P.steel, 6));
    for (let x = -w / 2 + 0.35; x < w / 2 - 0.3; x += 0.32) { f.cyl('metal', x, 1.82, 2.04, 0, 0.004, 0.004, P.steel, 4); f.cyl('metal', x, 1.62, 1.8, 0, 0.11 + 0.04 * Math.sin(x * 9), 0.1, C(P.steel, 1.1), 12); }
    blockRT(rc - Li / 2, rc + Li / 2, tm - 0.47 / rc, tm + 0.47 / rc); [-0.6, 0.6].forEach((o) => { const q = bmP(rc + o, tm); R.obs.push({ x: q[0], z: q[1], r: 0.45 }); }); pool(bmP(rc, tm), 0.012, 1.4, 0.04); });

  // ---- along the inner wall: the bakery (port) and the scullery (starboard) ----
  const rI = (th) => G.rB(th) + 0.02, place = (th, dep, fn) => { const r = rI(th) + dep / 2; if (nearDoor(bmP(r, th), 1.9)) return; fn(F(r, th), r); R.obs.push({ x: bmP(r, th)[0], z: bmP(r, th)[1], r: Math.min(0.45, dep / 2) }); blockRT(rI(th), rI(th) + dep + 0.05, th - 0.5 / r, th + 0.5 / r); };
  const bakery = [['oven', 1.0], ['oven', 1.0], ['proof', 0.8], ['mixer', 0.8], ['rack', 0.7], ['bench', 0.9], ['rack', 0.7]], scull = [['dish', 1.0], ['sink', 0.8], ['sink', 0.8], ['plates', 0.6], ['plates', 0.6], ['bench', 0.9], ['rack', 0.7]];
  [[bakery, -1], [scull, 1]].forEach(([list, sd]) => list.forEach(([kind, dep], i) => { const th = sd * (0.05 + i * 0.044); if (Math.abs(th) > th0 - 0.03) return;
    place(th, dep, (f) => { const w = 0.95;
      if (kind === 'oven') { f.box('metal', 0, 0.3, 0, w, 0.6, dep, C(P.steel, 0.6)); for (let k = 0; k < 3; k++) { const y = 0.75 + k * 0.42; f.box('metal', 0, y, 0, w, 0.4, dep, C(P.steel, 0.85)); f.box('glow', 0, y, dep / 2 + 0.003, w * 0.7, 0.12, 0.004, AMBER.map((v) => v * 0.7)); f.box('metal', 0, y + 0.13, dep / 2 + 0.03, w * 0.6, 0.025, 0.025, P.steel); } }
      if (kind === 'proof') { f.box('metal', 0, 0.95, 0, w, 1.9, dep, C(P.steel, 0.9)); f.box('glass', 0, 1.05, dep / 2 + 0.004, w * 0.75, 1.4, 0.005, [1, 1, 1]); for (let y = 0.5; y < 1.7; y += 0.18) f.box('matte', 0, y, 0, w * 0.7, 0.04, dep * 0.7, P.cream); }
      if (kind === 'mixer') { f.box('metal', 0, 0.45, -0.15, 0.5, 0.9, 0.4, C(P.steel, 0.8)); f.box('metal', 0, 1.25, -0.1, 0.4, 0.3, 0.55, C(P.steel, 0.8)); f.cyl('metal', 0, 0.55, 1.0, 0.18, 0.28, 0.24, P.steel, 16); f.cyl('matte', 0, 0.98, 1.0, 0.18, 0.25, 0.25, P.cream, 16); }
      if (kind === 'rack' || kind === 'plates') { [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => f.cyl('metal', sx * 0.3, 0.05, 1.75, sz * (dep / 2 - 0.05), 0.012, 0.012, P.steel, 6));
        for (let y = 0.25; y < 1.7; y += kind === 'rack' ? 0.12 : 0.3) { f.box('metal', 0, y, 0, 0.6, 0.01, dep - 0.1, P.steel); if (kind === 'rack' && Math.sin(y * 31 + i) > -0.3) f.box('matte', 0, y + 0.03, 0, 0.5, 0.04, dep - 0.2, [0.45, 0.26, 0.1]);
          if (kind === 'plates') for (let x = -0.24; x < 0.25; x += 0.024) f.cyl('matte', x, y + 0.13, y + 0.135, 0, 0.12, 0.12, P.paper, 12); } }
      if (kind === 'bench') { f.box('metal', 0, 0.9, 0, w, 0.04, dep, P.steel); f.box('metal', 0, 0.3, 0, w - 0.1, 0.02, dep - 0.1, C(P.steel, 0.7)); f.box('gloss', 0, 0.93, 0, w * 0.7, 0.02, dep * 0.6, sd < 0 ? [0.5, 0.45, 0.35] : P.steel);
        f.box('metal', 0, 1.6, -dep / 2 + 0.15, w, 0.03, 0.3, P.steel); for (let x = -0.35; x < 0.4; x += 0.23) f.cyl('matte', x, 1.62, 1.8, -dep / 2 + 0.15, 0.08, 0.08, [P.cream, P.paper, P.orange][Math.abs(Math.round(x * 10)) % 3], 10); }
      if (kind === 'dish') { f.box('metal', 0, 0.45, 0, w, 0.9, dep, C(P.steel, 0.85)); f.box('metal', 0, 1.35, 0, w, 0.9, dep * 0.8, C(P.steel, 0.95)); f.box('glow', 0.3, 1.5, dep * 0.4 + 0.004, 0.12, 0.06, 0.004, [0.2, 0.9, 0.3]); f.box('metal', 0, 1.0, dep * 0.4, w * 0.8, 0.02, 0.02, P.steel); }
      if (kind === 'sink') { f.box('metal', 0, 0.45, 0, w, 0.9, dep, C(P.steel, 0.85)); f.box('matte', 0, 0.905, 0.03, w * 0.75, 0.01, dep * 0.6, C(P.steel, 0.35)); f.box('metal', 0, 1.0, -dep / 2 + 0.05, w, 0.2, 0.06, P.steel);
        f.cyl('metal', 0, 0.9, 1.35, -dep / 2 + 0.12, 0.015, 0.015, P.steel, 8); f.box('metal', 0, 1.35, -dep / 2 + 0.25, 0.03, 0.03, 0.28, P.steel); f.cyl('metal', 0, 1.15, 1.35, -dep / 2 + 0.38, 0.01, 0.01, P.steel, 6); }
    }); }));

  // ---- the walk-in cooler doors, one in each side wall, and the light panels over the aisles ----
  [-1, 1].forEach((sd) => { const r = Math.max(rB0 + 0.9, HL.r0 - 0.3), t = sd * (th0 - 0.005), n = [-sd * Math.cos(t), -sd * Math.sin(t)], p = bmP(r, t), f = b.frame(p[0] + n[0] * 0.02, p[1] + n[1] * 0.02, Math.atan2(n[0], n[1]));
    f.box('metal', 0, 1.05, 0, 1.2, 2.1, 0.06, [0.55, 0.57, 0.6]); f.box('metal', 0, 2.16, 0.02, 1.3, 0.1, 0.08, P.steel); f.box('metal', 0.42, 1.05, 0.06, 0.06, 0.36, 0.06, P.dark);
    f.box('glow', -0.3, 1.8, 0.035, 0.3, 0.08, 0.004, [0.3, 0.6, 1]); f.box('glass', 0, 1.5, 0.035, 0.3, 0.3, 0.004, [1, 1, 1]); });
  [rF0 - 1.4, (rB0 + HL.r0) / 2].forEach((r) => { for (let t = -th0 + 0.04; t < th0 - 0.03; t += 0.075) {
    const f = F(r, t); f.box('matte', 0, H - 0.02, 0, 1.3, 0.04, 0.5, C(P.upper, 0.8)); f.box('glow', 0, H - 0.045, 0, 1.2, 0.01, 0.4, COOL); pool(bmP(r, t), 0.012, 1.3, 0.03); } });

  // ---- the meshes: one per material, as the mess ----
  const baked = BAKE.decks[R.n] && BAKE.decks[R.n].ok, out = [];
  Object.keys(b.B).forEach((k) => { const g = b.geo(k); let m = mats[k]; if (!g || !m) return; if (baked && m.isMeshStandardMaterial) m = bakeFor(m, 'pr');
    const o = new THREE.Mesh(g, m); o.name = 'galley ' + k; o.userData.noBatch = true; if (k === 'add') o.renderOrder = 2; if (k === 'glass') o.renderOrder = 1; out.push(o); });
  GY.ms = Math.round(performance.now() - t0); return out;
}
const GY = { ms: 0 };
RK.hero['4-galley'] = gyBuild;
