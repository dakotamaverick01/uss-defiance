// USS Santa Fe · fitout.js
// The showpiece rooms still sealed, opened with basic furnishings (Designer, Dec 2: "open every room that's still sealed ...
// basic furnishings recycled from the rooms already built ... no clickable functions, just believable basics and
// unlocked doors"). They go through the standard-room kit (roomkit.js): each listed room's door opens on approach, the
// room is built from its outline when you come near (walls, floor, ceiling, the kit's shaped light, collision), drawn only
// while its door is open or you're inside, and freed when you walk away. RK_FX.rooms maps a room's id to a kind; each kind
// is an RK_WK entry like the working spaces' (wall-walk pieces in order round the room, islands in rows), plus here:
//   centre  a feature laid out first from the room's long axis (a pool, a transporter pad, rows of seats facing a stage
//           or an altar at the end away from the door), its footprint kept clear of everything else;
//   walls   'wet' for the pool hall's porcelain walls; floor as the working spaces' ('plate', 'wetFloor', carpet).
// New pieces (sofas, café tables, pews, seat rows, a stage, holo emitters, planters...) are built from the kit's shared
// image like the rest, so a room is still a handful of draws. The tall rooms (sports hall, hangar, deflector, impulse,
// core shaft) stay sealed for their own pass (Designer, Dec 2).
// Files share one global scope and load in order (see index.html); this one loads after roomkit.js.
'use strict';

const RK_FX = { rooms: {}, piece: {}, info: {} };

// ---------- pieces (x across, y up, z out from the wall; the back at -z) ----------
const fxSofaParts = (w, d, sw) => { const tex = sw === 'uph', seat = tex ? { rg: 'uphTex', proj: 'xz' } : sw, back = tex ? { rg: 'uphTex', proj: 'xy' } : sw;
  const L = [RKP(BOX(w - 0.06, 0.12, d - 0.1), 'gunDark', 0, 0.06, 0), RKP(BOX(w - 0.04, 0.025, 0.014), 'bronze', 0, 0.12, d / 2 - 0.045), RKP(RBOX(w, 0.3, d - 0.05, 0.04), sw, 0, 0.27, 0.02),
    RKP(RBOX(w, 0.5, 0.2, 0.05), back, 0, 0.62, -d / 2 + 0.12), RKP(RBOX(0.16, 0.26, d - 0.05, 0.04), sw, -w / 2 + 0.08, 0.55, 0.02), RKP(RBOX(0.16, 0.26, d - 0.05, 0.04), sw, w / 2 - 0.08, 0.55, 0.02)];
  const n = Math.max(1, Math.round((w - 0.32) / 0.62)); for (let i = 0; i < n; i++) { const cw = (w - 0.34) / n; L.push(RKP(RBOX(cw - 0.02, 0.1, d - 0.32, 0.04), tex ? seat : (sw === 'uph' ? 'uphDark' : 'uph'), -w / 2 + 0.17 + cw * (i + 0.5), 0.46, 0.08)); }
  return L; };
const fxSofa = (w, d) => rkPiece(`fxsofa:${f2(w)}:${f2(d)}`, () => fxSofaParts(w, d, 'uph'));
const fxChairParts = (L, x, z, ry, sw) => { const c = Math.cos(ry), s = Math.sin(ry), at = (ox, oz) => [x + c * ox + s * oz, z - s * ox + c * oz];
  const p = at(0, 0), b = at(0, -0.2), seatSw = !sw || sw === 'uph' ? { rg: 'uphTex', proj: 'xz' } : sw, backSw = !sw || sw === 'uph' ? { rg: 'uphTex', proj: 'xy' } : sw;
  L.push(RKP(RBOX(0.44, 0.08, 0.42, 0.02), seatSw, p[0], 0.46, p[1], { ry }), RKP(RBOX(0.44, 0.42, 0.06, 0.02), backSw, b[0], 0.72, b[1], { ry }),
    RKP(CYL(0.025, 0.025, 0.42, 6), 'steel', p[0], 0.21, p[1]), RKP(CYL(0.2, 0.2, 0.02, 12), 'gunDark', p[0], 0.01, p[1])); };
const fxArmchairs = (w, d) => rkPiece(`fxarm:${f2(w)}:${f2(d)}`, () => { const L = []; [-1, 1].forEach((sx) => { const x = sx * (w / 2 - 0.42);
  L.push(RKP(BOX(0.76, 0.1, 0.76), 'gunDark', x, 0.05, 0), RKP(BOX(0.76, 0.022, 0.014), 'bronze', x, 0.11, 0.382), RKP(RBOX(0.8, 0.32, 0.78, 0.05), 'uph', x, 0.27, 0), RKP(RBOX(0.8, 0.46, 0.18, 0.05), { rg: 'uphTex', proj: 'xy' }, x, 0.62, -0.3),
    RKP(RBOX(0.14, 0.22, 0.7, 0.04), 'uph', x - 0.33, 0.5, 0), RKP(RBOX(0.14, 0.22, 0.7, 0.04), 'uph', x + 0.33, 0.5, 0), RKP(RBOX(0.52, 0.09, 0.52, 0.03), { rg: 'uphTex', proj: 'xz' }, x, 0.47, 0.06)); });
  L.push(RKP(CYL(0.22, 0.22, 0.03, 18), { rg: 'wood', proj: 'xz' }, 0, 0.56, -0.05), RKP(CYL(0.03, 0.03, 0.54, 8), 'bronze', 0, 0.28, -0.05), RKP(CYL(0.16, 0.18, 0.02, 14), 'gunDark', 0, 0.01, -0.05),
    RKP(CYL(0.05, 0.075, 0.2, 12), 'bronze', 0, 0.68, -0.05), RKP(CYL(0.11, 0.07, 0.13, 14), 'glowWarm', 0, 0.84, -0.05)); return L; });
const fxCafe = (w) => rkPiece(`fxcafe:${f2(w)}`, () => { const L = [RKP(CYL(0.4, 0.4, 0.035, 20), { rg: 'wood', proj: 'xz' }, 0, 0.74, 0), RKP(CYL(0.035, 0.035, 0.72, 8), 'bronze', 0, 0.37, 0), RKP(CYL(0.24, 0.26, 0.025, 16), 'gunDark', 0, 0.012, 0),
  RKP(CYL(0.035, 0.04, 0.1, 10), 'ceramic', 0.1, 0.81, 0.05)];
  [0, Math.PI / 2, Math.PI, -Math.PI / 2].forEach((a) => fxChairParts(L, Math.sin(a) * 0.68, Math.cos(a) * 0.68, a + Math.PI, 'uph')); return L; });
const fxGameTable = () => rkPiece('fxgame', () => { const L = [RKP(RBOX(1.1, 0.05, 1.1, 0.02), 'navy', 0, 0.74, 0), RKP(BOX(1.14, 0.03, 1.14), 'woodLight', 0, 0.71, 0), RKP(BOX(0.5, 0.68, 0.5), 'gun', 0, 0.36, 0),
  RKP(BOX(0.5, 0.004, 0.36), 'sheet', -0.15, 0.768, 0.1), RKP(BOX(0.08, 0.006, 0.12), 'dcRed', 0.25, 0.77, -0.2), RKP(BOX(0.08, 0.006, 0.12), 'sheet', 0.32, 0.77, -0.18)];
  [0, Math.PI / 2, Math.PI, -Math.PI / 2].forEach((a) => fxChairParts(L, Math.sin(a) * 0.85, Math.cos(a) * 0.85, a + Math.PI, 'uphDark')); return L; });
const fxLoungeSet = () => rkPiece('fxlset', () => { const L = [];
  [[-0.95, 0], [0.95, Math.PI]].forEach(([oz, ry]) => { const c = Math.cos(ry), sn = Math.sin(ry); fxSofaParts(2.0, 0.85, 'uph').forEach((p) => L.push(RKP(p.geo, p.sw, c * p.x + sn * p.z, p.y, -sn * p.x + c * p.z + oz, { ry }))); });
  L.push(RKP(RBOX(1.2, 0.04, 0.6, 0.02), { rg: 'wood', proj: 'xz' }, 0, 0.42, 0), RKP(BOX(1.0, 0.38, 0.4), 'gunDark', 0, 0.2, 0), RKP(BOX(0.3, 0.03, 0.22), 'sheet', 0.2, 0.455, 0.05)); return L; });
// layered botanical foliage cluster: woody stems + splayed leaf fronds + soft rounded canopy crowns (zero extra draw calls)
function fxFoliage(L, r, x, y0, z, s) {
  const sc = s || 1, sh = (0.24 + r() * 0.16) * sc, cols = ['olive', 'binGreen', 'leafBright'];
  L.push(RKP(CYL(0.015 * sc, 0.026 * sc, sh, 6), r() < 0.5 ? 'cabDark' : 'woodLight', x, y0 + sh * 0.48, z, { rx: (r() - 0.5) * 0.14, rz: (r() - 0.5) * 0.14 }));
  const nf = 5;
  for (let i = 0; i < nf; i++) {
    const a = (i / nf) * Math.PI * 2 + r() * 0.55, rad = (0.09 + r() * 0.06) * sc, fy = y0 + sh * (0.55 + r() * 0.45);
    L.push(RKP(BOX(0.085 * sc, 0.014 * sc, (0.22 + r() * 0.08) * sc), cols[(i + Math.floor(r() * 2)) % 3], x + Math.sin(a) * rad, fy, z + Math.cos(a) * rad, { rx: 0.42 + r() * 0.32, ry: a }));
  }
  for (let k = 0; k < 2; k++) {
    const a = r() * Math.PI * 2, rad = 0.04 * sc * k;
    L.push(RKP(new THREE.OctahedronGeometry((0.11 + r() * 0.04) * sc, 1).scale(1.15, 0.68, 1.15), cols[k === 0 ? 1 : 2], x + Math.sin(a) * rad, y0 + sh + (0.04 + k * 0.07) * sc, z + Math.cos(a) * rad, { ry: a }));
  }
}
const fxPlanter = (w, d) => rkPiece(`fxplant:${f2(w)}:${f2(d)}`, () => { const L = [RKP(RBOX(w, 0.56, d, 0.03), 'cabDark', 0, 0.28, 0), RKP(RBOX(w + 0.04, 0.05, d + 0.04, 0.012), 'bronze', 0, 0.58, 0), RKP(BOX(w - 0.08, 0.02, d - 0.08), 'crateDark', 0, 0.6, 0)], r = mulberry(Math.round(w * 97));
  const n = Math.max(2, Math.min(5, Math.round(w / 0.36)));
  for (let i = 0; i < n; i++) { const px = n === 1 ? 0 : -w / 2 + 0.24 + (w - 0.48) * (i / (n - 1)) + (r() - 0.5) * 0.06, pz = (r() - 0.5) * Math.max(0.06, d - 0.34);
    fxFoliage(L, r, px, 0.6, pz, 0.85 + r() * 0.45); }
  return L; });
const fxBar = (w, d) => rkPiece(`fxbar:${f2(w)}:${f2(d)}`, () => { const L = [], zc = d / 2 - 0.4, r = mulberry(71);
  L.push(RKP(BOX(w, 2.25, 0.03), 'cabDark', 0, 1.125, -d / 2 + 0.015)); [0.95, 1.35, 1.75].forEach((y) => { L.push(RKP(BOX(w - 0.1, 0.025, 0.3), { mat: 'glass' }, 0, y, -d / 2 + 0.17), RKP(BOX(w - 0.1, 0.008, 0.02), 'glowWarm', 0, y - 0.02, -d / 2 + 0.3));
    for (let x = -w / 2 + 0.12; x < w / 2 - 0.1; x += 0.1 + r() * 0.06) { const h = 0.2 + r() * 0.12; L.push(RKP(CYL(0.035, 0.04, h, 8), ['bottle', 'peach', 'olive', 'dcRed', 'woodLight'][Math.floor(r() * 5)], x, y + 0.0125 + h / 2, -d / 2 + 0.16)); } });
  if (w >= 1.6) rkScreen(L, Math.min(w - 0.4, 1.35), 0.34, 0, 2.08, -d / 2 + 0.06, null, 'shopScr');
  L.push(RKP(BOX(w - 0.06, 0.1, 0.5), 'gunDark', 0, 0.05, zc), RKP(RBOX(w, 1.0, 0.56, 0.01), { rg: 'wood', proj: 'xy' }, 0, 0.6, zc), RKP(RBOX(w + 0.08, 0.05, 0.7, 0.01), 'stone', 0, 1.115, zc + 0.03), RKP(BOX(w - 0.1, 0.01, 0.006), 'glowWarm', 0, 0.16, zc + 0.282),
    RKP(CYL(0.018, 0.018, w - 0.14, 8), 'bronze', 0, 0.2, zc + 0.36, { rz: Math.PI / 2 }));
  for (let x = -w / 2 + 0.4; x < w / 2 - 0.2; x += 0.65) L.push(RKP(CYL(0.17, 0.17, 0.05, 14), { rg: 'uphTex', proj: 'xz' }, x, 0.76, zc + 0.7), RKP(CYL(0.025, 0.025, 0.74, 8), 'bronze', x, 0.37, zc + 0.7), RKP(CYL(0.19, 0.21, 0.02, 14), 'gunDark', x, 0.01, zc + 0.7));
  return L; });
const fxEmitter = (w, d) => rkPiece(`fxemit:${f2(w)}:${f2(d)}`, () => { const H = STD.room.h, L = [RKP(BOX(w, H - 0.05, 0.04), 'black', 0, H / 2, -d / 2 + 0.02)];
  for (let y = 0.3; y < H - 0.1; y += 0.6) L.push(RKP(BOX(w, 0.012, 0.01), 'amberLed', 0, y, -d / 2 + 0.045));
  for (let x = -w / 2 + 0.3; x < w / 2; x += 0.6) L.push(RKP(BOX(0.012, H - 0.15, 0.01), 'amberLed', x, H / 2, -d / 2 + 0.045)); return L; });
const fxStage = (w, d) => rkPiece(`fxstage:${f2(w)}:${f2(d)}`, () => { const sw = Math.min(w - 0.8, 4.4), L = [RKP(BOX(w, 0.45, d), { rg: 'wood', proj: 'xz' }, 0, 0.225, 0), RKP(BOX(w + 0.02, 0.03, 0.03), 'bronze', 0, 0.44, d / 2 + 0.004), RKP(BOX(w, 0.05, 0.02), 'glowWarm', 0, 0.38, d / 2 + 0.005),
  RKP(BOX(w, 2.05, 0.04), 'navy', 0, 1.47, -d / 2 + 0.03), RKP(BOX(0.5, 1.1, 0.4), 'cabDark', w / 4, 1.0, d / 4), RKP(BOX(0.56, 0.04, 0.46), 'woodLight', w / 4, 1.57, d / 4 - 0.02)];
  // deep burgundy proscenium side drapes flanking the cinema projection
  [-1, 1].forEach((sx) => { const dx = sx * (w / 2 - 0.24); L.push(RKP(RBOX(0.38, 2.05, 0.16, 0.04), 'dcRed', dx, 1.47, -d / 2 + 0.12), RKP(BOX(0.06, 2.05, 0.19), 'uphDark', dx - sx * 0.1, 1.47, -d / 2 + 0.13)); });
  L.push(RKP(BOX(sw + 0.1, 1.42, 0.04), 'gunDark', 0, STD.room.h - 0.9, -d / 2 + 0.07), RKP(new THREE.PlaneGeometry(sw, 1.32), { rg: 'cinemaScr', proj: 'uv' }, 0, STD.room.h - 0.9, -d / 2 + 0.095)); return L; });
const fxAltar = (w, d) => rkPiece(`fxaltar:${f2(w)}:${f2(d)}`, () => { const L = [RKP(BOX(w, 0.2, d), 'stone', 0, 0.1, 0), RKP(BOX(w + 0.02, 0.025, 0.02), 'bronze', 0, 0.2, d / 2), RKP(RBOX(1.4, 0.85, 0.6, 0.02), { rg: 'wood', proj: 'xy' }, 0, 0.62, 0), RKP(BOX(1.3, 0.02, 0.5), 'sheet', 0, 1.055, 0)];
  [-0.45, 0.45].forEach((x) => L.push(RKP(CYL(0.035, 0.035, 0.3, 10), 'pillow', x, 1.21, 0), RKP(CYL(0.012, 0.004, 0.05, 8), 'glowWarm', x, 1.385, 0), RKP(CYL(0.06, 0.07, 0.03, 12), 'bronze', x, 1.075, 0)));
  L.push(RKP(BOX(Math.min(w, 3.2), 1.6, 0.04), { rg: 'cedar', proj: 'xy' }, 0, 1.75, -d / 2 + 0.02), RKP(BOX(Math.min(w, 3.2) - 0.2, 0.012, 0.02), 'glowWarm', 0, 2.56, -d / 2 + 0.05));
  [-1, 1].forEach((sx) => { const x = sx * (w / 2 - 0.35); L.push(RKP(RBOX(0.48, 0.46, 0.48, 0.03), 'cabDark', x, 0.43, 0), RKP(RBOX(0.52, 0.04, 0.52, 0.01), 'bronze', x, 0.68, 0)); const r = mulberry(sx > 0 ? 3 : 5); fxFoliage(L, r, x, 0.69, 0, 0.95); });
  return L; });
const fxPew = (w) => rkPiece(`fxpew:${f2(w)}`, () => [RKP(BOX(w, 0.06, 0.42), { rg: 'wood', proj: 'xz' }, 0, 0.45, 0.04), RKP(BOX(w, 0.5, 0.05), { rg: 'wood', proj: 'xy' }, 0, 0.72, -0.18),
  RKP(BOX(0.06, 0.88, 0.5), 'cabDark', -w / 2 + 0.03, 0.44, 0), RKP(BOX(0.06, 0.88, 0.5), 'cabDark', w / 2 - 0.03, 0.44, 0), RKP(BOX(w - 0.1, 0.03, 0.1), 'uph', 0, 0.1, 0.25)]);
const fxSeats = (w) => rkPiece(`fxseats:${f2(w)}`, () => { const L = [RKP(BOX(w, 0.1, 0.7), 'gunDark', 0, 0.05, 0)], n = Math.max(1, Math.floor(w / 0.6));
  for (let i = 0; i < n; i++) { const x = -w / 2 + 0.3 + i * (w - 0.6) / Math.max(1, n - 1); L.push(RKP(RBOX(0.5, 0.12, 0.48, 0.03), 'dcRed', x, 0.46, 0.06), RKP(RBOX(0.52, 0.62, 0.1, 0.03), 'dcRed', x, 0.78, -0.2, { rx: -0.12 }),
    RKP(BOX(0.06, 0.62, 0.5), 'gunDark', x + 0.29, 0.38, 0)); } L.push(RKP(BOX(0.06, 0.62, 0.5), 'gunDark', -w / 2 + 0.01, 0.38, 0)); return L; });
const fxMusic = () => rkPiece('fxmusic', () => { const L = [RKP(BOX(2.2, 0.15, 1.5), { rg: 'wood', proj: 'xz' }, 0, 0.075, 0)];
  [-0.75, -0.25, 0.25, 0.75].forEach((x, i) => { const z = 0.25 - Math.abs(x) * 0.4; L.push(RKP(RBOX(0.44, 0.06, 0.42, 0.02), 'uph', x, 0.6, z), RKP(RBOX(0.44, 0.4, 0.05, 0.02), 'uph', x, 0.84, z + 0.2), RKP(CYL(0.025, 0.025, 0.45, 6), 'steel', x, 0.37, z),
    RKP(CYL(0.012, 0.012, 1.0, 6), 'gunDark', x, 0.65, z - 0.5), RKP(BOX(0.34, 0.24, 0.02), 'gunDark', x, 1.15, z - 0.5, { rx: -0.35 }), RKP(BOX(0.28, 0.2, 0.004), 'sheet', x, 1.155, z - 0.488, { rx: -0.35 }));
    if (i === 1) L.push(RKP(new THREE.SphereGeometry(0.2, 10, 8).scale(0.9, 1.3, 0.5), 'woodLight', x + 0.22, 0.85, z + 0.05)); });
  return L; });
const fxPiano = (w, d) => rkPiece(`fxpiano:${f2(w)}:${f2(d)}`, () => [RKP(RBOX(w, 1.25, 0.6, 0.02), 'black', 0, 0.625, -d / 2 + 0.3), RKP(BOX(w - 0.1, 0.06, 0.28), 'black', 0, 0.74, -d / 2 + 0.72),
  RKP(BOX(w - 0.2, 0.02, 0.15), 'pillow', 0, 0.78, -d / 2 + 0.75), RKP(BOX(w - 0.2, 0.025, 0.08), 'black', 0, 0.795, -d / 2 + 0.69), RKP(RBOX(0.9, 0.48, 0.36, 0.02), 'uphDark', 0, 0.24, d / 2 - 0.2)]);
const fxBigScreen = (w, d, scr) => rkPiece(`fxscr:${f2(w)}:${f2(d)}:${scr || 'chartScr'}`, () => { const L = [RKP(BOX(w, 0.5, d - 0.02), 'slatePlinth', 0, 0.25, 0), RKP(BOX(w + 0.02, 0.03, d), 'bronze', 0, 0.515, 0)]; rkScreen(L, w - 0.3, (w - 0.3) * 0.5, 0, 1.55, -d / 2 + 0.05, null, scr || 'chartScr'); return L; });
const fxCarrels = (w, d) => rkPiece(`fxcarrel:${f2(w)}:${f2(d)}`, () => { const L = [], n = Math.max(1, Math.floor(w / 0.95));
  for (let i = 0; i <= n; i++) L.push(RKP(BOX(0.03, 1.25, d - 0.15), 'cab', -w / 2 + i * w / n, 0.625, -0.07));
  L.push(RKP(BOX(w, 0.04, d - 0.15), { rg: 'wood', proj: 'xz' }, 0, 0.74, -0.07), RKP(BOX(w, 0.5, 0.03), 'cab', 0, 1.0, -d / 2 + 0.03));
  for (let i = 0; i < n; i++) { const x = -w / 2 + (i + 0.5) * w / n; rkScreen(L, 0.36, 0.22, x, 1.0, -d / 2 + 0.07, { rx: -0.15 }, 'screen'); L.push(RKP(BOX(0.6, 0.008, 0.02), 'glowWarm', x, 1.23, -d / 2 + 0.12)); fxChairParts(L, x, d / 2 - 0.2, Math.PI, 'uph'); }
  return L; });
const fxPad = (rr) => rkPiece(`fxpad:${f2(rr)}`, () => { const H = STD.room.h, L = [RKP(CYL(rr, rr + 0.1, 0.3, 32), 'gun', 0, 0.15, 0), RKP(CYL(rr - 0.06, rr - 0.06, 0.02, 32), 'steel', 0, 0.31, 0),
  RKP(CYL(rr + 0.12, rr + 0.12, 0.03, 32), 'amberLed', 0, 0.02, 0), RKP(BOX(rr * 1.2, 0.15, 0.45), 'gun', 0, 0.075, rr + 0.25), RKP(CYL(rr, rr, 0.12, 32), 'gun', 0, H - 0.06, 0)];
  for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3, x = Math.sin(a) * rr * 0.58, z = Math.cos(a) * rr * 0.58; L.push(RKP(CYL(0.32, 0.32, 0.025, 20), 'glowCool', x, 0.325, z), RKP(CYL(0.3, 0.3, 0.02, 20), 'glowCool', x, H - 0.13, z)); }
  L.push(RKP(CYL(0.32, 0.32, 0.025, 20), 'glowCool', 0, 0.325, 0), RKP(CYL(0.3, 0.3, 0.02, 20), 'glowCool', 0, H - 0.13, 0)); return L; });

// ---------- features laid out from the room's long axis ----------
// the room's axes from the tightest box round it (rkAxes follows its longest straight wall, which in a curved band can be
// a short end wall): the turn, every 3 degrees, whose box is smallest, its long side the axis
function fxAxes(wp) {
  let best = 1e18, ba = 0; for (let d = 0; d < 180; d += 3) { const a = d * Math.PI / 180, u = [Math.cos(a), Math.sin(a)], v = [-u[1], u[0]]; let l0 = 1e9, h0 = -1e9, l1 = 1e9, h1 = -1e9;
    wp.forEach((p) => { const t = p[0] * u[0] + p[1] * u[1], w = p[0] * v[0] + p[1] * v[1]; l0 = Math.min(l0, t); h0 = Math.max(h0, t); l1 = Math.min(l1, w); h1 = Math.max(h1, w); });
    const area = (h0 - l0) * (h1 - l1) * (h0 - l0 >= h1 - l1 ? 1 : 1.0001); if (h0 - l0 >= h1 - l1 && area < best - 1e-6) { best = area; ba = a; } }
  const ax = [Math.cos(ba), Math.sin(ba)], ny = [-ax[1], ax[0]], e = [1e9, -1e9, 1e9, -1e9]; wp.forEach((p) => { const a = p[0] * ax[0] + p[1] * ax[1], b = p[0] * ny[0] + p[1] * ny[1]; e[0] = Math.min(e[0], a); e[1] = Math.max(e[1], a); e[2] = Math.min(e[2], b); e[3] = Math.max(e[3], b); });
  return { ax, ny, e, at: (a, b) => [ax[0] * a + ny[0] * b, ax[1] * a + ny[1] * b] };
}
const fxLane = (R) => { const nIn = [-R.d.n[1], -R.d.n[0]], dW = R.dW; return rkRect([dW[0] + nIn[0] * 1.5, dW[1] + nIn[1] * 1.5], [nIn[1], -nIn[0]], nIn, 1.3, 3.0); };
const fxIn = (R) => (p) => rkInPoly(R.wp, p[0], p[1]);
const fxRy = (f) => Math.atan2(f[0], f[1]);
// the end of the room's long axis farther from the door: +1 the high end, -1 the low
function fxFarEnd(R, X) { const da = R.dW[0] * X.ax[0] + R.dW[1] * X.ax[1]; return da - X.e[0] < X.e[1] - da ? 1 : -1; }
// a piece across the far end, the widest that fits (centred, or slid across the room until it fits)
function fxEnd(R, B, X, inside, lane, w0, d, make, minW) {
  const sg = fxFarEnd(R, X), f = [-X.ax[0] * sg, -X.ax[1] * sg];
  for (let dd = 0.25; dd < 4; dd += 0.25) { const a = (sg > 0 ? X.e[1] : X.e[0]) - sg * (d / 2 + dd);
    for (let w = w0; w >= minW; w -= 0.5) for (const off of [0, 0.5, -0.5, 1, -1, 1.5, -1.5, 2.5, -2.5]) { const b = (X.e[2] + X.e[3]) / 2 + off, c = X.at(a, b), Q = rkRect(c, X.ny, f, w, d);
      if (!rkRectIn(Q, inside) || rkOverlap(Q, lane)) continue;
      rkPlace(B, make(w, d), c[0], 0, c[1], fxRy(f)); rkObsRect(R, c, X.ny, f, w, d); return { a, f, sg, o: { k: 'alc', Q, c, t: X.ny, nI: f, w, d } }; } }
  return null;
}
// rows of a piece facing the far end (seats facing a stage, pews facing an altar): each row cut into lengths with an aisle
function fxRows(R, B, X, inside, lane, from, sg, f, rowW, rowD, pitch, make, out) {
  for (let a = from; sg > 0 ? a > X.e[0] + 1.2 : a < X.e[1] - 1.2; a -= sg * pitch) {
    const span = X.e[3] - X.e[2] - 1.0, n = Math.max(1, Math.floor((span + 1.0) / (rowW + 1.0))), b0 = (X.e[2] + X.e[3]) / 2 - (n * (rowW + 1.0) - 1.0) / 2 + rowW / 2;
    for (let i = 0; i < n; i++) { const c = X.at(a, b0 + i * (rowW + 1.0)), Q = rkRect(c, X.ny, f, rowW, rowD), Qc = rkRect(c, X.ny, f, rowW + 0.2, rowD + 0.5);
      if (!rkRectIn(Qc, inside) || rkOverlap(Qc, lane) || out.some((o) => rkOverlap(Q, o.Q))) continue;
      rkPlace(B, make(rowW), c[0], 0, c[1], fxRy(f)); rkObsRect(R, c, X.ny, f, rowW, rowD); out.push({ k: 'alc', Q: Qc, c, t: X.ny, nI: f, w: rowW, d: rowD }); } }
}
const fxAudience = (endW, endD, endMake, rowW, rowD, pitch, rowMake) => (R, B) => {
  const X = fxAxes(R.wp), inside = fxIn(R), lane = fxLane(R), out = [];
  const E = fxEnd(R, B, X, inside, lane, endW, endD, endMake, 2.0); if (!E) return out; out.push(E.o);
  if (R.kind === 'chapel') R.lights.push([E.o.c[0], E.o.c[1], 0.52, 1]);
  else if (R.kind === 'theatre') R.lights.push([E.o.c[0] + E.f[0] * 0.8, E.o.c[1] + E.f[1] * 0.8, 0.48, 1]);
  fxRows(R, B, X, inside, lane, E.a - E.sg * (endD / 2 + 1.6), E.sg, [-E.f[0], -E.f[1]], rowW, rowD, pitch, rowMake, out); return out; // (the rows face the stage)
};
// animated Three.js Water GLSL shader (adapted from Three.js Water wave/Fresnel/specular optics for the indoor natatorium)
const POOL_WATER_U = { uTime: { value: 0 } };
let POOL_WATER_MAT = null;
function fxPoolWaterMat() {
  if (POOL_WATER_MAT) return POOL_WATER_MAT;
  POOL_WATER_MAT = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uTime: POOL_WATER_U.uTime },
    vertexShader: `
      uniform float uTime;
      varying vec3 vWorld;
      varying vec2 vUv;
      varying float vWave;
      void main() {
        vUv = uv;
        vec3 pos = position;
        float t = uTime * 1.15;
        float w1 = sin(pos.x * 2.4 + pos.y * 1.1 + t * 1.6) * 0.011;
        float w2 = cos(pos.x * 1.7 - pos.y * 2.8 - t * 1.35) * 0.009;
        float w3 = sin((pos.x + pos.y) * 4.5 + t * 2.3) * 0.004;
        pos.z += w1 + w2 + w3;
        vWave = w1 + w2 + w3;
        vec4 wp = modelMatrix * vec4(pos, 1.0);
        vWorld = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec3 vWorld;
      varying vec2 vUv;
      varying float vWave;
      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }
      float vnoise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
                   mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      float waterHeight(vec2 p, float t) {
        float h = 0.0;
        h += vnoise(p * 1.45 + vec2(t * 0.42, t * 0.28)) * 0.42;
        h += vnoise(p * 2.85 + vec2(-t * 0.55, t * 0.36)) * 0.26;
        h += vnoise(p * 5.60 + vec2(t * 0.72, -t * 0.48)) * 0.14;
        h += sin(p.x * 3.1 + p.y * 1.4 + t * 1.9) * 0.10;
        h += cos(p.x * 2.1 - p.y * 3.6 - t * 1.55) * 0.08;
        return h;
      }
      void main() {
        float t = uTime * 1.1;
        vec2 p = vWorld.xz * 0.95;
        float e = 0.045;
        float h0 = waterHeight(p, t);
        float hx = waterHeight(p + vec2(e, 0.0), t);
        float hz = waterHeight(p + vec2(0.0, e), t);
        vec3 N = normalize(vec3((h0 - hx) * 2.35, 1.0, (h0 - hz) * 2.35));
        vec3 V = normalize(cameraPosition - vWorld);
        float ndv = clamp(dot(N, V), 0.0, 1.0);
        // Schlick Fresnel reflection
        float fresnel = 0.05 + 0.95 * pow(1.0 - ndv, 4.2);
        // Deep turquoise pool transmission vs bright indoor ceiling reflection
        vec3 deepCol = vec3(0.05, 0.42, 0.58);
        vec3 shallowCol = vec3(0.14, 0.72, 0.84);
        vec3 baseCol = mix(deepCol, shallowCol, clamp(0.42 + h0 * 0.45, 0.0, 1.0));
        // Subtle shimmering underwater caustic highlight
        float c1 = vnoise(p * 3.8 + N.xz * 1.8 + vec2(t * 0.5, -t * 0.35));
        float c2 = vnoise(p * 4.9 - N.xz * 1.6 + vec2(-t * 0.42, t * 0.55));
        float caust = pow(clamp(1.0 - abs(c1 - c2) * 3.4, 0.0, 1.0), 3.0);
        baseCol += vec3(0.22, 0.55, 0.65) * caust * 0.42;
        // Indoor ceiling skylight/fixture reflection gradient
        vec3 R = reflect(-V, N);
        float band = smoothstep(0.35, 0.92, abs(sin(R.x * 4.5 + R.z * 2.2)));
        vec3 reflCol = mix(vec3(0.54, 0.76, 0.86), vec3(0.92, 0.96, 1.0), band * 0.65);
        // Crisp dancing specular glints from overhead natatorium lights
        vec3 L1 = normalize(vec3(0.28, 0.92, 0.25));
        vec3 L2 = normalize(vec3(-0.32, 0.90, -0.28));
        float sp1 = pow(max(dot(N, normalize(L1 + V)), 0.0), 96.0);
        float sp2 = pow(max(dot(N, normalize(L2 + V)), 0.0), 64.0);
        float spec = sp1 * 0.95 + sp2 * 0.65;
        // Soft edge meniscus shimmer near the coping walls
        float edge = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
        float foam = (1.0 - smoothstep(0.0, 0.032, edge)) * (0.45 + 0.35 * sin(t * 2.2 + p.x * 6.0 + p.y * 6.0));
        vec3 col = mix(baseCol, reflCol, fresnel * 0.72) + vec3(0.92, 0.98, 1.0) * spec + vec3(0.75, 0.94, 0.98) * foam * 0.45;
        float alpha = clamp(0.56 + fresnel * 0.34 + spec * 0.25 + foam * 0.2, 0.54, 0.92);
        gl_FragColor = vec4(col, alpha);
        #include <colorspace_fragment>
      }
    `,
  });
  return POOL_WATER_MAT;
}
// the lap pool: recessed tiled tank down the room's long axis, raised stone coping, underwater lane lines & LED cove, animated water shader, buoy lane ropes, ladders & starting blocks
function fxPool(R, B) {
  const X = fxAxes(R.wp), inside = fxIn(R), lane = fxLane(R);
  const cands = []; for (let Wt = 8.4; Wt >= 4.6; Wt -= 0.6) for (const off of [0, 0.75, -0.75, 1.5, -1.5, 2.25, -2.25, 3, -3]) cands.push([Wt, off]);
  for (const [Wt, off] of cands) { const L = Math.min(20, X.e[1] - X.e[0] - 3.0), W = Math.min(Wt, X.e[3] - X.e[2] - 3.0); if (L < 6 || W < 3) break;
    const c = X.at((X.e[0] + X.e[1]) / 2, (X.e[2] + X.e[3]) / 2 + off), Q = rkRect(c, X.ax, X.ny, L + 0.8, W + 0.8), Qc = rkRect(c, X.ax, X.ny, L + 2.4, W + 2.4);
    if (!rkRectIn(rkRect(c, X.ax, X.ny, L + 1.6, W + 1.6), inside) || rkOverlap(Q, lane)) continue;
    const ry = fxRy(X.ax), rimH = 0.42, rimW = 0.38, waterY = 0.34;
    const nLanes = Math.max(2, Math.round(W / 2.1));
    rkPlace(B, rkPiece(`fxpool2:${f2(L)}:${f2(W)}`, () => {
      const P = [
        // visible recessed tiled pool floor
        RKP(BOX(W + 0.04, 0.03, L + 0.04), 'water', 0, 0.02, 0),
        // four raised stone coping walls forming the tank perimeter
        RKP(BOX(W + rimW * 2, rimH, rimW), 'stone', 0, rimH / 2, -(L / 2 + rimW / 2)),
        RKP(BOX(W + rimW * 2, rimH, rimW), 'stone', 0, rimH / 2, L / 2 + rimW / 2),
        RKP(BOX(rimW, rimH, L), 'stone', -(W / 2 + rimW / 2), rimH / 2, 0),
        RKP(BOX(rimW, rimH, L), 'stone', W / 2 + rimW / 2, rimH / 2, 0),
        // polished coping cap lip
        RKP(BOX(W + rimW * 2 + 0.06, 0.035, rimW + 0.04), 'ceramic', 0, rimH + 0.015, -(L / 2 + rimW / 2)),
        RKP(BOX(W + rimW * 2 + 0.06, 0.035, rimW + 0.04), 'ceramic', 0, rimH + 0.015, L / 2 + rimW / 2),
        RKP(BOX(rimW + 0.04, 0.035, L), 'ceramic', -(W / 2 + rimW / 2), rimH + 0.015, 0),
        RKP(BOX(rimW + 0.04, 0.035, L), 'ceramic', W / 2 + rimW / 2, rimH + 0.015, 0),
      ];
      // underwater dark-navy lap center lines + end T-bars on the sunken pool bottom
      for (let i = 0; i < nLanes; i++) {
        const lx = -W / 2 + (i + 0.5) * W / nLanes;
        P.push(RKP(BOX(0.16, 0.008, L - 1.6), 'navy', lx, 0.038, 0));
        [-1, 1].forEach((sz) => P.push(RKP(BOX(0.75, 0.008, 0.16), 'navy', lx, 0.038, sz * (L / 2 - 0.85))));
      }
      // floating buoy lane ropes between lanes at waterline
      for (let i = 1; i < nLanes; i++) {
        const x = -W / 2 + i * W / nLanes;
        P.push(RKP(CYL(0.012, 0.012, L - 0.1, 6), 'steel', x, waterY + 0.015, 0, { rx: Math.PI / 2 }));
        for (let z = -L / 2 + 0.22; z < L / 2 - 0.2; z += 0.38) {
          const endZone = Math.abs(z) > L / 2 - 2.4;
          P.push(RKP(CYL(0.042, 0.042, 0.14, 8), endZone ? 'dcRed' : (Math.floor((z + 20) * 2.6) % 2 ? 'sheet' : 'binBlue'), x, waterY + 0.015, z, { rx: Math.PI / 2 }));
        }
      }
      // glowing underwater cyan cove strips around all four interior basin walls + stainless ladders
      [-1, 1].forEach((sz) => {
        P.push(RKP(BOX(W - 0.04, 0.045, 0.03), 'glowCool', 0, 0.20, sz * (L / 2 - 0.015)));
        [-W / 2 + 0.6, W / 2 - 0.6].forEach((x) => {
          [-0.22, 0.22].forEach((dx) => {
            P.push(RKP(CYL(0.022, 0.022, 0.92, 8), 'chrome', x + dx, 0.62, sz * (L / 2 + 0.18)));
            P.push(RKP(CYL(0.022, 0.022, 0.34, 8), 'chrome', x + dx, 1.08, sz * (L / 2 + 0.02), { rx: Math.PI / 2 }));
            P.push(RKP(CYL(0.022, 0.022, 0.86, 8), 'chrome', x + dx, 0.65, sz * (L / 2 - 0.14)));
          });
          [0.24, 0.50, 0.76].forEach((sy) => P.push(RKP(BOX(0.44, 0.025, 0.07), 'steel', x, sy, sz * (L / 2 - 0.14))));
        });
      });
      [-1, 1].forEach((sx) => P.push(RKP(BOX(0.03, 0.045, L - 0.04), 'glowCool', sx * (W / 2 - 0.015), 0.20, 0)));
      return P;
    }), c[0], 0, c[1], ry);
    // real-time animated Three.js Water surface mesh attached via R.extra
    if (R.extra) {
      const wg = new THREE.PlaneGeometry(W - 0.02, L - 0.02, 36, 72);
      const wm = new THREE.Mesh(wg, fxPoolWaterMat());
      wm.rotation.set(-Math.PI / 2, ry, 0, 'YXZ');
      wm.position.set(c[0], waterY, c[1]);
      wm.renderOrder = 2;
      wm.name = 'pool water surface';
      R.extra.push(wm);
    }
    // starting blocks at the far end
    const far = fxFarEnd(R, X); for (let i = 0; i < nLanes; i++) { const p = X.at((X.e[0] + X.e[1]) / 2 + far * (L / 2 + 0.75), (X.e[2] + X.e[3]) / 2 + off - W / 2 + (i + 0.5) * W / nLanes);
      rkPlace(B, rkPiece('fxblock', () => [RKP(BOX(0.52, 0.06, 0.62), 'sheet', 0, 0.78, 0, { rx: 0.15 }), RKP(BOX(0.4, 0.76, 0.4), 'gun', 0, 0.38, 0), RKP(BOX(0.14, 0.045, 0.006), 'blueLed', 0, 0.58, 0.204)]), p[0], 0, p[1], fxRy([X.ax[0] * -far, X.ax[1] * -far])); }
    // the rim stops you walking into the water
    const Qr = rkRect(c, X.ax, X.ny, L + rimW * 2, W + rimW * 2); Qr.forEach((p, i) => { const q = Qr[(i + 1) % 4]; R.segs.push([p[0], p[1], q[0], q[1], 0.2]); });
    if (R.rects) R.rects.push([c[0], c[1], X.ax[0], X.ax[1], X.ny[0], X.ny[1], L / 2 + rimW, W / 2 + rimW]);
    R.lights.push([c[0], c[1], 0.65, -1], [c[0] + X.ax[0] * L * 0.32, c[1] + X.ax[1] * L * 0.32, 0.50, -1], [c[0] - X.ax[0] * L * 0.32, c[1] - X.ax[1] * L * 0.32, 0.50, -1]); R.pool = { L, W };
    return [{ k: 'alc', Q: Qc, c, t: X.ax, nI: X.ny, w: L + 2.4, d: W + 2.4 }];
  }
  return [];
}
// the transporter pad in the middle of the room
function fxPadCentre(R, B) {
  const X = fxAxes(R.wp), inside = fxIn(R), lane = fxLane(R), rr = 1.7;
  for (const off of [0, 1.5, -1.5, 3, -3]) { const c = X.at((X.e[0] + X.e[1]) / 2 + off, (X.e[2] + X.e[3]) / 2), Q = rkRect(c, X.ax, X.ny, rr * 2 + 0.5, rr * 2 + 1.0), Qc = rkRect(c, X.ax, X.ny, rr * 2 + 2.4, rr * 2 + 2.4);
    if (!rkRectIn(Qc, inside) || rkOverlap(Qc, lane)) continue;
    const f = [R.dW[0] - c[0], R.dW[1] - c[1]], fl = Math.hypot(f[0], f[1]) || 1;
    rkPlace(B, fxPad(rr), c[0], 0, c[1], fxRy([f[0] / fl, f[1] / fl])); R.obs.push({ x: c[0], z: c[1], r: rr + 0.05 }); if (R.rects) R.rects.push([c[0], c[1], 1, 0, 0, 1, rr, rr]);
    R.lights.push([c[0], c[1], 0.65, -1]); return [{ k: 'alc', Q: Qc, c, t: X.ax, nI: X.ny, w: rr * 2 + 2.4, d: rr * 2 + 2.4 }]; }
  return [];
}

// ---------- Deck 4 Barber & Salon pieces (4-shop03) ----------
const fxSalonStation = (w, d) => rkPiece(`fxsalon:${f2(w)}:${f2(d)}`, () => {
  const L = [], zW = -d / 2 + 0.04, n = Math.max(1, Math.min(2, Math.floor(w / 1.15)));
  // vanity counter with drawer cabinets, stone countertop, and glowing backlit mirrors
  L.push(
    RKP(BOX(w - 0.08, 0.78, 0.44), 'cabDark', 0, 0.39, zW + 0.22),
    RKP(RBOX(w, 0.045, 0.50, 0.01), 'stone', 0, 0.80, zW + 0.25),
    RKP(BOX(w - 0.06, 0.018, 0.012), 'bronze', 0, 0.76, zW + 0.49),
  );
  for (let i = 0; i < n; i++) {
    const sx = n === 1 ? 0 : (i === 0 ? -w * 0.26 : w * 0.26);
    // backlit vanity mirror
    L.push(
      RKP(BOX(0.92, 1.14, 0.035), 'cabDark', sx, 1.56, zW + 0.02),
      RKP(BOX(0.84, 1.06, 0.012), 'plastic', sx, 1.56, zW + 0.042),
      RKP(BOX(0.022, 1.02, 0.014), 'glowWarm', sx - 0.44, 1.56, zW + 0.046),
      RKP(BOX(0.022, 1.02, 0.014), 'glowWarm', sx + 0.44, 1.56, zW + 0.046),
      // recessed ceramic styling basin + chrome faucet + grooming bottles
      RKP(RBOX(0.36, 0.06, 0.28, 0.03), 'ceramic', sx - 0.14, 0.84, zW + 0.28),
      RKP(CYL(0.014, 0.014, 0.16, 8), 'chrome', sx - 0.14, 0.91, zW + 0.13),
      RKP(CYL(0.010, 0.010, 0.10, 8), 'chrome', sx - 0.14, 0.98, zW + 0.18, { rx: Math.PI / 2 }),
      RKP(CYL(0.028, 0.032, 0.15, 8), 'binBlue', sx + 0.18, 0.90, zW + 0.16),
      RKP(CYL(0.024, 0.026, 0.12, 8), 'peach', sx + 0.26, 0.885, zW + 0.18),
      RKP(CYL(0.022, 0.022, 0.10, 8), 'bottle', sx + 0.33, 0.875, zW + 0.15),
    );
    // hydraulic swivel barber chair facing the mirror
    const cz = zW + 0.98;
    L.push(
      RKP(CYL(0.28, 0.30, 0.035, 18), 'chrome', sx, 0.018, cz),
      RKP(CYL(0.055, 0.055, 0.42, 12), 'chrome', sx, 0.24, cz),
      RKP(RBOX(0.54, 0.11, 0.50, 0.04), 'dcRed', sx, 0.50, cz),
      RKP(RBOX(0.52, 0.54, 0.11, 0.04), 'dcRed', sx, 0.80, cz + 0.23, { rx: 0.12 }),
      RKP(RBOX(0.24, 0.14, 0.09, 0.03), 'dcRed', sx, 1.15, cz + 0.28, { rx: 0.12 }),
      RKP(CYL(0.014, 0.014, 0.14, 6), 'chrome', sx, 1.07, cz + 0.26),
      RKP(BOX(0.06, 0.04, 0.46), 'chrome', sx - 0.29, 0.68, cz + 0.02),
      RKP(BOX(0.06, 0.04, 0.46), 'chrome', sx + 0.29, 0.68, cz + 0.02),
      RKP(BOX(0.03, 0.20, 0.03), 'chrome', sx - 0.29, 0.58, cz - 0.18),
      RKP(BOX(0.03, 0.20, 0.03), 'chrome', sx + 0.29, 0.58, cz - 0.18),
      RKP(BOX(0.42, 0.025, 0.14), 'chrome', sx, 0.24, cz - 0.32),
      RKP(CYL(0.014, 0.014, 0.26, 6), 'chrome', sx - 0.16, 0.35, cz - 0.24, { rx: 0.55 }),
      RKP(CYL(0.014, 0.014, 0.26, 6), 'chrome', sx + 0.16, 0.35, cz - 0.24, { rx: 0.55 }),
    );
  }
  return L;
});
const fxWashStation = (w, d) => rkPiece(`fxwash:${f2(w)}:${f2(d)}`, () => {
  const L = [], zW = -d / 2 + 0.04;
  // towel cabinet & backlit salon service menu
  L.push(
    RKP(BOX(w - 0.1, 0.90, 0.42), 'cabDark', 0, 0.45, zW + 0.21),
    RKP(RBOX(w, 0.04, 0.46, 0.01), 'stone', 0, 0.92, zW + 0.23),
  );
  // neatly folded white & blue salon towels stacked in open shelves
  [-0.36, 0.36].forEach((tx) => {
    L.push(
      RKP(RBOX(0.48, 0.36, 0.42, 0.06), 'ceramic', tx, 0.88, zW + 0.48),
      RKP(CYL(0.014, 0.014, 0.15, 8), 'chrome', tx, 1.01, zW + 0.30),
      // reclined wash chair backing into the bowl
      RKP(CYL(0.22, 0.24, 0.03, 14), 'gunDark', tx, 0.015, zW + 0.96),
      RKP(RBOX(0.48, 0.10, 0.46, 0.03), 'uph', tx, 0.44, zW + 0.96),
      RKP(RBOX(0.48, 0.44, 0.10, 0.03), 'uph', tx, 0.66, zW + 0.72, { rx: -0.45 }),
    );
  });
  // upper wall towel shelf + salon service display
  L.push(RKP(BOX(w - 0.2, 0.035, 0.28), 'woodLight', 0, 1.48, zW + 0.15));
  for (let x = -w / 2 + 0.28; x < w / 2 - 0.2; x += 0.26) {
    L.push(RKP(RBOX(0.20, 0.08, 0.22, 0.02), 'sheet', x, 1.54, zW + 0.16), RKP(RBOX(0.19, 0.07, 0.21, 0.02), 'binBlue', x, 1.62, zW + 0.16));
  }
  if (w >= 1.3) rkScreen(L, Math.min(w - 0.4, 1.15), 0.36, 0, 2.04, zW + 0.04, null, 'shopScr');
  return L;
});

// ---------- the kinds ----------
Object.assign(RK_WFIT, { sofa: [2.0, 0.95], arm: [1.8, 0.95], planter: [1.2, 0.7], bar: [3.0, 1.9], emitter: [2.4, 0.12], piano: [1.6, 1.2], bigscr: [2.4, 0.5], carrels: [2.9, 1.3], salonst: [2.4, 1.45], washst: [1.8, 1.35] });
Object.assign(RK_WFALL, { sofa: ['arm', 'planter'], arm: ['planter'], bar: ['counter', 'dshelf'], piano: ['sofa', 'cabinet'], bigscr: ['sofa', 'planter'], carrels: ['bookcase', 'cabinet'], emitter: [], salonst: ['washst', 'counter', 'sofa'], washst: ['counter', 'cabinet'] });
Object.assign(RK_ISL, { cafe: [0.8, 0.8, 2.2, 2.2], game: [1.2, 1.2, 2.6, 2.6], lset: [2.0, 2.8, 2.4, 3.2], music: [2.2, 1.5, 2.6, 2.4] });
RK_FX.piece = { sofa: (o) => fxSofa(o.w, o.d), arm: (o) => fxArmchairs(o.w, o.d), planter: (o) => fxPlanter(o.w, o.d), bar: (o) => fxBar(o.w, o.d), emitter: (o) => fxEmitter(o.w, o.d), piano: (o) => fxPiano(o.w, o.d),
  bigscr: (o, R) => fxBigScreen(o.w, o.d, R && R.kind === 'games' ? 'cinemaScr' : 'chartScr'), carrels: (o) => fxCarrels(o.w, o.d), salonst: (o) => fxSalonStation(o.w, o.d), washst: (o) => fxWashStation(o.w, o.d), cafe: () => fxCafe(0.8), game: () => fxGameTable(), lset: () => fxLoungeSet(), music: () => fxMusic() };
Object.assign(RK_WK, {
  lounge: { wall: [[0.2, 'sofa'], [0.4, 'planter'], [0.7, 'arm'], [1, 'sofa']], isl: [['lset', 3], ['cafe', 8]], min: 30, walls: 'hosp', floor: 'hospCarpet' },
  arrivals: { wall: [[0.15, 'planter'], [0.45, 'counter'], [0.8, 'sofa'], [1, 'arm']], isl: [['lset', 2]], min: 30, walls: 'hosp', floor: 'hospCarpet' },
  cafe: { wall: [[0.5, 'bar'], [0.8, 'sofa'], [1, 'planter']], isl: [['cafe', 12]], min: 12, walls: 'hosp', floor: 'hospCarpet' },
  salon: { wall: [[0.52, 'salonst'], [0.76, 'washst'], [0.9, 'sofa'], [1, 'planter']], isl: [['lset', 1]], min: 18, walls: 'hosp', floor: 'wetFloor' },
  bar: { wall: [[0.45, 'bar'], [0.75, 'sofa'], [1, 'arm']], isl: [['cafe', 10], ['lset', 2]], min: 20, walls: 'hosp', floor: 'hospCarpet' },
  games: { wall: [[0.3, 'bigscr'], [0.7, 'sofa'], [1, 'cabinet']], isl: [['game', 10]], min: 20, walls: 'hosp', floor: 'hospCarpet' },
  music: { wall: [[0.3, 'piano'], [0.6, 'cabinet'], [1, 'sofa']], isl: [['music', 3]], min: 20, walls: 'hosp', floor: 'hospCarpet' },
  library: { wall: [[0.2, 'bookcase'], [0.45, 'carrels'], [0.8, 'bookcase'], [1, 'arm']], isl: [['meet', 4], ['lset', 2]], min: 30, walls: 'hosp', floor: 'hospCarpet' },
  holo: { wall: [[0.06, 'console'], [1, 'emitter']], isl: [], min: 1e9, floor: 'plate', work: true }, // (a control panel by the door: Designer, Dec 2)
  theatre: { wall: [[1, 'planter']], isl: [], min: 1e9, walls: 'hosp', floor: 'hospCarpet', centre: fxAudience(6.0, 2.6, (w, d) => fxStage(w, d), 4.2, 0.75, 1.05, (w) => fxSeats(w)) },
  chapel: { wall: [[1, 'planter']], isl: [], min: 1e9, walls: 'hosp', floor: 'hospCarpet', centre: fxAudience(3.6, 1.6, (w, d) => fxAltar(w, d), 3.0, 0.6, 1.2, (w) => fxPew(w)) },
  pool: { wall: [[0.3, 'planter'], [1, 'sofa']], isl: [], min: 1e9, floor: 'wetFloor', walls: 'wet', centre: fxPool },
  tport: { wall: [[0.25, 'console'], [0.6, 'rack'], [1, 'mcab']], isl: [], min: 1e9, floor: 'plate', work: true, centre: fxPadCentre },
});
// what a look at the room tells you (no controls: Designer, Dec 2)
const fxInfo = (role, note) => ({ role, note });
Object.assign(RK_FX.info, {
  lounge: fxInfo('Crew recreation', 'Open to all hands off watch.'), arrivals: fxInfo('Arrivals and customs', 'Where visitors come aboard from the docking port.'),
  cafe: fxInfo('Ship’s services', 'Coffee, tea and pastries round the clock.'), salon: fxInfo('Barber and salon', 'Styling stations, wash basins and grooming services.'), bar: fxInfo('Crew recreation', 'A quieter lounge for conversation.'),
  games: fxInfo('Crew recreation', 'Cards, board games and the ring-board league.'), music: fxInfo('Crew recreation', 'Rehearsal space; instruments signed out from the lockers.'),
  library: fxInfo('Ship’s library', 'Reading room, study carrels and archive terminals.'), holo: fxInfo('Holo-simulator', 'Emitter grid idle. Programs are booked through the simulators’ control room.'),
  theatre: fxInfo('Ship’s theatre', 'Films, talks and concerts.'), chapel: fxInfo('Chapel', 'A quiet room for every faith.'),
  pool: fxInfo('Pool hall', 'A 20 m lap pool, four lanes.'), tport: fxInfo('Transporter room', 'Seven-pad personnel dais and dual cargo pads; pattern buffers clear.'),
});
// Deck 4
Object.assign(RK_FX.rooms, {
  '4-arr-s': 'arrivals', '4-arr-p': 'arrivals', '4-holo1': 'holo', '4-holo2': 'holo', '4-holo3': 'holo', '4-holo4': 'holo', '4-library': 'library', '4-shop01': 'cafe', '4-shop03': 'salon',
  '4-theatre': 'theatre', '4-rec01': 'games', '4-rec02': 'music', '4-rec03': 'wshop', '4-rec04': 'bar', '4-chapel': 'chapel', '4-pool': 'pool', // ('4-tport1' is a hero room now: fxHeroTport1, below)

});

// ---------- Deck 5 (batch 2): ordnance, the marines' quarter, gyms, cargo ----------
const fxCasing = (L, x, y, z, len, ry) => { const c = Math.cos(ry || 0), s = Math.sin(ry || 0), at = (o) => [x + s * o, z + c * o];
  const [a, b] = [at(0), at(len / 2 - 0.18)], [n0] = [at(-len / 2 + 0.12)]; L.push(RKP(CYL(0.26, 0.26, len - 0.5, 16), 'gun', a[0], y, a[1], { rx: Math.PI / 2, ry: ry || 0 }),
    RKP(CYL(0.02, 0.26, 0.36, 16), 'gun', b[0], y, b[1], { rx: Math.PI / 2, ry: ry || 0 }), RKP(CYL(0.27, 0.27, 0.06, 16), 'hazard', a[0], y, a[1], { rx: Math.PI / 2, ry: ry || 0 }),
    RKP(CYL(0.2, 0.24, 0.16, 16), 'gunDark', n0[0], y, n0[1], { rx: Math.PI / 2, ry: ry || 0 })); };
const fxTorpedo = () => rkPiece('fxtorp', () => { const L = [RKP(BOX(0.9, 0.3, 2.4), 'gunDark', 0, 0.35, 0), RKP(BOX(0.7, 0.08, 2.2), 'hazard', 0, 0.54, 0)];
  [-0.9, 0.9].forEach((z) => L.push(RKP(BOX(0.7, 0.24, 0.12), 'gun', 0, 0.66, z), RKP(CYL(0.1, 0.1, 0.08, 12), 'rubber', -0.35, 0.1, z, { rz: Math.PI / 2 }), RKP(CYL(0.1, 0.1, 0.08, 12), 'rubber', 0.35, 0.1, z, { rz: Math.PI / 2 })));
  fxCasing(L, 0, 0.92, 0, 2.6, 0); return L; });
const fxTorpRack = (w, d) => rkPiece(`fxtrack:${f2(w)}:${f2(d)}`, () => { const L = [RKP(BOX(w, 2.3, 0.04), 'gunDark', 0, 1.15, -d / 2 + 0.02)];
  [-1, 1].forEach((sx) => L.push(RKP(BOX(0.08, 2.3, d), 'gun', sx * (w / 2 - 0.04), 1.15, 0))); [0.55, 1.25, 1.95].forEach((y, i) => { L.push(RKP(BOX(w, 0.05, d), 'gun', 0, y - 0.31, 0)); if (i < 3) fxCasing(L, 0, y, 0, Math.min(w - 0.2, 2.6), Math.PI / 2); });
  L.push(RKP(BOX(0.4, 0.12, 0.006), 'sheet', -w / 2 + 0.35, 2.2, d / 2 + 0.001)); return L; });
const fxTreadmill = () => rkPiece('fxtread', () => [RKP(BOX(0.8, 0.18, 1.8), 'gunDark', 0, 0.09, 0), RKP(BOX(0.6, 0.02, 1.5), 'rubber', 0, 0.19, 0.05), RKP(BOX(0.05, 1.1, 0.05), 'steel', -0.35, 0.65, -0.8),
  RKP(BOX(0.05, 1.1, 0.05), 'steel', 0.35, 0.65, -0.8), RKP(BOX(0.76, 0.3, 0.12), 'gun', 0, 1.25, -0.82, { rx: 0.4 }), RKP(BOX(0.4, 0.18, 0.005), 'black', 0, 1.27, -0.76, { rx: 0.4 }), RKP(BOX(0.08, 0.03, 0.004), 'greenLed', 0.1, 1.2, -0.75, { rx: 0.4 })]);
const fxWeightBench = () => rkPiece('fxwbench', () => { const L = [RKP(RBOX(0.32, 0.08, 1.2, 0.03), 'uph', 0, 0.46, 0.1), RKP(BOX(0.06, 0.42, 0.06), 'gunDark', 0, 0.21, 0.5), RKP(BOX(0.06, 0.42, 0.06), 'gunDark', 0, 0.21, -0.3)];
  [-0.55, 0.55].forEach((x) => L.push(RKP(BOX(0.06, 1.2, 0.06), 'steel', x, 0.6, -0.45))); L.push(RKP(CYL(0.016, 0.016, 1.8, 8), 'chrome', 0, 1.05, -0.45, { rz: Math.PI / 2 }));
  [-0.75, 0.75].forEach((x) => L.push(RKP(CYL(0.2, 0.2, 0.05, 16), 'rubber', x, 1.05, -0.45, { rz: Math.PI / 2 }), RKP(CYL(0.16, 0.16, 0.04, 16), 'rubber', x * 0.92, 1.05, -0.45, { rz: Math.PI / 2 })));
  L.push(RKP(BOX(1.4, 0.006, 1.6), 'rubber', 0, 0.003, 0)); return L; });
const fxDumbbells = (w, d) => rkPiece(`fxdumb:${f2(w)}:${f2(d)}`, () => { const L = [RKP(BOX(w, 0.06, d), 'gunDark', 0, 0.45, 0), RKP(BOX(w, 0.06, d), 'gunDark', 0, 0.85, -0.05), RKP(BOX(w, 1.6, 0.04), 'mirror', 0, 1.6, -d / 2 + 0.02)];
  [-1, 1].forEach((sx) => L.push(RKP(BOX(0.05, 0.9, d), 'gun', sx * (w / 2 - 0.03), 0.45, 0)));
  for (let x = -w / 2 + 0.15; x < w / 2 - 0.1; x += 0.2) [[0.5, 0.06], [0.9, -0.05]].forEach(([y, z], k) => { const r = 0.05 + (x + w) * 0.012 + k * 0.01; L.push(RKP(CYL(0.012, 0.012, 0.3, 6), 'chrome', x, y + r, z, { rz: Math.PI / 2 }), RKP(CYL(r, r, 0.05, 10), 'rubber', x - 0.1, y + r, z, { rz: Math.PI / 2 }), RKP(CYL(r, r, 0.05, 10), 'rubber', x + 0.1, y + r, z, { rz: Math.PI / 2 })); });
  return L; });
const fxGunRack = (w, d) => rkPiece(`fxgun:${f2(w)}:${f2(d)}`, () => { const L = [RKP(BOX(w, 2.1, 0.04), 'gunDark', 0, 1.05, -d / 2 + 0.02), RKP(BOX(w, 0.1, d), 'gun', 0, 0.05, 0), RKP(BOX(w, 0.05, d), 'gun', 0, 1.9, 0), RKP(BOX(w, 0.08, 0.035), 'hazard', 0, 2.0, -d / 2 + 0.05)];
  for (let x = -w / 2 + 0.14; x < w / 2 - 0.1; x += 0.18) L.push(RKP(BOX(0.07, 0.95, 0.12), 'gunDark', x, 0.75, -d / 2 + 0.12), RKP(BOX(0.06, 0.28, 0.2), 'gun', x, 0.4, -d / 2 + 0.16), RKP(BOX(0.04, 0.06, 0.04), 'amberLed', x, 1.28, -d / 2 + 0.1));
  L.push(RKP(BOX(w - 0.1, 0.03, d - 0.05), 'steel', 0, 1.4, 0), RKP(BOX(w - 0.2, 0.4, 0.02), { mat: 'glass' }, 0, 1.65, d / 2 - 0.02));
  for (let x = -w / 2 + 0.2; x < w / 2 - 0.15; x += 0.22) L.push(RKP(BOX(0.16, 0.1, 0.22), 'gunDark', x, 1.47, -0.02)); return L; });
const fxBiobed = () => rkPiece('fxbio', () => { const L = [RKP(BOX(0.7, 0.55, 1.6), 'slatePlinth', 0, 0.275, 0.05), RKP(RBOX(0.84, 0.05, 2.02, 0.015), 'steel', 0, 0.55, 0.05),
  RKP(RBOX(0.82, 0.12, 2.0, 0.05), 'sheet', 0, 0.63, 0.05), RKP(RBOX(0.5, 0.1, 0.35, 0.04), 'pillow', 0, 0.73, -0.8), RKP(BOX(0.82, 0.9, 0.12), 'slatePlinth', 0, 1.0, -1.02)];
  rkScreen(L, 0.58, 0.34, 0, 1.2, -0.952, null, 'labScr'); return L; });
const fxTargets = (w, d) => rkPiece(`fxtgt:${f2(w)}:${f2(d)}`, () => { const L = [RKP(BOX(w, STD.room.h - 0.1, 0.1), 'gunDark', 0, STD.room.h / 2, -d / 2 + 0.05), RKP(BOX(w, 0.5, d), 'crateDark', 0, 0.25, 0)];
  for (let x = -w / 2 + 0.6; x < w / 2 - 0.3; x += 1.2) L.push(RKP(BOX(0.6, 0.9, 0.03), 'sheet', x, 1.45, -d / 2 + 0.13), RKP(CYL(0.2, 0.2, 0.01, 20), 'dcRed', x, 1.55, -d / 2 + 0.15, { rx: Math.PI / 2 }), RKP(CYL(0.08, 0.08, 0.012, 16), 'sheet', x, 1.55, -d / 2 + 0.155, { rx: Math.PI / 2 }));
  return L; });
const fxBooths = (w) => rkPiece(`fxbooth:${f2(w)}`, () => { const L = [RKP(BOX(w, 1.05, 0.08), 'gun', 0, 0.525, 0.2), RKP(BOX(w, 0.04, 0.4), 'gunDark', 0, 1.07, 0.05)];
  for (let x = -w / 2; x <= w / 2 + 0.01; x += 1.2) L.push(RKP(BOX(0.05, 1.9, 0.9), 'workPanel', x, 0.95, -0.25));
  for (let x = -w / 2 + 0.6; x < w / 2; x += 1.2) L.push(RKP(BOX(0.3, 0.05, 0.2), 'gunDark', x, 1.12, 0.05), RKP(BOX(0.06, 0.02, 0.004), 'greenLed', x + 0.1, 1.0, 0.242));
  return L; });
// a firing range: targets across the far end, one row of booths well back from them
const fxRange = (R, B) => { const X = fxAxes(R.wp), inside = fxIn(R), lane = fxLane(R), out = [];
  const E = fxEnd(R, B, X, inside, lane, 8.0, 0.8, (w, d) => fxTargets(w, d), 3.0); if (!E) return out; out.push(E.o);
  const len = X.e[1] - X.e[0]; fxRows(R, B, X, inside, lane, E.a - E.sg * Math.max(5, len * 0.6), E.sg, [-E.f[0], -E.f[1]], 4.8, 1.0, 99, (w) => fxBooths(w), out); return out; };
Object.assign(RK_WFIT, { trackT: [3.0, 1.1], dumb: [1.8, 0.7], gunrack: [1.6, 0.6] });
Object.assign(RK_WFALL, { trackT: ['rack', 'mcab'], dumb: ['cabinet'], gunrack: ['cabinet', 'dcrack'] });
Object.assign(RK_ISL, { torp: [0.9, 2.6, 1.8, 3.4], tread: [0.8, 1.8, 1.4, 2.4], wbench: [1.4, 1.6, 2.0, 2.2], bio: [0.82, 2.1, 2.0, 2.9] });
Object.assign(RK_FX.piece, { trackT: (o) => fxTorpRack(o.w, o.d), dumb: (o) => fxDumbbells(o.w, o.d), gunrack: (o) => fxGunRack(o.w, o.d), torp: () => fxTorpedo(), tread: () => fxTreadmill(), wbench: () => fxWeightBench(), bio: () => fxBiobed() });
Object.assign(RK_WK, {
  torpedo: { wall: [[0.2, 'console'], [0.6, 'trackT'], [0.8, 'mcab'], [1, 'trackT']], isl: [['torp', 4]], min: 30, floor: 'plate', work: true },
  magazine: { wall: [[1, 'trackT']], isl: [['torp', 8]], alt: 'rack2', min: 30, floor: 'plate', work: true },
  gym: { wall: [[0.3, 'dumb'], [0.6, 'cabinet'], [1, 'dumb']], isl: [['tread', 6], ['wbench', 6]], min: 20, floor: 'plate' },
  carto: { wall: [[0.5, 'bigscr'], [0.8, 'console'], [1, 'bigscr']], isl: [['meet', 2]], min: 30, walls: 'sci', floor: 'sciFloor' },
  armory: { wall: [[0.4, 'gunrack'], [0.6, 'console'], [1, 'gunrack']], isl: [['crates', 4]], min: 30, floor: 'plate', work: true },
  aid: { wall: [[0.3, 'cabinet'], [0.7, 'lbench'], [1, 'cabinet']], isl: [['bio', 4]], min: 20, walls: 'sci', floor: 'sciFloor' },
  range: { wall: [[1, 'gunrack']], isl: [], min: 1e9, floor: 'plate', work: true, centre: fxRange },
  security: { wall: [[0.3, 'gunrack'], [0.6, 'wdesk'], [1, 'cabinet']], isl: [['deskpair', 3]], min: 30 },
  cargo: { wall: [[1, 'rack']], isl: [['crates', 99]], alt: 'rack2', min: 28, floor: 'plate', work: true },
});
Object.assign(RK_FX.info, {
  torpedo: fxInfo('Forward torpedo room', 'Tubes 1 and 2, loaded from the magazine next door.'), magazine: fxInfo('Torpedo magazine', 'Rounds in their racks; the hoist goes down to torpedo loading on Deck 6.'),
  gym: fxInfo('Gym', 'Cardio and weights.'), carto: fxInfo('Stellar cartography', 'Charts and sensor analysis.'), armory: fxInfo('Armory', 'Small arms, signed out under the duty officer.'),
  aid: fxInfo('Aid station', 'First aid and triage for the marines.'), range: fxInfo('Firing range', 'Phaser qualification, low power.'), security: fxInfo('Ship’s security', 'Duty office and the main armory.'), cargo: fxInfo('Cargo bay', 'Racks and pallets; a freight lift to Deck 6.'),
});
Object.assign(RK_FX.rooms, {
  '5-torp': 'torpedo', '5-mag': 'magazine', '5-gym2': 'gym', '5-day': 'lounge', '5-carto': 'carto', '5-armory': 'armory', '5-aid': 'aid', '5-margym': 'gym', '5-range': 'range',
  '5-assault': 'tport', '5-security': 'security', '5-cargo': 'cargo',
});

// ---------- Decks 6 and 9 (batch 3): the ready room, torpedo loading, hydroponics, life support, the brig, shuttle maintenance ----------
// (the fusion plant opens only off main engineering's aft wall, and leads on to the impulse room: it goes with the tall
// rooms' pass)
const fxGrow = () => rkPiece('fxgrow', () => { const L = [RKP(BOX(1.12, 0.12, 3.82), 'slatePlinth', 0, 0.06, 0), RKP(BOX(1.1, 0.58, 3.8), 'workPanel', 0, 0.41, 0), RKP(BOX(1.0, 0.04, 3.7), 'crateDark', 0, 0.72, 0)], r = mulberry(83), cols = ['binGreen', 'leafBright', 'olive'];
  for (let z = -1.68; z <= 1.69; z += 0.34) for (const x of [-0.28, 0.28]) { const sc = 0.75 + r() * 0.45;
    for (let k = 0; k < 3; k++) { const a = k * (Math.PI * 2 / 3) + r() * 0.5, rad = 0.06 * sc;
      L.push(RKP(BOX(0.08 * sc, 0.014 * sc, (0.19 + r() * 0.07) * sc), cols[(k + Math.floor(r() * 3)) % 3], x + Math.sin(a) * rad, 0.78 + (0.06 + r() * 0.07) * sc, z + Math.cos(a) * rad, { rx: 0.48 + r() * 0.3, ry: a })); }
    L.push(RKP(new THREE.OctahedronGeometry(0.08 * sc, 1).scale(1.1, 0.65, 1.1), cols[r() < 0.55 ? 1 : 0], x, 0.85 + 0.06 * sc, z)); }
  [-0.6, 0.6].forEach((x) => L.push(RKP(BOX(0.04, 1.4, 0.04), 'steel', x, 1.4, -1.8), RKP(BOX(0.04, 1.4, 0.04), 'steel', x, 1.4, 1.8)));
  L.push(RKP(BOX(1.2, 0.06, 3.7), 'gun', 0, 2.1, 0), RKP(BOX(1.0, 0.01, 3.5), 'glowWarm', 0, 2.065, 0), RKP(BOX(0.9, 0.05, 0.05), 'binBlue', 0, 0.75, -1.88)); return L; });
const fxCell = (w, d) => rkPiece(`fxcell:${f2(w)}:${f2(d)}`, () => { const H = STD.room.h, L = [RKP(BOX(0.06, H, d), 'workPanel', -w / 2 + 0.03, H / 2, 0), RKP(BOX(0.06, H, d), 'workPanel', w / 2 - 0.03, H / 2, 0),
  RKP(RBOX(w - 0.3, 0.45, 0.75, 0.02), 'cab', -0.1, 0.225, -d / 2 + 0.42), RKP(RBOX(w - 0.4, 0.1, 0.7, 0.03), 'navy', -0.1, 0.5, -d / 2 + 0.42), RKP(RBOX(0.4, 0.42, 0.5, 0.06), 'ceramic', w / 2 - 0.32, 0.21, -d / 2 + 0.3)];
  L.push(RKP(BOX(w, 0.12, 0.2), 'gun', 0, 0.06, d / 2 - 0.1), RKP(BOX(w, 0.14, 0.2), 'gun', 0, H - 0.07, d / 2 - 0.1), RKP(BOX(w - 0.12, 0.02, 0.06), 'glowCool', 0, 0.13, d / 2 - 0.1), RKP(BOX(w - 0.12, 0.02, 0.06), 'glowCool', 0, H - 0.15, d / 2 - 0.1),
    RKP(BOX(w - 0.12, H - 0.3, 0.01), { mat: 'glass' }, 0, H / 2, d / 2 - 0.1)); return L; });
Object.assign(RK_WFIT, { cell: [2.2, 2.3] }); Object.assign(RK_WFALL, { cell: ['console'] });
Object.assign(RK_ISL, { grow: [1.2, 3.8, 2.4, 4.4] });
Object.assign(RK_FX.piece, { cell: (o) => fxCell(o.w, o.d), grow: () => fxGrow() });
Object.assign(RK_WK, {
  ready: { wall: [[0.3, 'trackT'], [0.5, 'bigscr'], [0.8, 'sofa'], [1, 'cabinet']], isl: [['meet', 2], ['torp', 2]], min: 30 },
  hydro: { wall: [[1, 'planter']], isl: [['grow', 99]], min: 20, walls: 'sci', floor: 'wetFloor' },
  brig: { wall: [[0.15, 'console'], [1, 'cell']], isl: [], min: 1e9, floor: 'plate', work: true },
});
Object.assign(RK_FX.info, { ready: fxInfo('Pilots’ ready room', 'Briefings, and fighter ordnance on its trolleys.'), hydro: fxInfo('Hydroponics', 'Food and air, in two bays.'),
  brig: fxInfo('Brig', 'Cells empty; force fields on standby.') });
Object.assign(RK_FX.rooms, { '6-ord': 'ready', '6-tload': 'torpedo', '6-hydro': 'hydro', '6-life': 'mach', '9-brig': 'brig', '9-smaint': 'wshop' });

// ---------- Deck 4 Transporter Room 1 hero build (matching Deck 6 Transporter Room + two full-size cargo pads) ----------
const FX_TP4_MATS = {};
function fxTp4SignTex(key, w, h, fn) {
  if (FX_TP4_MATS[key]) return FX_TP4_MATS[key];
  const c = cnv(w, h), g = c.getContext('2d');
  g.fillStyle = '#04080e'; g.fillRect(0, 0, w, h);
  fn(g, w, h);
  return (FX_TP4_MATS[key] = new THREE.MeshBasicMaterial({ map: tex(c), toneMapped: false }));
}
function fxHeroTport1(R, B, M) {
  const H = STD.room.h, T = new THREE.Group(), lit = BAKE.decks[R.n] && BAKE.decks[R.n].ok;
  const pMat = (m) => (lit && m.isMeshStandardMaterial ? bakeFor(m, 'pr') : m);
  // every piece goes into T and is merged at the end into one mesh per material (kitMergeGroup), so the room's few
  // hundred fittings cost about fifteen draw calls
  const addM = (geo, mat, x, y, z, rx, ry) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    if (rx && ry) m.rotation.order = 'YXZ';
    if (rx) m.rotation.x = rx;
    if (ry) m.rotation.y = ry;
    T.add(m);
    return m;
  };
  // shell in roomkit buffers so walls/floor/ceiling get clean baked-probe lighting + door cutout (the wall image made once)
  const tWall = FX_TP4_MATS.wall || (FX_TP4_MATS.wall = typeof roomWallMat === 'function' ? roomWallMat(H, 'tport') : M.work);
  rkFlat(B, 'plate', R.wp, 0.003, 1, 1.2);
  rkFlat(B, 'ceil', R.wp, H, -1, 1.2);
  rkWalls(R, B, tWall);
  // ceiling light coffers across the spacious 18 m x 18 m chamber
  for (let x = -6.4; x <= 6.5; x += 4.2) for (let z = -9.2; z <= 3.0; z += 4.0) {
    if (!rkInPoly(R.wp, x, z)) continue;
    rkBox(B, 'gunDark', x, H - 0.015, z, 1.5, 0.032, 0.56, 0);
    rkBox(B, 'glowCool', x, H - 0.028, z, 1.32, 0.02, 0.40, 0);
    R.lights.push([x, z, 1.15]);
  }
  const hasTP = typeof TPM !== 'undefined' && typeof ENGM !== 'undefined';
  const mSteel = hasTP ? TPM.steel : M.steel, mDark = hasTP ? ENGM.dark : M.gunDark, mTread = hasTP ? ENGM.tread : M.gun;
  const mPad = hasTP ? TPM.pad : M.glowCool, mDais = hasTP ? TPM.dais : M.steel, mEmit = hasTP ? TPM.emit : M.glowCool;
  const mIce = hasTP ? TPM.ice : M.glowCool, mIceDim = hasTP ? TPM.iceDim : M.binBlue, mAmb = hasTP ? TPM.amber : M.amberLed;
  const mPanel = hasTP ? TPM.panel : M.gun, mHaz = hasTP ? ENGM.haz : M.hazard, mCrate = hasTP ? TPM.crate : M.crate;
  // 1) 7-pad circular personnel transporter dais (port-forward focal point, directly ahead of entry door at x = -2.6, z = +4.6)
  const px = -3.0, pz = -5.6, r1 = 2.45, r2 = 1.95, h1 = 0.16, h2 = 0.32;
  addM(new THREE.CylinderGeometry(r1, r1 + 0.03, h1, 64), mSteel, px, h1 / 2, pz);
  addM(new THREE.CylinderGeometry(r2, r2 + 0.02, h2 - h1, 56), mSteel, px, h1 + (h2 - h1) / 2, pz);
  addM(new THREE.RingGeometry(r2, r1, 64), mTread, px, h1 + 0.002, pz, -Math.PI / 2);
  addM(new THREE.CircleGeometry(r2, 64), mDais, px, h2 + 0.002, pz, -Math.PI / 2);
  addM(new THREE.CylinderGeometry(r1 + 0.035, r1 + 0.035, 0.024, 64, 1, true), mIce, px, h1 - 0.03, pz);
  addM(new THREE.CylinderGeometry(r2 + 0.025, r2 + 0.025, 0.020, 56, 1, true), mIce, px, h2 - 0.03, pz);
  addM(new THREE.RingGeometry(r1 + 0.03, r1 + 0.20, 64), mDark, px, 0.006, pz, -Math.PI / 2);
  addM(new THREE.RingGeometry(r1 + 0.20, r1 + 0.23, 64), mIceDim, px, 0.007, pz, -Math.PI / 2);
  addM(new THREE.RingGeometry(r1 - 0.06, r1 - 0.028, 64), mAmb, px, h1 + 0.004, pz, -Math.PI / 2);
  // 7 hexagonal emitter pads + matching overhead ceiling emitter & 7 lenses
  const padPts = [[0, 0]].concat([0, 1, 2, 3, 4, 5].map((k) => [Math.cos((k * 60 + 30) * Math.PI / 180) * 1.15, Math.sin((k * 60 + 30) * Math.PI / 180) * 1.15]));
  padPts.forEach(([ox, oz]) => {
    addM(new THREE.CylinderGeometry(0.50, 0.52, 0.04, 6), mDark, px + ox, h2 + 0.02, pz + oz);
    addM(new THREE.CylinderGeometry(0.43, 0.45, 0.03, 6), mPad, px + ox, h2 + 0.045, pz + oz);
    addM(new THREE.CylinderGeometry(0.47, 0.47, 0.014, 6, 1, true), mIce, px + ox, h2 + 0.044, pz + oz);
    addM(new THREE.CylinderGeometry(0.34, 0.30, 0.07, 6), mDark, px + ox, H - 0.235, pz + oz);
    addM(new THREE.CylinderGeometry(0.26, 0.26, 0.012, 6), mPad, px + ox, H - 0.275, pz + oz);
  });
  addM(new THREE.CylinderGeometry(2.32, 2.20, 0.20, 64), mDark, px, H - 0.10, pz);
  { const u = addM(new THREE.CircleGeometry(2.20, 64), mEmit, px, H - 0.202, pz, Math.PI / 2); u.rotation.z = Math.PI; }
  addM(new THREE.CylinderGeometry(2.205, 2.205, 0.026, 64, 1, true), mIce, px, H - 0.19, pz);
  // curved ribbed back-shroud behind the dais (forward side)
  const sr = 2.85, a0 = 108 * Math.PI / 180, aL = 144 * Math.PI / 180;
  addM(new THREE.CylinderGeometry(sr + 0.08, sr + 0.08, H, 32, 1, true, a0, aL), mPanel, px, H / 2, pz);
  addM(new THREE.CylinderGeometry(sr + 0.03, sr + 0.03, 0.032, 32, 1, true, a0, aL), mIce, px, H - 0.34, pz);
  addM(new THREE.CylinderGeometry(sr + 0.03, sr + 0.03, 0.022, 32, 1, true, a0, aL), mAmb, px, 0.34, pz);
  for (let deg = 108; deg <= 252.1; deg += 12) {
    const t = deg * Math.PI / 180, rx2 = px + sr * Math.sin(t), rz2 = pz + sr * Math.cos(t), ry2 = t + Math.PI;
    addM(BOX(0.10, H, 0.20), mDark, rx2, H / 2, rz2, 0, ry2);
    addM(BOX(0.035, H - 0.90, 0.014), mIce, rx2 - Math.sin(t) * 0.105, H / 2 + 0.08, rz2 - Math.cos(t) * 0.105, 0, ry2);
  }
  R.obs.push({ x: px, z: pz, r: r1 + 0.12 });
  R.lights.push([px, pz, 0.9, -1]);
  // 2) Winged operator transporter console facing the dais (at x = -3.0, z = -0.2)
  const conMat = fxTp4SignTex('tp4_con', 1024, 300, (g, w, h) => {
    elbow(g, 10, 10, 86, 18, 360, 28, true, '#7FD0FF');
    g.fillStyle = '#BFE6FF'; g.font = `700 26px ${DISP}`; g.textBaseline = 'middle'; g.fillText('TRANSPORTER ROOM 1 · TR-1A', 110, 25);
    g.fillStyle = '#F29A3C'; g.fillRect(490, 10, 210, 28);
    g.fillStyle = '#04080e'; g.font = `700 18px ${DISP}`; g.fillText('STANDBY · LOCKED', 506, 25);
    // 7 hex pads schematic
    const cx = 170, cy = 166, hr = 38;
    [[0, 0]].concat([0, 1, 2, 3, 4, 5].map((k) => [Math.cos((k * 60 + 30) * Math.PI / 180) * 1.48, Math.sin((k * 60 + 30) * Math.PI / 180) * 1.48])).forEach(([ox, oy], i) => {
      g.beginPath(); for (let j = 0; j < 6; j++) { const a = Math.PI / 6 + j * Math.PI / 3; g[j ? 'lineTo' : 'moveTo'](cx + ox * hr + hr * 0.62 * Math.cos(a), cy + oy * hr + hr * 0.62 * Math.sin(a)); }
      g.closePath(); g.fillStyle = '#123046'; g.fill(); g.strokeStyle = '#7FD0FF'; g.lineWidth = 2.5; g.stroke();
      g.fillStyle = '#BFE6FF'; g.font = `700 20px ${MONO}`; g.textAlign = 'center'; g.fillText(String(i + 1), cx + ox * hr, cy + oy * hr + 1); g.textAlign = 'left';
    });
    // triple energize slider bars
    ['LOCK', 'PHASE', 'BUFFER'].forEach((lbl, i) => {
      const bx = 340 + i * 94;
      g.fillStyle = '#0c1c2a'; g.fillRect(bx, 58, 62, 198);
      for (let s = 0; s < 12; s++) { g.fillStyle = s < 5 ? '#7FD0FF' : '#193449'; g.fillRect(bx + 5, 240 - s * 15, 52, 11); }
      g.fillStyle = '#BFE6FF'; g.font = `700 16px ${DISP}`; g.textAlign = 'center'; g.fillText(lbl, bx + 31, 274); g.textAlign = 'left';
    });
    [['PERSONNEL', '7 PADS READY'], ['CARGO PAD A', 'CLEAR · STANDBY'], ['CARGO PAD B', 'CG-418 LOCKED'], ['PATTERN BUF', '4 RACKS · 100%']].forEach(([k, v], i) => {
      const y = 78 + i * 48;
      g.fillStyle = '#4D9AD0'; g.font = `700 18px ${DISP}`; g.fillText(k, 650, y);
      g.fillStyle = i === 2 ? '#F29A3C' : '#BFE6FF'; g.font = `600 19px ${MONO}`; g.textAlign = 'right'; g.fillText(v, 995, y); g.textAlign = 'left';
      g.fillStyle = 'rgba(127,208,255,0.22)'; g.fillRect(650, y + 18, 345, 2);
    });
  });
  { const cx = -3.0, cz = -0.15;
    addM(RBOX(2.6, 0.92, 0.78, 0.03), mDark, cx, 0.46, cz);
    addM(RBOX(2.74, 0.08, 0.92, 0.02), mSteel, cx, 0.95, cz);
    addM(BOX(2.4, 0.02, 0.02), mIce, cx, 0.91, cz + 0.45);
    addM(new THREE.PlaneGeometry(2.35, 0.68), conMat, cx, 1.07, cz + 0.02, -1.16);
    // three iconic transporter slider channels on the right half
    [-0.18, 0.0, 0.18].forEach((ox) => addM(BOX(0.045, 0.035, 0.24), mAmb, cx + 0.55 + ox, 1.05, cz + 0.20, 0.42));
    // angled side wing consoles
    [-1, 1].forEach((sd) => {
      addM(RBOX(0.86, 0.90, 0.64, 0.025), mDark, cx + sd * 1.62, 0.45, cz + 0.20, 0, -sd * 0.42);
      addM(BOX(0.76, 0.04, 0.56), mSteel, cx + sd * 1.62, 0.92, cz + 0.20, 0, -sd * 0.42);
      addM(BOX(0.68, 0.015, 0.42), mIceDim, cx + sd * 1.62, 0.95, cz + 0.20, 0, -sd * 0.42);
    });
    R.obs.push({ x: cx - 0.95, z: cz, r: 0.65 }, { x: cx, z: cz, r: 0.65 }, { x: cx + 0.95, z: cz, r: 0.65 }); }
  // 3) TWO full-size square cargo transporter pads on the starboard side (2.5 m x 2.5 m each!)
  [[-7.2, 'CARGO PAD A', false], [-0.4, 'CARGO PAD B', true]].forEach(([czp, lbl, hasCrate]) => {
    const cxp = 4.6, hs = 1.25, hc = 0.10;
    addM(BOX(hs * 2, hc, hs * 2), mSteel, cxp, hc / 2, czp);
    [[0, -hs + 0.07, hs * 2, 0.14], [0, hs - 0.07, hs * 2, 0.14], [-hs + 0.07, 0, 0.14, hs * 2 - 0.28], [hs - 0.07, 0, 0.14, hs * 2 - 0.28]].forEach(([dx, dzz, w2, d2]) => addM(BOX(w2, 0.006, d2), mHaz, cxp + dx, hc + 0.003, czp + dzz));
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => addM(BOX(0.96, 0.024, 0.96), mPad, cxp + a * 0.54, hc + 0.012, czp + b * 0.54));
    // matching overhead square emitter canopy with ice-blue rim
    addM(BOX(hs * 2 + 0.16, 0.18, hs * 2 + 0.16), mDark, cxp, H - 0.09, czp);
    addM(BOX(hs * 2 - 0.18, 0.016, hs * 2 - 0.18), mEmit, cxp, H - 0.185, czp);
    [[0, -hs - 0.04, hs * 2 + 0.16, 0.024], [0, hs + 0.04, hs * 2 + 0.16, 0.024], [-hs - 0.04, 0, 0.024, hs * 2 + 0.16], [hs + 0.04, 0, 0.024, hs * 2 + 0.16]].forEach(([dx, dzz, w2, d2]) => addM(BOX(w2, 0.028, d2), mIce, cxp + dx, H - 0.16, czp + dzz));
    if (hasCrate) {
      addM(RBOX(1.08, 0.86, 0.96, 0.03), mCrate, cxp - 0.12, hc + 0.43, czp + 0.08, 0, 0.14);
      R.obs.push({ x: cxp, z: czp, r: 0.9 });
    }
    R.lights.push([cxp, czp, 0.65, -1]);
  });
  // dual-pad cargo operator console between personnel & cargo zones (x = +1.35, z = -3.8, facing starboard)
  { const cgoMat = fxTp4SignTex('tp4_cgo', 512, 240, (g, w, h) => {
      g.fillStyle = '#F29A3C'; g.fillRect(10, 10, 220, 28); g.fillStyle = '#04080e'; g.font = `700 18px ${DISP}`; g.textBaseline = 'middle'; g.fillText('DUAL CARGO PADS', 24, 24);
      g.fillStyle = '#4D9AD0'; g.fillRect(238, 10, 264, 28);
      [['PAD A · FWD', 'CLEAR · 0 KG', '#7FD0FF'], ['PAD B · AFT', 'CG-418 · 420 KG', '#F29A3C']].forEach(([t, s, col], i) => {
        const y = 56 + i * 86;
        g.strokeStyle = col; g.lineWidth = 2.5; g.strokeRect(14, y, 68, 68);
        g.fillStyle = i ? 'rgba(242,154,60,0.45)' : '#122b3e'; g.fillRect(22, y + 8, 52, 52);
        g.fillStyle = col; g.font = `700 22px ${DISP}`; g.fillText(t, 98, y + 20);
        g.fillStyle = '#BFE6FF'; g.font = `600 19px ${MONO}`; g.fillText(s, 98, y + 50);
      });
    });
    const cx = 1.35, cz = -3.8;
    addM(RBOX(0.76, 0.92, 1.85, 0.025), mDark, cx, 0.46, cz);
    addM(RBOX(0.84, 0.06, 1.92, 0.02), mSteel, cx, 0.95, cz);
    addM(new THREE.PlaneGeometry(1.65, 0.56), cgoMat, cx - 0.04, 1.07, cz, -1.05, -Math.PI / 2);
    R.obs.push({ x: cx, z: cz - 0.45, r: 0.52 }, { x: cx, z: cz + 0.45, r: 0.52 }); }
  // 4) Pattern-buffer rack banks along the port wall (x = -8.52) + illuminated overhead conduits to dais & cargo emitters
  [-8.6, -5.8, -3.0, -0.2].forEach((rz) => {
    addM(BOX(0.68, 2.38, 1.65), mDark, -8.52, 1.19, rz);
    addM(BOX(0.03, 2.02, 1.48), mIceDim, -8.16, 1.18, rz);
    for (let y = 0.42; y <= 1.98; y += 0.31) {
      addM(BOX(0.02, 0.06, 1.16), mIce, -8.14, y, rz);
      addM(BOX(0.02, 0.06, 0.14), mAmb, -8.14, y, rz + 0.64);
    }
    // overhead conduit trunk + glowing ice-blue phase tracer from rack top to dais emitter
    addM(new THREE.CylinderGeometry(0.08, 0.08, 3.6, 8), mSteel, -6.7, H - 0.12, rz, 0, 0).rotation.z = Math.PI / 2;
    addM(BOX(3.4, 0.018, 0.022), mIce, -6.7, H - 0.21, rz);
    R.obs.push({ x: -8.4, z: rz, r: 0.65 });
  });
  // transverse overhead power trunks linking personnel emitter to Cargo Pads A & B + central ceiling structural beam
  [-7.2, -0.4].forEach((czp) => {
    addM(new THREE.CylinderGeometry(0.075, 0.075, 5.2, 8), mSteel, 0.9, H - 0.11, czp, 0, 0).rotation.z = Math.PI / 2;
    addM(BOX(4.8, 0.016, 0.02), mIce, 0.9, H - 0.195, czp);
  });
  [-8.0, -3.6, 0.8].forEach((bz) => {
    addM(BOX(17.6, 0.12, 0.22), mDark, 0, H - 0.06, bz);
    addM(BOX(17.2, 0.016, 0.028), mIceDim, 0, H - 0.125, bz);
  });
  // perimeter structural wall pilasters with vertical ice-blue accent strips
  [-11.82, -7.8, -3.8, 0.2].forEach((wz) => {
    addM(BOX(0.18, H, 0.18), mDark, 8.84, H / 2, wz);
    addM(BOX(0.016, H - 0.9, 0.03), mIce, 8.74, H / 2 + 0.06, wz);
  });
  [-6.2, -0.2, 4.6].forEach((wx) => {
    addM(BOX(0.18, H, 0.18), mDark, wx, H / 2, -11.84);
    addM(BOX(0.03, H - 0.9, 0.016), mIce, wx, H / 2 + 0.06, -11.74);
  });
  // numbered dais rim plaques (1-7) & illuminated floor way-in guide chevrons from arrival arch to dais
  const numMat = fxTp4SignTex('tp4_nums', 512, 64, (g, w, h) => {
    for (let i = 0; i < 7; i++) {
      g.fillStyle = '#091826'; g.fillRect(i * 72 + 4, 6, 64, 52);
      g.strokeStyle = '#7FD0FF'; g.lineWidth = 2; g.strokeRect(i * 72 + 4, 6, 64, 52);
      g.fillStyle = '#BFE6FF'; g.font = `700 32px ${MONO}`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('0' + (i + 1), i * 72 + 36, 34);
    }
    g.textAlign = 'left';
  });
  addM(BOX(1.36, 0.11, 0.025), mDark, px, h1 + 0.055, pz + r1 + 0.02);
  addM(new THREE.PlaneGeometry(1.30, 0.095), numMat, px, h1 + 0.055, pz + r1 + 0.036);
  // floor guide strip & chevrons leading from the arrival arch (x=-2.6, z=2.6) to the operator console and dais
  addM(BOX(0.06, 0.005, 2.3), mIceDim, -2.6, 0.005, 1.45);
  [2.2, 1.65, 1.1].forEach((gz) => {
    addM(BOX(0.28, 0.006, 0.045), mIce, -2.72, 0.006, gz, 0, 0.45);
    addM(BOX(0.28, 0.006, 0.045), mIce, -2.48, 0.006, gz, 0, -0.45);
  });
  // 5) Transporter Chief's desk (aft-port: x = -6.2, z = 2.6) with dual LCARS screens, PADD & swivel chair
  { const dx = -6.2, dz = 2.6;
    const chiefMat = fxTp4SignTex('tp4_chief', 512, 240, (g, w, h) => {
      elbow(g, 8, 8, 64, 16, 260, 22, true, '#7FD0FF');
      g.fillStyle = '#BFE6FF'; g.font = `700 22px ${DISP}`; g.textBaseline = 'middle'; g.fillText('CHIEF TRANSPORTER LOG', 82, 22);
      [['WATCH OFFICER', 'CPO V. MORALES'], ['PATTERN BUFFER', 'NOMINAL · 99.98%'], ['CARGO MANIFEST', '2 LOTS ACTIVE'], ['PHASE LOCK', 'LOCKED · 0.001%']].forEach(([k, v], i) => {
        const y = 66 + i * 40;
        g.fillStyle = '#4D9AD0'; g.font = `700 16px ${DISP}`; g.fillText(k, 82, y);
        g.fillStyle = i === 2 ? '#F29A3C' : '#BFE6FF'; g.font = `600 17px ${MONO}`; g.textAlign = 'right'; g.fillText(v, 496, y); g.textAlign = 'left';
        g.fillStyle = 'rgba(127,208,255,0.2)'; g.fillRect(82, y + 14, 414, 2);
      });
    });
    addM(RBOX(1.85, 0.06, 0.88, 0.015), mDark, dx, 0.76, dz);
    [-0.68, 0.68].forEach((ox) => addM(BOX(0.42, 0.73, 0.76), mPanel, dx + ox, 0.365, dz));
    addM(BOX(1.80, 0.022, 0.018), mIce, dx, 0.73, dz - 0.44);
    [-0.42, 0.42].forEach((ox) => {
      addM(BOX(0.04, 0.18, 0.04), mDark, dx + ox, 0.87, dz - 0.24);
      addM(BOX(0.62, 0.36, 0.035), mDark, dx + ox, 1.10, dz - 0.24, -0.15);
      addM(new THREE.PlaneGeometry(0.56, 0.30), chiefMat, dx + ox, 1.10, dz - 0.215, -0.15);
    });
    addM(BOX(0.52, 0.025, 0.18), mSteel, dx, 0.805, dz + 0.12);
    addM(BOX(0.18, 0.012, 0.24), mIceDim, dx + 0.56, 0.796, dz + 0.16, 0, 0.22);
    // Chief's swivel chair behind desk (at z = 3.45 facing -z)
    addM(RBOX(0.50, 0.06, 0.48, 0.02), MAT.leather, dx, 0.46, dz + 0.82);
    addM(RBOX(0.50, 0.52, 0.06, 0.02), MAT.leather, dx, 0.75, dz + 1.03);
    addM(CYL(0.032, 0.032, 0.42, 8), mSteel, dx, 0.22, dz + 0.82);
    addM(CYL(0.25, 0.25, 0.03, 14), mDark, dx, 0.015, dz + 0.82);
    R.obs.push({ x: dx - 0.45, z: dz, r: 0.55 }, { x: dx + 0.45, z: dz, r: 0.55 }, { x: dx, z: dz + 0.82, r: 0.36 }); }
  // 6) Away-team gear locker bank along aft-port wall (x = -8.55, z = 2.8..5.6)
  { const lx = -8.55;
    [2.6, 3.45, 4.3, 5.15].forEach((lz, i) => {
      addM(BOX(0.56, 2.18, 0.78), mPanel, lx, 1.09, lz);
      addM(BOX(0.03, 1.98, 0.68), mDark, lx + 0.285, 1.09, lz);
      addM(BOX(0.02, 0.72, 0.44), mIceDim, lx + 0.298, 1.54, lz);
      addM(BOX(0.02, 0.18, 0.03), mSteel, lx + 0.31, 1.12, lz - 0.24);
      addM(BOX(0.02, 0.035, 0.06), i === 2 ? mAmb : mIce, lx + 0.305, 1.98, lz + 0.22);
      R.obs.push({ x: lx + 0.08, z: lz, r: 0.45 });
    });
    const lkSign = fxTp4SignTex('tp4_lk', 512, 72, (g) => {
      g.fillStyle = '#F29A3C'; g.fillRect(8, 10, 74, 52); g.fillStyle = '#04080e'; g.font = `700 28px ${DISP}`; g.textBaseline = 'middle'; g.fillText('GEAR', 16, 37);
      g.fillStyle = '#BFE6FF'; g.font = `700 32px ${DISP}`; g.fillText('AWAY TEAM LOCKERS · 01–04', 96, 37);
    });
    addM(BOX(0.04, 0.28, 2.2), mDark, lx + 0.26, 2.34, 3.88);
    addM(new THREE.PlaneGeometry(2.1, 0.24), lkSign, lx + 0.29, 2.34, 3.88, 0, Math.PI / 2); }
  // 7) Alignment & phase-calibration bench along forward wall (x = 1.6, z = -11.35) + LCARS diagnostics board
  { const bx = 1.6, bz = -11.35;
    addM(RBOX(2.6, 0.06, 0.88, 0.015), mDark, bx, 0.88, bz);
    [-1.02, 1.02].forEach((ox) => addM(BOX(0.42, 0.85, 0.78), mPanel, bx + ox, 0.425, bz));
    addM(BOX(2.52, 0.024, 0.018), mAmb, bx, 0.85, bz + 0.44);
    // glowing phase-transition test coil + tool cases on bench
    addM(CYL(0.22, 0.25, 0.10, 16), mDark, bx - 0.55, 0.96, bz);
    addM(CYL(0.14, 0.14, 0.46, 16), mSteel, bx - 0.55, 1.24, bz);
    [1.10, 1.26, 1.40].forEach((ry2) => addM(CYL(0.165, 0.165, 0.036, 16), mIce, bx - 0.55, ry2, bz));
    addM(RBOX(0.56, 0.22, 0.38, 0.02), mCrate, bx + 0.45, 1.02, bz + 0.04, 0, -0.1);
    addM(BOX(0.28, 0.04, 0.22), mDark, bx + 0.95, 0.93, bz + 0.1);
    addM(BOX(0.22, 0.01, 0.16), mIce, bx + 0.95, 0.955, bz + 0.1);
    const calMat = fxTp4SignTex('tp4_cal', 768, 256, (g) => {
      elbow(g, 10, 10, 74, 16, 380, 26, true, '#7FD0FF');
      g.fillStyle = '#BFE6FF'; g.font = `700 28px ${DISP}`; g.textBaseline = 'middle'; g.fillText('PHASE CALIBRATION · BUFFER BENCH', 98, 24);
      g.strokeStyle = '#7FD0FF'; g.lineWidth = 3; g.beginPath();
      for (let x = 0; x <= 420; x += 6) { const y = 148 + Math.sin(x * 0.055) * 44 * Math.cos(x * 0.014); x ? g.lineTo(100 + x, y) : g.moveTo(100 + x, y); }
      g.stroke();
      g.strokeStyle = '#F29A3C'; g.lineWidth = 2; g.beginPath();
      for (let x = 0; x <= 420; x += 6) { const y = 148 + Math.cos(x * 0.042) * 28; x ? g.lineTo(100 + x, y) : g.moveTo(100 + x, y); }
      g.stroke();
      [['FLUX', '0.002'], ['DRIFT', '0.000'], ['SYNC', '100%']].forEach(([k, v], i) => {
        const y = 88 + i * 52; g.fillStyle = '#4D9AD0'; g.font = `700 18px ${DISP}`; g.fillText(k, 550, y);
        g.fillStyle = '#BFE6FF'; g.font = `700 20px ${MONO}`; g.textAlign = 'right'; g.fillText(v, 744, y); g.textAlign = 'left';
      });
    });
    addM(RBOX(2.42, 0.86, 0.05, 0.015), mDark, bx, 1.88, -11.88);
    addM(new THREE.PlaneGeometry(2.30, 0.76), calMat, bx, 1.88, -11.845);
    R.obs.push({ x: bx - 0.7, z: bz, r: 0.55 }, { x: bx + 0.7, z: bz, r: 0.55 }); }
  // 8) First-response medical alcove (forward-starboard: x = 8.6, z = -10.2)
  { const mx = 8.62, mz = -10.2;
    addM(BOX(0.46, 2.05, 1.95), mPanel, mx, 1.025, mz);
    addM(BOX(0.03, 1.10, 1.72), mDark, mx - 0.24, 1.42, mz);
    [-0.52, 0.0, 0.52].forEach((oz) => {
      addM(RBOX(0.24, 0.22, 0.34, 0.02), MAT.panel, mx - 0.10, 1.24, mz + oz);
      addM(BOX(0.012, 0.08, 0.08), M.greenLed, mx - 0.225, 1.24, mz + oz);
      addM(BOX(0.012, 0.025, 0.14), M.greenLed, mx - 0.25, 1.88, mz + oz);
    });
    // folded rescue litter standing beside med cabinet
    addM(RBOX(0.18, 1.72, 0.56, 0.03), mSteel, mx - 0.16, 0.86, mz + 1.38);
    addM(BOX(0.04, 1.50, 0.44), mAmb, mx - 0.25, 0.86, mz + 1.38);
    const medSign = fxTp4SignTex('tp4_med', 512, 72, (g) => {
      g.fillStyle = '#5fd38a'; g.fillRect(8, 10, 74, 52); g.fillStyle = '#041208'; g.font = `700 28px ${DISP}`; g.textBaseline = 'middle'; g.fillText('MED', 18, 37);
      g.fillStyle = '#BFE6FF'; g.font = `700 30px ${DISP}`; g.fillText('FIRST RESPONSE · TRIAGE KIT', 96, 37);
    });
    addM(BOX(0.04, 0.26, 1.92), mDark, mx - 0.22, 2.22, mz);
    addM(new THREE.PlaneGeometry(1.82, 0.22), medSign, mx - 0.25, 2.22, mz, 0, -Math.PI / 2);
    R.obs.push({ x: mx - 0.1, z: mz, r: 0.6 }, { x: mx - 0.1, z: mz + 1.3, r: 0.45 }); }
  // 9) Hover cargo sled parked under starboard Cargo Manifest board + staged aft-starboard crates
  { const sx = 7.45, sz = -3.8;
    addM(RBOX(1.15, 0.14, 1.95, 0.03), mDark, sx, 0.20, sz);
    [-0.48, 0.48].forEach((ox) => addM(BOX(0.06, 0.05, 1.85), mAmb, sx + ox, 0.29, sz));
    addM(BOX(1.12, 0.03, 0.05), mSteel, sx, 0.86, sz + 0.92);
    [-0.48, 0.48].forEach((ox) => addM(CYL(0.025, 0.025, 0.65, 8), mSteel, sx + ox, 0.56, sz + 0.92));
    addM(RBOX(0.86, 0.68, 0.82, 0.03), mCrate, sx, 0.61, sz - 0.24, 0, 0.06);
    addM(BOX(0.88, 0.04, 0.04), mIce, sx, 0.20, sz - 0.98);
    R.obs.push({ x: sx, z: sz - 0.35, r: 0.62 }, { x: sx, z: sz + 0.45, r: 0.62 }); }
  [[5.8, 4.4, 0], [7.0, 4.4, 0.08], [6.3, 4.4, 0.16]].forEach(([x, z, ry2], idx) => {
    addM(RBOX(0.92, 0.78, 0.88, 0.03), mCrate, x, idx === 2 ? 1.17 : 0.39, z, 0, ry2);
    if (idx < 2) R.obs.push({ x, z, r: 0.62 });
  });
  // 10) Dual standing protocol notice posts flanking the dais approach
  const postMat = fxTp4SignTex('tp4_post', 256, 320, (g) => {
    g.fillStyle = '#F29A3C'; g.fillRect(10, 10, 236, 36); g.fillStyle = '#04080e'; g.font = `700 22px ${DISP}`; g.textBaseline = 'middle'; g.fillText('BEAM PROTOCOL', 26, 29);
    ['STAND CLEAR OF', 'EMITTER RINGS', 'UNTIL LOCK CHIME', '', 'REMAIN STILL', 'DURING CYCLE', '', 'TR-1A · DECK 4'].forEach((ln, i) => {
      g.fillStyle = i === 7 ? '#7FD0FF' : '#BFE6FF'; g.font = `600 20px ${DISP}`; g.fillText(ln, 18, 74 + i * 30);
    });
  });
  [-5.65, -0.35].forEach((nx) => {
    addM(CYL(0.16, 0.19, 0.04, 14), mDark, nx, 0.02, -2.55);
    addM(CYL(0.032, 0.032, 1.18, 10), mSteel, nx, 0.60, -2.55);
    addM(RBOX(0.38, 0.46, 0.04, 0.01), mDark, nx, 1.32, -2.55, -0.18);
    addM(new THREE.PlaneGeometry(0.33, 0.41), postMat, nx, 1.32, -2.525, -0.18);
    R.obs.push({ x: nx, z: -2.55, r: 0.25 });
  });
  // 11) Illuminated arrival arch near entry door + crisp LCARS wall displays
  { const ax = -2.6, az = 2.75;
    [-1, 1].forEach((sd) => { addM(BOX(0.14, 2.42, 0.24), mDark, ax + sd * 1.12, 1.21, az); addM(BOX(0.025, 2.1, 0.03), mIce, ax + sd * 1.04, 1.21, az); });
    addM(BOX(2.40, 0.16, 0.26), mDark, ax, 2.48, az); addM(BOX(2.12, 0.025, 0.03), mIce, ax, 2.39, az); }
  const signHead = fxTp4SignTex('tp4_head', 1024, 180, (g, w, h) => {
    elbow(g, 12, 12, 86, 18, 560, 32, true, '#7FD0FF'); elbow(g, 12, 168, 86, 14, 340, 22, false, '#4D9AD0');
    g.fillStyle = '#BFE6FF'; g.font = `700 66px ${DISP}`; g.textBaseline = 'middle'; g.fillText('TRANSPORTER ROOM 1', 120, 74);
    g.fillStyle = '#F29A3C'; g.font = `600 32px ${DISP}`; g.fillText('DECK 4 · TR-1A · PERSONNEL & DUAL CARGO', 122, 134);
  });
  addM(RBOX(3.32, 0.66, 0.05, 0.015), mDark, -3.0, 2.22, -11.88);
  addM(new THREE.PlaneGeometry(3.2, 0.56), signHead, -3.0, 2.22, -11.845);
  const signCargo = fxTp4SignTex('tp4_cboard', 768, 320, (g, w, h) => {
    elbow(g, 14, 14, 86, 18, 420, 32, true, '#F29A3C'); elbow(g, 14, 306, 86, 14, 260, 22, false, '#C9683A');
    g.fillStyle = '#F2C88F'; g.font = `700 34px ${DISP}`; g.textBaseline = 'middle'; g.fillText('CARGO MANIFEST · TR-1A', 118, 32);
    [['CG-418', 'SURVEY BEACON ARRAY', 'PAD B · LOCKED', '#F29A3C'], ['CG-421', 'MEDICAL SUPPLIES', 'BAY 4 · STAGED', '#7FD0FF'], ['CG-424', 'GALLEY PROVISIONS', 'STOWED', '#8DBF84'], ['PAD A', 'HEAVY CARGO CAPACITY 2.4 T', 'CLEAR · STANDBY', '#BFE6FF']].forEach(([id, desc, st, col], i) => {
      const y = 86 + i * 52;
      g.fillStyle = col; g.fillRect(118, y - 14, 96, 28);
      g.fillStyle = '#04080e'; g.font = `700 17px ${MONO}`; g.fillText(id, 126, y + 1);
      g.fillStyle = '#BFE6FF'; g.font = `600 19px ${DISP}`; g.fillText(desc, 228, y + 1);
      g.fillStyle = col; g.font = `700 16px ${DISP}`; g.textAlign = 'right'; g.fillText(st, 742, y + 1); g.textAlign = 'left';
    });
  });
  addM(RBOX(0.05, 1.24, 2.72, 0.015), mDark, 8.88, 1.56, -3.8);
  addM(new THREE.PlaneGeometry(2.6, 1.10), signCargo, 8.84, 1.56, -3.8, 0, -Math.PI / 2);
  // 12) Interactive station entries for Transporter Room 1
  if (typeof STATIONS !== 'undefined') {
    STATIONS['tp4:console'] = { title: 'Transporter 1 Console', role: 'Deck 4 · TR-1A Operations',
      panel: () => ({ read: [['Personnel Dais', '7 pads · standby'], ['Pattern Buffers', '4 racks · 99.98%'], ['Phase Lock', 'Locked · nominal']], note: 'Primary personnel transporter for the saucer section.', acts: [] }) };
    STATIONS['tp4:cargo'] = { title: 'Dual Cargo Pads A & B', role: 'Deck 4 · TR-1A Cargo',
      panel: () => ({ read: [['Cargo Pad A', 'Clear · 2.4 t limit'], ['Cargo Pad B', 'CG-418 Survey Beacon (420 kg)'], ['Transfer Queue', 'CG-421 Medical Supplies staged']], note: 'Molecular-resolution cargo pads for heavy deck transfers.', acts: [] }) };
    STATIONS['tp4:chief'] = { title: 'Transporter Chief’s Desk', role: 'Deck 4 · TR-1A Watch',
      panel: () => ({ read: [['Watch Chief', 'CPO V. Morales'], ['Away Team Lockers', '4 bays · sealed'], ['First Response', 'Triage kits & litter ready']], note: 'Duty log, away-team manifests, and calibration sign-offs.', acts: [] }) };
    // (rkHits, roomkit.js, turns these into look-at targets once the room's group exists)
    R.hitList = [
      { st: 'tp4:console', p: [-3.0, 1.0, -0.15], s: [2.8, 1.2, 1.1] },
      { st: 'tp4:cargo', p: [1.35, 1.0, -3.8], s: [0.9, 1.2, 2.0] },
      { st: 'tp4:chief', p: [-6.2, 1.0, 2.6], s: [1.9, 1.2, 1.0] },
    ];
  }
  // shade the shell & ceiling coffers so walls/floor/ceiling have rich depth
  R.mood = 'work'; R.kind = 'tport'; R.fit = []; R.isl = []; R.alc = 0; // (as a kit room reports them: the checks read them)
  rkShade(R, B, M);
  return kitMergeGroup(T, null, pMat, 'transporter room 1');
}
RK.hero['4-tport1'] = fxHeroTport1;
