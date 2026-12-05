// USS Santa Fe · arbor.js
// The arboretum (4-arbor), hero room, part 1 (Dec 2). Designer's picks (Nov 30): a Japanese garden (raked gravel, maples,
// stone lanterns, calm), a simulated daylight sky overhead, a loop path round a pond with a small bridge and benches.
// Part 2 adds the life: moving water, swaying leaves, birdsong.
// The room is the plan's box, about 12 x 23 m (x -23.8..-11.5, z -11.8..11 in the world), door in the east wall. Built
// the galley's way (loungeBuilder, painted vertex light, bmMats' materials, one mesh per material) and plugged into
// roomkit as RK.hero['4-arbor'], so it builds as you come near and shows while its door is open or you're inside.
// Layout: the pond in the middle (an ellipse), the stepping-stone loop round it, a short path in from the door, a low
// wooden bridge across the pond's waist, three benches facing the water, maples and lanterns in the raked gravel, moss
// and rocks; the walls are pale plaster behind a wooden screen of lit paper panels; the ceiling is the sky.
'use strict';

const AR = { ms: 0, c: [-17.65, -0.4], pond: [2.5, 4.4], loop: [4.0, 7.2], lw: 1.1 };
const AR_PAL = { gravel: [0.40, 0.39, 0.36], rake: [0.29, 0.285, 0.26], moss: [0.13, 0.2, 0.06], stone: [0.24, 0.235, 0.22], dark: [0.05, 0.05, 0.05],
  water: [0.03, 0.08, 0.09], bed: [0.06, 0.07, 0.05], wood: [0.42, 0.26, 0.13], cedar: [0.3, 0.16, 0.08], plaster: [0.66, 0.62, 0.55], paper: [0.95, 0.88, 0.72],
  bark: [0.16, 0.1, 0.07], red: [0.55, 0.07, 0.03], scarlet: [0.7, 0.14, 0.04], amber: [0.75, 0.33, 0.05], green: [0.18, 0.32, 0.06] };

// the sky: a layered daylight gradient with sunlit clouds, cirrus wisps, and a warm solar halo (drawn once)
function arSky() {
  if (AR.sky) return AR.sky;
  const c = cnv(1024, 512), g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 512);
  gr.addColorStop(0, '#5d92ca'); gr.addColorStop(0.52, '#9ec4e6'); gr.addColorStop(1, '#e3edf4'); g.fillStyle = gr; g.fillRect(0, 0, 1024, 512);
  const r = mulberry(41);
  // high sunlit cirrus wisps
  for (let i = 0; i < 14; i++) {
    const x = r() * 1024, y = 30 + r() * 430, len = 140 + r() * 240;
    const wg = g.createLinearGradient(x, y, x + len, y + 14);
    wg.addColorStop(0, 'rgba(255,255,255,0)'); wg.addColorStop(0.5, 'rgba(255,252,246,0.22)'); wg.addColorStop(1, 'rgba(255,255,255,0)');
    g.strokeStyle = wg; g.lineWidth = 6 + r() * 10; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + len * 0.5, y - 14 + r() * 28, x + len, y + 8); g.stroke();
  }
  // layered sunlit cumulus puffs: cool undersides + bright sunlit crests
  for (let i = 0; i < 28; i++) { const x = r() * 1024, y = 40 + r() * 420, w = 90 + r() * 220, h = 18 + r() * 34;
    for (let k = 0; k < 8; k++) { const gx = x + (r() - 0.5) * w, gy = y + (r() - 0.5) * h, rr = 22 + r() * 42;
      const ug = g.createRadialGradient(gx, gy + 8, 0, gx, gy + 8, rr);
      ug.addColorStop(0, 'rgba(138,166,198,0.18)'); ug.addColorStop(1, 'rgba(138,166,198,0)'); g.fillStyle = ug; g.fillRect(gx - rr, gy + 8 - rr, rr * 2, rr * 2);
      const rg = g.createRadialGradient(gx + 4, gy - 4, 0, gx, gy, rr);
      rg.addColorStop(0, 'rgba(255,253,248,0.38)'); rg.addColorStop(1, 'rgba(255,253,248,0)'); g.fillStyle = rg; g.fillRect(gx - rr, gy - rr, rr * 2, rr * 2); } }
  // warm golden sun halo in one corner
  const sg = g.createRadialGradient(860, 90, 0, 860, 90, 340);
  sg.addColorStop(0, 'rgba(255,248,224,0.88)'); sg.addColorStop(0.32, 'rgba(255,238,196,0.42)'); sg.addColorStop(1, 'rgba(255,238,196,0)');
  g.fillStyle = sg; g.fillRect(0, 0, 1024, 512);
  AR.sky = new THREE.MeshBasicMaterial({ map: tex(c), toneMapped: false }); return AR.sky;
}

// the maples' crowns: their painted colours as they are (no extra light), each vertex moved by a slow air flow that grows
// with height above the trunk (the time is corrkit.js's CK_T, set each frame in render.js)
function arLeafMat() {
  if (AR.leaf) return AR.leaf;
  const m = new THREE.MeshBasicMaterial({ vertexColors: true }); m.name = 'arboretum leaves';
  m.onBeforeCompile = (sh) => { sh.uniforms.uT = CK_T; sh.vertexShader = 'uniform float uT;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      float aw = clamp(position.y - 1.35, 0.0, 1.2), ph = position.x * 0.9 + position.z * 0.7;
      transformed.x += (sin(uT * 1.1 + ph) * 0.6 + sin(uT * 2.7 + ph * 2.3) * 0.25) * 0.045 * aw;
      transformed.z += (cos(uT * 0.9 + ph * 1.3) * 0.6 + sin(uT * 2.3 + ph * 1.7) * 0.25) * 0.04 * aw;
      transformed.y += sin(uT * 1.9 + ph * 3.1) * 0.012 * aw;`); };
  m.customProgramCacheKey = () => 'arleaf1'; return (AR.leaf = m);
}
// the pond's surface: dark water with 4 animated swimming Koi fish, spreading ripples, and a slow moving sky glint
function arWaterMat() {
  if (AR.water) return AR.water;
  AR.water = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, uniforms: { uT: CK_T },
    vertexShader: 'varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform float uT; varying vec3 vW;
      float h(float n) { return fract(sin(n) * 43758.5453); }
      void main() { vec2 p = vW.xz; vec2 pc = vec2(${AR.c[0].toFixed(2)}, ${AR.c[1].toFixed(2)}); float a = 0.0;
        for (int i = 0; i < 5; i++) { float fi = float(i), per = 3.0 + fi * 0.9, t = uT + fi * 1.37, k = floor(t / per), f = fract(t / per);
          vec2 c = pc + (vec2(h(k * 7.1 + fi), h(k * 3.7 + fi * 5.0)) - 0.5) * vec2(3.4, 6.4);
          float d = length(p - c), r = f * 1.3; a += smoothstep(0.05, 0.0, abs(d - r)) * (1.0 - f) * 0.5 + smoothstep(0.05, 0.0, abs(d - r * 0.6)) * (1.0 - f) * 0.25; }
        float gl = pow(max(0.0, sin(p.x * 3.1 + uT * 0.7) * sin(p.y * 2.3 - uT * 0.5)), 6.0) * 0.18;
        vec3 col = vec3(0.55, 0.7, 0.75) * (a * 0.35 + gl);
        // 4 swimming Koi fish gliding gently beneath the surface with undulating tails (zero extra geometry)
        for (int i = 0; i < 4; i++) {
          float fi = float(i), spd = 0.24 + fi * 0.045, ang = uT * spd * (mod(fi, 2.0) < 0.5 ? 1.0 : -1.0) + fi * 1.65;
          vec2 rad = vec2(1.15 + 0.38 * sin(fi * 2.1), 2.1 + 0.85 * cos(fi * 1.7));
          vec2 fc = pc + vec2(cos(ang) * rad.x + 0.28 * sin(ang * 2.0), sin(ang) * rad.y);
          vec2 vel = vec2(-sin(ang) * rad.x + 0.56 * cos(ang * 2.0), cos(ang) * rad.y) * (mod(fi, 2.0) < 0.5 ? 1.0 : -1.0);
          vec2 fwd = normalize(vel), side = vec2(-fwd.y, fwd.x);
          vec2 rel = p - fc;
          float along = dot(rel, fwd), across = dot(rel, side);
          float wag = sin(uT * 5.4 + fi * 2.1 - along * 11.0) * 0.026 * (1.0 - smoothstep(-0.22, 0.04, along));
          float ac = across + wag;
          float bodyW = 0.056 * smoothstep(-0.22, 0.02, along) * (1.0 - smoothstep(0.04, 0.16, along));
          float body = (1.0 - smoothstep(max(0.0, bodyW - 0.012), bodyW + 0.012, abs(ac))) * step(-0.22, along) * step(along, 0.16);
          float tailW = 0.036 * (1.0 - smoothstep(-0.26, -0.15, along));
          float tail = (1.0 - smoothstep(max(0.0, tailW - 0.01), tailW + 0.01, abs(ac))) * step(-0.27, along) * step(along, -0.15);
          float fish = max(body, tail * 0.72);
          if (fish > 0.01) {
            float spot = step(0.15, sin(along * 26.0 + fi * 3.0) * cos(ac * 30.0));
            vec3 kcol = mod(fi, 2.0) < 0.5 ? mix(vec3(0.96, 0.44, 0.08), vec3(0.95, 0.84, 0.58), spot * 0.45) : mix(vec3(0.92, 0.88, 0.82), vec3(0.96, 0.22, 0.08), spot * 0.85);
            col += kcol * fish * 0.56;
          }
        }
        gl_FragColor = vec4(col, 1.0); }` });
  return AR.water;
}
function arBuild(R, Bk, M) {
  const t0 = performance.now(), H = STD.room.h, P = AR_PAL, mats = bmMats(), b = loungeBuilder(), { C, M: Mx, add, box, cyl, wall, grid } = b;
  const [cx, cz] = AR.c, [pa, pb] = AR.pond, [la, lb] = AR.loop, bb = R.bb, x0 = bb[0], x1 = bb[1], z0 = bb[2], z1 = bb[3], dW = R.dW, rng = mulberry(77);
  const seg = (a, c) => R.segs.push([a[0], a[1], c[0], c[1], 0.12]), ob = (x, z, r) => R.obs.push({ x, z, r });
  { const tmp = new Map(); rkWalls(R, tmp, M.live); tmp.forEach((D, k) => { if (k !== M.live) Bk.set(k, D); }); } // the kit's collision and door frame; the faces are ours
  // the light: daylight from the sky, a touch brighter in the middle, darker into the corners (painted into the colours)
  const sun = (x, z) => { const d = Math.max(Math.abs(x - cx) / ((x1 - x0) / 2), Math.abs(z - cz) / ((z1 - z0) / 2)); return 1.12 - 0.3 * d * d; };
  const lit = (c, x, z, k) => C(c, sun(x, z) * (k || 1));
  const ell = (x, z, a, c) => ((x - cx) / a) ** 2 + ((z - cz) / c) ** 2; // < 1 inside an ellipse round the centre
  // the path in: from the door west to the loop
  const inPath = (x, z) => { const e = ell(x, z, la, lb), ein = ell(x, z, la - AR.lw, lb - AR.lw); return (e < 1 && ein > 1) || (Math.abs(z - dW[1]) < AR.lw / 2 && x > cx + la - 0.6 && x < dW[0]); };

  // ---- the floor: raked gravel (lines that follow the pond), moss under the trees, dark water in the pond ----
  { const D = b.B.matte || (b.B.matte = { p: [], n: [], c: [], u: [] }), S = 0.25, nx = Math.ceil((x1 - x0) / S), nz = Math.ceil((z1 - z0) / S);
    const col = (x, z) => { const e = ell(x, z, pa, pb); if (e < 1.12) return C(P.stone, sun(x, z) * 0.9); if (inPath(x, z)) return lit(P.gravel, x, z, 0.82);
      const rake = Math.sin(Math.sqrt(e) * 46) > 0.55; let c = rake ? P.rake : P.gravel; if (Math.sin(x * 2.9 + z * 1.7) + Math.sin(z * 2.3 - x * 1.1) > 1.65) c = P.moss; return lit(c, x, z); };
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const ax = x0 + i * S, az = z0 + j * S, bx = Math.min(x1, ax + S), bz = Math.min(z1, az + S); if (!rkIn(R, (ax + bx) / 2, (az + bz) / 2)) continue;
      const q = [[ax, az], [bx, bz], [bx, az], [ax, az], [ax, bz], [bx, bz]], c = col((ax + bx) / 2, (az + bz) / 2); // (wound to face up)
      q.forEach(([x, z]) => { D.p.push(x, 0.004, z); D.n.push(0, 1, 0); D.c.push(...c); D.u.push(0, 0); }); } }
  // the stepping stones round the loop and in from the door
  { const N = 44; for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2, rm = 1 - AR.lw / 2 / Math.min(la, lb), x = cx + Math.sin(a) * la * rm * 0.985, z = cz + Math.cos(a) * lb * rm * 0.985;
      cyl('matte', x, 0, 0.05, z, 0.34 + rng() * 0.08, 0.38, lit(P.stone, x, z, 0.95 + rng() * 0.15), 9); }
    for (let x = cx + la - 0.4; x < dW[0] - 0.6; x += 0.75) cyl('matte', x, 0, 0.05, dW[1] + (rng() - 0.5) * 0.12, 0.36, 0.4, lit(P.stone, x, dW[1], 1), 9); }

  // ---- the pond: water a step down, a rim of stones, lily pads; collision round it but for the bridge ----
  { const N = 48, bz0 = cz - 0.75, bz1 = cz + 0.75; // the bridge crosses at the waist, east to west
    const D = b.B.gloss || (b.B.gloss = { p: [], n: [], c: [], u: [] }), y = -0.004;
    for (let i = 0; i < N; i++) { const a0 = i / N * Math.PI * 2, a1 = (i + 1) / N * Math.PI * 2, p0 = [cx + Math.sin(a0) * pa, cz + Math.cos(a0) * pb], p1 = [cx + Math.sin(a1) * pa, cz + Math.cos(a1) * pb];
      const tri = [[cx, cz], p1, p0], up = (tri[1][1] - tri[0][1]) * (tri[2][0] - tri[0][0]) - (tri[1][0] - tri[0][0]) * (tri[2][1] - tri[0][1]) > 0; if (!up) tri.reverse(); // (face up)
      tri.forEach(([x, z]) => { D.p.push(x, y + 0.012, z); D.n.push(0, 1, 0); D.c.push(...C(P.water, 1 + 0.4 * (1 - ell(x, z, pa, pb)))); D.u.push(0, 0); });
      const mid = [(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2]; if (!(mid[1] > bz0 - 0.1 && mid[1] < bz1 + 0.1)) seg(p0, p1); // the edge stops you, but not at the bridge
      if (i % 2 === 0) { const s = 0.22 + rng() * 0.16; add('matte', new THREE.DodecahedronGeometry(s, 0), Mx(p0[0], s * 0.35, p0[1], rng() * 6, rng(), rng(), [1.2, 0.55, 1]), lit(P.stone, p0[0], p0[1], 0.8 + rng() * 0.3)); } }
    for (let k = 0; k < 9; k++) { const a = rng() * Math.PI * 2, r = 0.3 + rng() * 0.55, x = cx + Math.sin(a) * pa * r, z = cz + Math.cos(a) * pb * r; if (Math.abs(z - cz) < 1.1) continue;
      cyl('matte', x, 0.012, 0.018, z, 0.16 + rng() * 0.1, 0.16, C(P.green, 0.9), 10);
      if (k % 3 === 0) add('glow', new THREE.DodecahedronGeometry(0.048, 0), Mx(x + 0.03, 0.042, z, k, 0, 0, [1.1, 0.7, 1.1]), [0.95, 0.78, 0.84]); }
    // the bridge: a low arch of cedar planks with rails, from the loop's east side to its west side
    const xa = cx - pa - 0.6, xb = cx + pa + 0.6, Lb = xb - xa, rise = 0.12, NB = 14;
    for (let i = 0; i < NB; i++) { const t = (i + 0.5) / NB, x = xa + Lb * t, y = rise * Math.sin(Math.PI * t); box('wood', x - Lb / NB / 2 + 0.01, x + Lb / NB / 2 - 0.01, y, y + 0.05, bz0 + 0.05, bz1 - 0.05, lit(P.cedar, x, cz)); }
    [bz0, bz1].forEach((z) => { for (let i = 0; i <= 6; i++) { const t = i / 6, x = xa + Lb * t, y = rise * Math.sin(Math.PI * t); box('wood', x - 0.04, x + 0.04, y, y + 0.78, z - 0.04, z + 0.04, lit(P.red, x, z, 0.8)); }
      for (let i = 0; i < 12; i++) { const ta = i / 12, tb = (i + 1) / 12, xa2 = xa + Lb * ta, xb2 = xa + Lb * tb, ya = rise * Math.sin(Math.PI * ta), yb = rise * Math.sin(Math.PI * tb);
        add('wood', new THREE.BoxGeometry(Lb / 12 + 0.02, 0.06, 0.08), Mx((xa2 + xb2) / 2, (ya + yb) / 2 + 0.78, z, 0, 0, Math.atan2(yb - ya, xb2 - xa2)), lit(P.red, (xa2 + xb2) / 2, z, 0.85)); }
      seg([xa, z], [xb, z]); });
    box('matte', cx - 0.15, cx + 0.15, -0.3, 0.06, cz - 0.1, cz + 0.1, C(P.stone, 0.7)); } // (its middle post, in the water)

  // ---- maples: a trunk and branches, a crown of leaf clusters in reds, ambers and a green one ----
  const TREES = [[-21.6, -8.6, 'red'], [-13.9, -8.9, 'scarlet'], [-22.2, 3.4, 'amber'], [-13.6, 6.6, 'red'], [-21.4, 8.9, 'green'], [-14.0, -4.8, 'amber']];
  TREES.forEach(([x, z, k], ti) => { const r2 = mulberry(100 + ti), h = 1.6 + r2() * 0.3, lean = (r2() - 0.5) * 0.25;
    add('wood', new THREE.CylinderGeometry(0.06, 0.11, h, 7), Mx(x, h / 2, z, 0, lean, lean * 0.5), C(P.bark, 1)); ob(x, z, 0.3);
    for (let i = 0; i < 4; i++) { const a = i * 1.7 + r2(), L = 0.6 + r2() * 0.4; add('wood', new THREE.CylinderGeometry(0.025, 0.045, L, 5), Mx(x + Math.sin(a) * L * 0.35, h * 0.8 + L * 0.3, z + Math.cos(a) * L * 0.35, a, 0.9, 0), C(P.bark, 1)); }
    for (let i = 0; i < 9; i++) { const a = r2() * Math.PI * 2, d = r2() * 0.85, s = 0.42 + r2() * 0.3, px = x + Math.sin(a) * d, pz = z + Math.cos(a) * d, py = h + 0.05 + r2() * 0.55;
      const base = P[k], f = 0.75 + r2() * 0.45; add('leaf', new THREE.IcosahedronGeometry(s, 1), Mx(px, Math.min(py, H - 0.3 - s * 0.6), pz, r2() * 6, 0, 0, [1.2, 0.82, 1.2]),
        (vx, vy, vz, n) => C(base, f * (0.7 + 0.45 * Math.max(0, n.y)))); }
    // fallen leaves round it
    for (let i = 0; i < 16; i++) { const a = r2() * Math.PI * 2, d = 0.3 + r2() * 1.1, px = x + Math.sin(a) * d, pz = z + Math.cos(a) * d; if (ell(px, pz, pa, pb) < 1.15) continue;
      add('matte', new THREE.CircleGeometry(0.05, 5), Mx(px, 0.01, pz, r2() * 6, -Math.PI / 2), C(P[k], 0.8)); } });

  // ---- stone lanterns (tōrō): base, post, the light box with its glowing windows, a roof, a finial, and warm gravel glow pool ----
  const poolUv = typeof loungeAtlas === 'function' ? loungeAtlas().uv('POOL', 3) : null;
  [[-20.7, -5.6], [-13.0, 3.4], [-21.0, 6.2], [-15.0, -9.6]].forEach(([x, z]) => { const st = lit(P.stone, x, z, 0.9);
    cyl('matte', x, 0, 0.12, z, 0.3, 0.34, st, 6); cyl('matte', x, 0.12, 0.62, z, 0.09, 0.11, st, 6); cyl('matte', x, 0.62, 0.72, z, 0.26, 0.2, st, 6);
    box('matte', x - 0.19, x + 0.19, 0.72, 1.02, z - 0.19, z + 0.19, st); [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([sx, sz]) => box('glow', x + sx * 0.191 - (sz ? 0.08 : 0), x + sx * 0.191 + (sz ? 0.08 : 0), 0.79, 0.95, z + sz * 0.191 - (sx ? 0.08 : 0), z + sz * 0.191 + (sx ? 0.08 : 0), [1.0, 0.72, 0.4]));
    add('matte', new THREE.ConeGeometry(0.4, 0.2, 6), Mx(x, 1.12, z), C(st, 0.9)); add('matte', new THREE.SphereGeometry(0.06, 8, 6), Mx(x, 1.25, z), st); ob(x, z, 0.35);
    if (poolUv) b.floor('add', x - 1.35, x + 1.35, z - 1.35, z + 1.35, 0.014, [0.34, 0.21, 0.09], poolUv); });

  // ---- rocks in the gravel ----
  [[-22.4, -2.6, 0.55], [-12.9, 0.9, 0.45], [-19.0, -10.4, 0.4], [-16.0, 9.8, 0.5], [-22.8, -10.6, 0.35], [-12.6, -10.8, 0.4]].forEach(([x, z, s]) => {
    add('matte', new THREE.DodecahedronGeometry(s, 1), Mx(x, s * 0.35, z, x * 3, 0.2, 0.1, [1.3, 0.75, 1]), (vx, vy, vz, n) => C(P.stone, 0.75 + 0.4 * Math.max(0, n.y))); ob(x, z, s * 1.1); });

  // ---- benches: three, on the loop's outer edge, facing the water ----
  const seats = [];
  [[0.75, 'w'], [2.3, 'e'], [4.1, 'w']].forEach(([a]) => { const ang = a, ox = cx + Math.sin(ang) * (la + 0.5), oz = cz + Math.cos(ang) * (lb + 0.5), ry = Math.atan2(cx - ox, cz - oz), f = b.frame(ox, oz, ry);
    f.box('wood', 0, 0.44, 0, 1.6, 0.06, 0.42, lit(P.wood, ox, oz)); f.box('wood', 0, 0.75, -0.24, 1.6, 0.3, 0.05, lit(P.wood, ox, oz, 0.9));
    [-0.65, 0.65].forEach((lx) => f.box('matte', lx, 0.21, 0, 0.12, 0.42, 0.38, lit(P.stone, ox, oz, 0.8))); ob(ox, oz, 0.55);
    [-0.4, 0.4].forEach((lx) => { const q = f.W(lx, 0.05); seats.push({ x: q[0], z: q[1], ry, pose: 'sit' }); }); });

  // ---- the walls: pale plaster, a wooden screen of lit paper panels to 2.1 m, a cedar rail; the door's opening kept ----
  { const Q = R.wp; let ar = 0; Q.forEach((p, i) => { const q = Q[(i + 1) % Q.length]; ar += p[0] * q[1] - q[0] * p[1]; });
    Q.forEach((A, i) => { const B2 = Q[(i + 1) % Q.length], d = [B2[0] - A[0], B2[1] - A[1]], L = Math.hypot(...d); if (L < 1e-3) return; const u = [d[0] / L, d[1] / L], nI = ar > 0 ? [-u[1], u[0]] : [u[1], -u[0]];
      const P2 = (t) => [A[0] + u[0] * t, A[1] + u[1] * t], wq = (k, a, c, y0, y1, col, off) => { const o = off || 0, p1 = P2(a), p2 = P2(c), q1 = [p1[0] + nI[0] * o, p1[1] + nI[1] * o], q2 = [p2[0] + nI[0] * o, p2[1] + nI[1] * o];
        (-(q2[1] - q1[1]) * nI[0] + (q2[0] - q1[0]) * nI[1]) > 0 ? wall(k, q1, q2, y0, y1, col) : wall(k, q2, q1, y0, y1, col); };
      // the door's gap
      const ax = A[0] - dW[0], az = A[1] - dW[1], along = -(u[0] * ax + u[1] * az), perp = Math.abs(u[0] * az - u[1] * ax), gap = perp < 0.3 ? [along - 0.75, along + 0.75] : null;
      const runs = gap ? [[0, gap[0]], [gap[1], L]].filter(([a, c]) => c - a > 0.01) : [[0, L]];
      if (gap) wq('matte', Math.max(0, gap[0]), Math.min(L, gap[1]), STD.door.h, H, lit(P.plaster, dW[0], dW[1]));
      runs.forEach(([a, c]) => { const mid = P2((a + c) / 2); wq('matte', a, c, 0, H, lit(P.plaster, mid[0], mid[1], 0.95));
        // the screen: panels about 0.9 m wide, a glowing paper face in a cedar frame, standing 6 cm off the wall
        const n = Math.max(1, Math.round((c - a) / 0.9)), w = (c - a) / n;
        for (let k = 0; k < n; k++) { const s0 = a + k * w, s1 = s0 + w; wq('glow', s0 + 0.05, s1 - 0.05, 0.25, 2.05, C(P.paper, 0.55), 0.06);
          const pf = P2(s0), pb2 = [pf[0] + nI[0] * 0.065, pf[1] + nI[1] * 0.065]; box('wood', pb2[0] - 0.03, pb2[0] + 0.03, 0, 2.1, pb2[1] - 0.03, pb2[1] + 0.03, C(P.cedar, 0.8));
          [0.9, 1.5].forEach((y) => wq('wood', s0, s1, y, y + 0.025, C(P.cedar, 0.7), 0.07)); }
        wq('wood', a, c, 2.05, 2.13, C(P.cedar, 0.8), 0.08); wq('wood', a, c, 0, 0.25, C(P.cedar, 0.6), 0.07); }); }); }

  // ---- the ceiling: the sky, edged with a cove of warm light ----
  const sky = []; { const inset = 0.35, sx0 = x0 + inset, sx1 = x1 - inset, sz0 = z0 + inset, sz1 = z1 - inset, g = new THREE.PlaneGeometry(sx1 - sx0, sz1 - sz0);
    const m = new THREE.Mesh(g, arSky()); m.rotation.x = Math.PI / 2; m.position.set((sx0 + sx1) / 2, H - 0.01, (sz0 + sz1) / 2); m.name = 'arboretum sky'; m.userData.noBatch = true; sky.push(m);
    b.ceil('matte', x0, x1, z0, sz0, H - 0.005, C(P.plaster, 0.8)); b.ceil('matte', x0, x1, sz1, z1, H - 0.005, C(P.plaster, 0.8));
    b.ceil('matte', x0, sx0, sz0, sz1, H - 0.005, C(P.plaster, 0.8)); b.ceil('matte', sx1, x1, sz0, sz1, H - 0.005, C(P.plaster, 0.8));
    [[sx0, sz0, sx1, sz0], [sx1, sz0, sx1, sz1], [sx1, sz1, sx0, sz1], [sx0, sz1, sx0, sz0]].forEach(([ax, az, bx, bz]) => grid('glow', [ax, H - 0.02, az], [bx - ax, 0, bz - az], [0, -0.04, 0], 1, 1, [1.0, 0.86, 0.6])); }

  // ---- the live crew's places (crewlive.js): the botanist on duty among the trees, the benches, spots on the path ----
  if (typeof crewHeroSpots === 'function' && !CREW_HERO['4-arbor']) {
    crewHeroSpots('4-arbor', () => R.g, TREES.slice(0, 3).map(([x, z]) => { const ox = x + (cx - x) * 0.45 / Math.hypot(cx - x, cz - z), oz = z + (cz - z) * 0.45 / Math.hypot(cx - x, cz - z); return { x: ox, z: oz, ry: Math.atan2(x - ox, z - oz), pose: 'stand', post: true }; }));
    const path = []; for (let i = 0; i < 10; i++) { const a = (i + 0.3) / 10 * Math.PI * 2, x = cx + Math.sin(a) * (la - AR.lw / 2), z = cz + Math.cos(a) * (lb - AR.lw / 2); if (Math.abs(z - cz) < 1.2) continue; path.push({ x, z, ry: Math.atan2(cx - x, cz - z), pose: 'stand' }); }
    crewHeroSpots('4-arbor', () => R.g, seats.concat(path)); }

  // ---- part 2 (Dec 2): the water moves (rings spreading from where drops and fish touch it, a slow glint), the pond's
  // own mesh over the water; the maples' crowns sway in a gentle air flow (their own material, moved in the shader) ----
  { const g = new THREE.CircleGeometry(1, 48); g.rotateX(-Math.PI / 2); g.scale(pa * 0.97, 1, pb * 0.97); g.translate(cx, 0.017, cz);
    const m = new THREE.Mesh(g, arWaterMat()); m.name = 'arboretum water'; m.renderOrder = 2; m.userData.noBatch = true; sky.push(m); }
  // ---- the meshes: one per material ----
  const baked = BAKE.decks[R.n] && BAKE.decks[R.n].ok, out = sky.slice();
  Object.keys(b.B).forEach((k) => { const g = b.geo(k); let m = k === 'leaf' ? arLeafMat() : mats[k]; if (!g || !m) return; if (baked && m.isMeshStandardMaterial && k !== 'leaf') m = bakeFor(m, 'pr');
    const o = new THREE.Mesh(g, m); o.name = 'arboretum ' + k; o.userData.noBatch = true; if (k === 'add') o.renderOrder = 2; out.push(o); });
  AR.ms = Math.round(performance.now() - t0); return out;
}
RK.hero['4-arbor'] = arBuild;
