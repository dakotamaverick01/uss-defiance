// USS Santa Fe · tport.js
// The transporter room (roadmap, the next fit-out after the CIC): Deck 6, forward of the Lift 2 lobby, m 112.2-124.
// Laid out by shipTransporterLayout (shipgeo.js), so the deck-plan page and the checks agree: a round two-step dais
// with seven pads under a matching emitter in the ceiling, a curved shroud of lit ribs behind it, the operator's
// console facing it from aft, a square cargo pad to starboard with its own console, pattern-buffer racks along the
// port wall, the transporter chief's desk, away-team gear lockers either side of the door, three wall displays.
// An original design in the ship's colours (gunmetal, ice-blue light). It belongs to main engineering's group and
// light (eng.js: same deck, built and lit with it; its light space is 'T'). Walk up to the console to energize:
// the pads brighten, a shimmering column rises over each one and fades (tportFrame); the cargo pad beams a container
// aboard or away. You can step up onto the dais (tportFloor, read through engFloor).
// Visual pass, part 7 (Designer, Nov 30: "focus on displays ... a rich ship full of stuff"): the dais, pads, shroud, emitters,
// beam and cargo pad are as they were. New: what the room knows (a target that follows the system she is in, a numbered
// log every transport adds to, a cargo manifest); one image for everything that changes only when something happens
// (tportPaint), one small live image (tportLive: the console, the notice by the dais, the pattern signal); and a fit-out
// built as one mesh per material (the console with its wings, the cargo console, the chief's desk, the racks, the
// lockers, the wall displays, a schedule, a manifest and sled, a first-response alcove, an alignment bench, an arrival
// arch, notice posts, the pads' numbers, the way in on the deck, conduits overhead from the racks to the emitter, ribs).
// The lights marked glowK brighten as it energizes. Needs lounge.js, engdisp.js, engfit.js (builder, pen, frames).
// Files share one global scope and load in order (see index.html).
'use strict';

const TPORT = { faces: [], built: false, go: null, cargo: false, k: 0, tgt: 0, serial: 415, diag: null, checked: false, A: null, L: null, sig: '', k2: 1, b: null, mats: null,
  log: [['412', 'PARTY', 'SURVEY TEAM 2 · FOUR TO THE SURFACE'], ['413', 'CARGO', 'CG-377 FROM THE STATION'], ['414', 'CARGO', 'CG-402 · FIELD COIL · FOR ENGINEERING'], ['415', 'PAD CYCLE', 'TEST · PADS EMPTY']] };
const TPORT_D = { c: [0, 52], r: 2.45, r2: 1.95, h1: 0.16, h2: 0.32, cargo: [4.9, 52.4, 1.1], hc: 0.08 }; // world: dais centre, radii, step heights; the cargo pad (centre, half size)
const TPM = {
  floor: (() => { const m = engDeckPlate(); m.color.setHex(0x7d838b); m.roughness = 0.3; return m; })(), // the deck plate, a cooler grey
  ceil: new THREE.MeshStandardMaterial({ color: 0x202428, roughness: 0.8, metalness: 0.35, envMapIntensity: 0.25 }),
  ice: new THREE.MeshBasicMaterial({ color: 0x7fd0ff, toneMapped: false }),
  iceDim: new THREE.MeshBasicMaterial({ color: 0x1f4a64, toneMapped: false }),
  buf: new THREE.MeshBasicMaterial({ color: 0x5fb4e6, toneMapped: false }), // the buffer modules' lights (they flicker)
  amber: new THREE.MeshBasicMaterial({ color: 0xf29a3c, toneMapped: false }),
  steel: new THREE.MeshStandardMaterial({ color: 0x59606a, roughness: 0.35, metalness: 0.8, envMapIntensity: 0.8 }),
  shroud: new THREE.MeshStandardMaterial({ color: 0x3a4048, roughness: 0.45, metalness: 0.65, envMapIntensity: 0.6, side: THREE.DoubleSide }),
};
// textures drawn once: the pad face (a hex lattice of emitter facets round a bright centre), the dais top (radial
// plates, bolts, a trim ring), the emitter's underside (seven lens rings), a shroud panel, the cargo container
function tportCanvas(kind) {
  const S = kind === 'dais' || kind === 'emit' ? 1024 : 256, c = cnv(S, S), g = c.getContext('2d'), r = mulberry(kind.length * 17 + 3), h = S / 2;
  if (kind === 'pad' || kind === 'padE') { const E = kind === 'padE'; // the map, and its glow (the emissive map: only the facets and the ring light)
    g.fillStyle = E ? '#000' : '#1b222b'; g.fillRect(0, 0, S, S);
    const hx = (x, y, R) => { g.beginPath(); for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + i * Math.PI / 3; g[i ? 'lineTo' : 'moveTo'](x + R * Math.cos(a), y + R * Math.sin(a)); } g.closePath(); };
    for (let j = -8; j <= 8; j++) for (let i = -8; i <= 8; i++) { const x = h + (i + (j & 1) * 0.5) * 22, y = h + j * 19, d = Math.hypot(x - h, y - h); if (d > h * 0.84) continue;
      const v = 1 - d / (h * 0.9); hx(x, y, 9.5); g.fillStyle = E ? `rgba(150,215,255,${0.25 + 0.6 * v * v})` : `rgb(${40 + 40 * v},${70 + 60 * v},${95 + 70 * v})`; g.fill(); }
    if (!E) { g.strokeStyle = '#0d1116'; g.lineWidth = 3; g.beginPath(); g.arc(h, h, h * 0.86, 0, Math.PI * 2); g.stroke(); }
    g.strokeStyle = E ? '#bfe6ff' : '#8fd4ff'; g.lineWidth = 6; g.beginPath(); g.arc(h, h, h * 0.93, 0, Math.PI * 2); g.stroke();
    const gr = g.createRadialGradient(h, h, 0, h, h, h * 0.3); gr.addColorStop(0, E ? 'rgba(230,248,255,0.9)' : 'rgba(200,236,255,0.7)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, S, S);
  } else if (kind === 'dais' || kind === 'emit') {
    g.fillStyle = kind === 'dais' ? '#3a3f46' : '#23272c'; g.fillRect(0, 0, S, S);
    for (let k = 0; k < 4000; k++) { g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.06)'; g.fillRect(r() * S, r() * S, 2 + r() * 5, 1); }
    g.strokeStyle = 'rgba(10,12,14,0.8)'; g.lineWidth = 4; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; g.beginPath(); g.moveTo(h + Math.cos(a) * h * 0.2, h + Math.sin(a) * h * 0.2); g.lineTo(h + Math.cos(a) * h, h + Math.sin(a) * h); g.stroke(); }
    [0.2, 0.62, 0.97].forEach((k) => { g.beginPath(); g.arc(h, h, h * k, 0, Math.PI * 2); g.stroke(); });
    g.strokeStyle = 'rgba(255,255,255,0.08)'; g.lineWidth = 1; [0.205, 0.625].forEach((k) => { g.beginPath(); g.arc(h, h, h * k, 0, Math.PI * 2); g.stroke(); });
    for (let i = 0; i < 24; i++) { const a = (i + 0.5) * Math.PI / 12; [0.9, 0.7].forEach((k) => { g.fillStyle = '#1a1c1f'; g.beginPath(); g.arc(h + Math.cos(a) * h * k, h + Math.sin(a) * h * k, 5, 0, Math.PI * 2); g.fill(); g.fillStyle = 'rgba(255,255,255,0.2)'; g.beginPath(); g.arc(h + Math.cos(a) * h * k - 1.5, h + Math.sin(a) * h * k - 1.5, 2, 0, Math.PI * 2); g.fill(); }); }
    if (kind === 'emit') { const P = [[0, 0]].concat([0, 1, 2, 3, 4, 5].map((k) => [Math.cos((k * 60 + 30) * Math.PI / 180) * 1.15, Math.sin((k * 60 + 30) * Math.PI / 180) * 1.15]));
      P.forEach(([x, y]) => { const X = h + x / 2.1 * h, Y = h + y / 2.1 * h; g.strokeStyle = '#7fd0ff'; g.lineWidth = 5; g.beginPath(); g.arc(X, Y, h * 0.19, 0, Math.PI * 2); g.stroke(); g.strokeStyle = 'rgba(127,208,255,0.35)'; g.lineWidth = 2; g.beginPath(); g.arc(X, Y, h * 0.14, 0, Math.PI * 2); g.stroke(); }); }
  } else if (kind === 'shroud') { // a tall panel: a recessed field, horizontal grooves, a vent grille low down
    g.fillStyle = '#3d434b'; g.fillRect(0, 0, S, S); g.fillStyle = '#2b3036'; g.fillRect(20, 14, S - 40, S - 28);
    for (let y = 30; y < S - 30; y += 22) { g.fillStyle = 'rgba(0,0,0,0.4)'; g.fillRect(24, y, S - 48, 2); g.fillStyle = 'rgba(255,255,255,0.07)'; g.fillRect(24, y + 2, S - 48, 1); }
    g.fillStyle = '#16191c'; for (let x = 40; x < S - 40; x += 10) g.fillRect(x, S - 52, 5, 30);
  } else if (kind === 'crate') { // a cargo container: grey, an amber band, a stencilled code, dark corner guards
    g.fillStyle = '#6b7178'; g.fillRect(0, 0, S, S); for (let k = 0; k < 900; k++) { g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.08)'; g.fillRect(r() * S, r() * S, 2, 2); }
    g.fillStyle = '#c98a2e'; g.fillRect(0, S * 0.62, S, 22); g.fillStyle = '#2a2d31'; [[0, 0], [S - 28, 0], [0, S - 28], [S - 28, S - 28]].forEach(([x, y]) => g.fillRect(x, y, 28, 28));
    g.strokeStyle = 'rgba(0,0,0,0.45)'; g.lineWidth = 3; g.strokeRect(10, 10, S - 20, S - 20);
    g.fillStyle = '#1d1f22'; g.font = `700 34px ${DISP}`; g.textBaseline = 'middle'; g.fillText('CG-' + (100 + Math.floor(r() * 800)), 30, S * 0.35);
  }
  return c;
}
TPM.pad = new THREE.MeshStandardMaterial({ map: tex(tportCanvas('pad')), emissiveMap: tex(tportCanvas('padE')), emissive: new THREE.Color(0x9fdcff), emissiveIntensity: 0.6, roughness: 0.25, metalness: 0.5, envMapIntensity: 0.7 });
TPM.dais = new THREE.MeshStandardMaterial({ map: tex(tportCanvas('dais')), roughness: 0.35, metalness: 0.6, envMapIntensity: 0.7 });
TPM.emit = new THREE.MeshStandardMaterial({ map: tex(tportCanvas('emit')), emissiveMap: tex(tportCanvas('emit')), emissive: new THREE.Color(0x6fc4ff), emissiveIntensity: 0.35, roughness: 0.4, metalness: 0.5 });
TPM.panel = (() => { const t = tex(tportCanvas('shroud')); t.wrapS = THREE.RepeatWrapping; t.repeat.set(12, 1); return new THREE.MeshStandardMaterial({ map: t, roughness: 0.5, metalness: 0.6, envMapIntensity: 0.5, side: THREE.DoubleSide }); })();
TPM.crate = new THREE.MeshStandardMaterial({ map: tex(tportCanvas('crate')), roughness: 0.6, metalness: 0.3, envMapIntensity: 0.4 });
TPM.cargoIn = new THREE.MeshStandardMaterial({ map: TPM.crate.map, roughness: 0.6, metalness: 0.3, transparent: true, opacity: 0, emissive: new THREE.Color(0x7fd0ff), emissiveIntensity: 0 }); // the beamed container (fades in and out)
// the beam: a column of light over each pad, streaks and sparkles rising, fading at both ends (added to what's behind)
TPM.beam = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide,
  uniforms: { t: { value: 0 }, k: { value: 0 }, c: { value: new THREE.Color(0x8fd8ff) } },
  vertexShader: 'varying vec2 vU; void main() { vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform float t, k; uniform vec3 c; varying vec2 vU;
    float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y); }
    void main() {
      float y = vU.y, s = pow(n2(vec2(vU.x * 36.0, y * 2.5 - t * 1.6)), 3.0), sp = step(0.975, h(floor(vec2(vU.x * 70.0, y * 110.0 - t * 45.0))));
      float e = smoothstep(0.0, 0.06, y) * smoothstep(1.0, 0.7, y), v = (0.1 + 0.8 * s + 2.4 * sp) * e * k;
      gl_FragColor = vec4(c * v, 1.0);
    }` });
// ---------- what the room knows (visual pass, part 7) ----------
const TQ = ['#7FD0FF', '#F29A3C', '#BFE6FF', '#4D9AD0'], TQK = '#03060a', TQS = '#0c1a26', TQG = '#8DBF84';
// where it can send to: the planet's surface (a survey platform over a world with none), the convoy's lead ship astern,
// the station in the first system. Nothing at warp.
function tportTargets() {
  if (state.speed === 'warp') return [{ n: 'None in range', kind: 'AT WARP', note: 'No transport at warp', rng: '—', none: true }];
  const S = sysCur(), gas = S.type === 'gas', air = /oxygen/i.test(S.atm) && !/ 0\.0/.test(S.atm);
  const T = [{ n: gas ? S.planet + ' survey platform' : S.planet + ', surface', kind: gas ? 'PLATFORM' : 'SURFACE', note: gas ? 'No surface: the platform only' : air ? 'Open air: no suits needed' : 'Suits required', rng: S.dist, planet: true },
    { n: 'MV Halden Reach', kind: 'SHIP', note: 'The convoy’s lead ship, astern', rng: '7,000 km' }];
  if (state.cur === 0) T.push({ n: 'Meridian Station', kind: 'STATION', note: 'Cargo lock 2', rng: '150,000 km' }); return T;
}
const tportTarget = () => { const T = tportTargets(); return T[TPORT.tgt % T.length]; };
const tportLogAdd = (what, detail) => { TPORT.serial++; TPORT.log.push([String(TPORT.serial), what, detail]); };

// ---------- the images ----------
// the condition image's cells [w, h] (design pixels, packed 2048 wide, drawn at TPORT.k2 times that), and the live image's
const TP_SZ = { RACKF: [280, 482], MAN: [576, 288], SCH: [640, 260], BUF: [528, 240], TGT: [528, 216], LOG: [528, 216], W0: [300, 300], W1: [300, 300], CH0: [352, 198], CH1: [352, 198], CGO: [416, 168], BN0: [396, 130], BN1: [396, 130], SIGN: [512, 128], DOOR: [420, 60], MED: [296, 44],
  R0: [300, 40], R1: [300, 40], R2: [300, 40], R3: [300, 40], K0: [300, 40], K1: [300, 40], K2: [300, 40], K3: [300, 40], P0: [64, 64], P1: [64, 64], P2: [64, 64], P3: [64, 64], P4: [64, 64], P5: [64, 64], P6: [64, 64] };
const TP_CELLS = {}; let TP_H = 0;
{ let x = 0, y = 0, rh = 0; Object.keys(TP_SZ).sort((a, b) => TP_SZ[b][1] - TP_SZ[a][1] || TP_SZ[b][0] - TP_SZ[a][0]).forEach((k) => { const [w, h] = TP_SZ[k]; if (x + w > 2048) { x = 0; y += rh + 4; rh = 0; } TP_CELLS[k] = [x, y, w, h]; x += w + 4; rh = Math.max(rh, h); }); TP_H = y + rh; }
const TP_UV = (k) => { const [x, y, w, h] = TP_CELLS[k], p = 1; return [(x + p) / 2048, 1 - (y + h - p) / TP_H, (x + w - p) / 2048, 1 - (y + p) / TP_H]; };
const TP_LV = { CON: [0, 0, 1024, 300], PST: [0, 306, 512, 200], SIG: [512, 306, 512, 200] };
const TP_LUV = (k) => { const [x, y, w, h] = TP_LV[k], p = 1.5; return [(x + p) / 1024, 1 - (y + h - p) / 512, (x + w - p) / 1024, 1 - (y + p) / 512]; };
const TP_MAN = [['CG-214', 'MEDICAL STORES', 'SICKBAY', 'STOWED'], ['CG-377', 'SURVEY INSTRUMENTS', 'LAB 2', 'STOWED'], ['CG-402', 'FIELD COIL, SPARE', 'ENGINEERING', 'DELIVERED'], ['CG-518', 'MAIL AND PARCELS', 'HALDEN REACH', 'DUE OUT'], ['CG-560', 'GALLEY STORES', 'DECK 4', 'STOWED']];

function tportPaint() {
  const g = TPORT.A.g, sc = TPORT.k2, marks = [], pen = engPen(g, marks, sc), { tx, num, tab, cell } = pen, C = TP_CELLS, T = tportTarget(), S = sysCur(), warp = state.speed === 'warp', busy = !!TPORT.go;
  const bar = (x, y, w, h, f, c) => { g.fillStyle = TQS; g.fillRect(x, y, w, h); g.fillStyle = c || TQ[0]; g.fillRect(x, y, Math.max(0, Math.min(1, f)) * w, h); };
  g.setTransform(sc, 0, 0, sc, 0, 0); g.globalAlpha = 1; g.fillStyle = TQK; g.fillRect(0, 0, 2048, TP_H);
  const frame = (w, h, title, code, c) => { g.font = `700 20px ${DISP}`; const c0 = c || TQ[0], tw = Math.min(0.55 * w, 72 + g.measureText(title).width); g.fillStyle = TQK; g.fillRect(0, 0, w, h); g.fillStyle = c0; g.beginPath(); g.moveTo(6, 58); g.lineTo(6, 28); g.arcTo(6, 6, 28, 6, 22); g.lineTo(6 + tw, 6); g.lineTo(6 + tw, 30); g.lineTo(56, 30); g.arcTo(42, 30, 42, 44, 14); g.lineTo(42, 58); g.closePath(); g.fill(); tx(title, 62, 19, 20, TQK, 'left', 700);
    g.fillStyle = TQ[3]; g.fillRect(12 + tw, 6, 0.14 * w, 24); tx(code, 18 + tw, 19, 15, TQK, 'left', 700); g.fillStyle = TQ[1]; g.fillRect(18 + tw + 0.14 * w, 6, w - 24 - tw - 0.14 * w, 24);
    let yy = 62; [0.24, 0.3, 0.16, 0.3].forEach((f, i) => { const bh = f * (h - 96); g.fillStyle = [TQ[3], TQ[2], TQ[1], TQ[0]][i]; g.fillRect(6, yy, 36, bh - 4); num(String(14 + i * 23), 39, yy + bh - 11, 9, TQK, 'right'); yy += bh; });
    g.fillStyle = c0; g.beginPath(); g.moveTo(6, yy); g.lineTo(42, yy); g.lineTo(42, h - 24); g.arcTo(42, h - 18, 48, h - 18, 6); g.lineTo(0.42 * w, h - 18); g.lineTo(0.42 * w, h - 6); g.lineTo(20, h - 6); g.arcTo(6, h - 6, 6, h - 20, 14); g.closePath(); g.fill();
    return { x: 52, y: 38, w: w - 60, h: h - 62, bx: 18 + tw + 0.14 * w, bw: w - 24 - tw - 0.14 * w }; };
  const head = (t, x, y, w, c) => { g.fillStyle = c || TQ[3]; g.fillRect(x, y, w, 16); tx(t, x + 5, y + 9, 12, TQK, 'left', 700); }, rule = (x, y, w) => { g.fillStyle = 'rgba(127,208,255,0.28)'; g.fillRect(x, y, w, 1); };
  const rows = (list, x, y, w, dy, sz) => list.forEach(([l, q, c], i) => { tx(l, x, y + i * dy + 8, sz || 12, TQ[3]); let fs = (sz || 12) + 2; g.font = `600 ${fs}px ${MONO}`; while (fs > 9 && g.measureText(q).width > w - 86) { fs--; g.font = `600 ${fs}px ${MONO}`; } num(q, x + w, y + i * dy + 9, fs, c || TQ[2], 'right'); rule(x, y + i * dy + dy - 4, w); });
  const fit = (t, x, y, sz, c, mw, wt) => { let fs = sz; g.font = `${wt || 600} ${fs}px ${DISP}`; while (fs > 9 && g.measureText(t).width > mw) { fs--; g.font = `${wt || 600} ${fs}px ${DISP}`; } tx(t, x, y, fs, c, 'left', wt); };
  const hex = (x, y, R) => { g.beginPath(); for (let j = 0; j < 6; j++) { const a = Math.PI / 6 + j * Math.PI / 3; g[j ? 'lineTo' : 'moveTo'](x + R * Math.cos(a), y + R * Math.sin(a)); } g.closePath(); };

  // the pattern buffers (forward wall, port): four racks, their modules, what they hold
  cell(C.BUF, (w, h, mk) => { const A = frame(w, h, 'PATTERN BUFFERS', 'PB-1 TO 4'); mk(A.bx, 6, A.bw, 24, 'sweep'); for (let r = 0; r < 4; r++) { const x = A.x + r * 70; tx('RACK ' + (r + 1), x, A.y + 10, 11, TQ[3], 'left', 700); for (let i = 0; i < 3; i++) for (let j = 0; j < 7; j++) { const q = mulberry(r * 31 + i * 7 + j)(); g.fillStyle = q < 0.1 ? TQ[1] : q < 0.75 ? TQ[0] : '#14324a'; g.fillRect(x + i * 20, A.y + 20 + j * 19, 17, 15); if (q < 0.1) mk(x + i * 20, A.y + 20 + j * 19, 17, 15, 'blink', q * 9); } }
    mk(A.x, A.y + 20, 270, 133, 'pulse', 0); rows([['RACKS', '4 OF 4'], ['MODULES', '84'], ['HOLDING', busy ? 'PATTERNS' : 'NOTHING', busy ? TQ[1] : TQ[2]], ['LONGEST HOLD', '420 S'], ['CHECKED', TPORT.checked ? 'THIS WATCH' : 'LAST WATCH']], A.x + 296, A.y + 4, A.w - 296, 26, 11); tx('A PATTERN IS HELD HERE BETWEEN LEAVING AND ARRIVING', A.x, A.y + A.h - 8, 11, TQ[3]); });
  // the target (forward wall, starboard): the world below, the site, whether it wants suits
  cell(C.TGT, (w, h, mk) => { const A = frame(w, h, 'TARGET', 'SCAN LOCK', T.none ? TQ[3] : TQ[0]); mk(A.bx, 6, A.bw, 24, 'sweep'); const cx = A.x + 72, cy = A.y + 74, R = 62, col = { ocean: ['#2f6fb0', '#7fc0e8'], gas: ['#b08a52', '#e8cf9a'], ice: ['#9fc4dc', '#eef6ff'], lava: ['#7a2c14', '#f29a3c'] }[S.type] || ['#4d9ad0', '#bfe6ff'];
    if (warp) { tx('AT WARP', cx + 20, cy - 12, 34, TQ[3], 'center', 700); tx('NO TRANSPORT', cx + 20, cy + 22, 16, TQ[3], 'center', 700); }
    else { const gr = g.createRadialGradient(cx - 20, cy - 22, 6, cx, cy, R); gr.addColorStop(0, col[1]); gr.addColorStop(1, col[0]); g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.fill(); g.save(); g.beginPath(); g.arc(cx, cy, R, 0, 7); g.clip(); const r = mulberry(S.seed); for (let i = 0; i < 9; i++) { g.fillStyle = `rgba(255,255,255,${0.06 + r() * 0.12})`; g.beginPath(); g.ellipse(cx + (r() - 0.5) * 2 * R, cy + (r() - 0.5) * 2 * R, 18 + r() * 40, S.type === 'gas' ? 5 : 8 + r() * 14, 0, 0, 7); g.fill(); } g.fillStyle = 'rgba(3,6,10,0.5)'; g.beginPath(); g.arc(cx + R * 0.9, cy + R * 0.3, R * 1.3, 0, 7); g.fill(); g.restore();
      g.strokeStyle = TQ[2]; g.lineWidth = 1; g.beginPath(); g.arc(cx, cy, R + 4, 0, 7); g.stroke(); if (T.planet) { const sx = cx - 18, sy = cy + 8; g.strokeStyle = TQ[1]; g.lineWidth = 2; g.beginPath(); g.arc(sx, sy, 9, 0, 7); g.moveTo(sx - 16, sy); g.lineTo(sx + 16, sy); g.moveTo(sx, sy - 16); g.lineTo(sx, sy + 16); g.stroke(); mk(sx - 17, sy - 17, 34, 34, 'pulse', 0); g.lineWidth = 1; } }
    fit(warp ? '' : S.planet.toUpperCase(), A.x, A.y + A.h - 22, 15, TQ[2], 150, 700); fit(warp ? '' : S.cls.toUpperCase(), A.x, A.y + A.h - 6, 11, TQ[3], 150);
    rows([['TARGET', T.n.toUpperCase(), T.none ? TQ[3] : TQ[2]], ['KIND', T.kind], ['RANGE', T.rng.toUpperCase()], ['AIR', warp ? '—' : T.planet ? S.atm.toUpperCase() : 'SHIP’S AIR'], ['ADVICE', T.note.toUpperCase(), /suits req/i.test(T.note) ? TQ[1] : TQ[2]]], A.x + 160, A.y + 4, A.w - 160, 27, 11); tx(warp ? '' : 'LIFE: ' + S.life.toUpperCase(), A.x + 160, A.y + A.h - 8, 11, TQ[3]); });
  // the log (aft wall): every transport, numbered
  cell(C.LOG, (w, h, mk) => { const A = frame(w, h, 'TRANSPORT LOG', 'TR-1'); mk(A.bx, 6, A.bw, 24, 'sweep'); head('NO.', A.x, A.y + 4, 50); head('WHAT', A.x + 54, A.y + 4, 150); head('DETAIL', A.x + 208, A.y + 4, A.w - 208);
    TPORT.log.slice(-5).forEach(([no, what, det], i, L2) => { const y = A.y + 25 + i * 25, last = i === L2.length - 1; g.fillStyle = i % 2 ? 'rgba(127,208,255,0.05)' : 'rgba(127,208,255,0.11)'; g.fillRect(A.x, y, A.w, 22); tab(A.x, y + 2, 48, 18, last ? TQ[1] : TQ[0], true, false); num(no, A.x + 44, y + 11, 12, TQK, 'right'); fit(what, A.x + 58, y + 11, 13, TQ[2], 144, 700); fit(det, A.x + 212, y + 11, 12, last ? TQ[2] : TQ[3], A.w - 216); if (last) mk(A.x, y + 2, 48, 18, 'pulse', 0); }); });
  // the cargo manifest (starboard wall)
  cell(C.MAN, (w, h, mk) => { const A = frame(w, h, 'CARGO MANIFEST', 'CARGO PAD', TQ[1]); mk(A.bx, 6, A.bw, 24, 'sweep'); head('CONTAINER', A.x, A.y + 4, 84); head('CONTENTS', A.x + 88, A.y + 4, 190); head('FOR', A.x + 282, A.y + 4, 120); head('STATE', A.x + 406, A.y + 4, A.w - 406);
    TP_MAN.concat(TPORT.cargo ? [['CG-' + (600 + TPORT.serial % 100), 'UNOPENED', 'TO BE CHECKED', 'ON THE PAD']] : []).forEach(([id, what, to, st], i) => { const y = A.y + 26 + i * 30, c = st === 'ON THE PAD' ? TQ[1] : st === 'DUE OUT' ? TQ[2] : st === 'DELIVERED' ? TQG : TQ[0]; g.fillStyle = i % 2 ? 'rgba(242,154,60,0.05)' : 'rgba(242,154,60,0.1)'; g.fillRect(A.x, y, A.w, 26);
      tab(A.x, y + 3, 82, 20, TQ[1], true, false); num(id, A.x + 77, y + 13, 12, TQK, 'right'); fit(what, A.x + 92, y + 13, 14, TQ[2], 184, 700); fit(to, A.x + 286, y + 13, 12, TQ[3], 116); tab(A.x + 406, y + 4, A.w - 406, 18, c, false, true); tx(st, A.x + 412, y + 13, 11, TQK, 'left', 700); if (st === 'ON THE PAD') mk(A.x + 406, y + 4, A.w - 406, 18, 'pulse', 0); });
    tx('CARGO PAD: ' + (TPORT.cargo ? 'ONE CONTAINER ABOARD' : 'CLEAR'), A.x, A.y + A.h - 8, 12, TPORT.cargo ? TQ[1] : TQ[3], 'left', 700); });
  // the schedule (aft wall, port)
  cell(C.SCH, (w, h, mk) => { const A = frame(w, h, 'TRANSPORT SCHEDULE', 'WATCH ' + shipWatch().n); mk(A.bx, 6, A.bw, 24, 'sweep'); head('WHEN', A.x, A.y + 4, 110); head('WHAT', A.x + 114, A.y + 4, 250); head('PADS', A.x + 368, A.y + 4, 70); head('STATE', A.x + 442, A.y + 4, A.w - 442);
    [['NEXT', 'SURVEY TEAM 2: RECOVER FROM THE SURFACE', '4', warp ? 'HELD: AT WARP' : 'READY'], ['THEN', 'MAIL AND PARCELS TO HALDEN REACH', 'CARGO', warp ? 'HELD: AT WARP' : 'DUE OUT'], ['END OF WATCH', 'RELIEF PARTY FOR THE SURVEY SITE', '6', 'SET'], ['AS ORDERED', 'CAPTAIN’S PARTY', 'ANY', 'STANDING BY']].forEach(([wn, what, pads, st], i) => { const y = A.y + 26 + i * 30; g.fillStyle = i % 2 ? 'rgba(127,208,255,0.05)' : 'rgba(127,208,255,0.11)'; g.fillRect(A.x, y, A.w, 26);
      tab(A.x, y + 3, 108, 20, i ? TQ[3] : TQ[0], true, false); tx(wn, A.x + 102, y + 13, 12, TQK, 'right', 700); fit(what, A.x + 118, y + 13, 13, TQ[2], 244, 700); num(pads, A.x + 372, y + 13, 12, TQ[3]); tab(A.x + 442, y + 4, A.w - 442, 18, /HELD/.test(st) ? TQ[1] : i ? TQ[3] : TQG, false, true); tx(st, A.x + 448, y + 13, 11, TQK, 'left', 700); });
    tx('EVERY PARTY THROUGH THE ARCH, EVERY TIME · NO TRANSPORT AT WARP', A.x, A.y + A.h - 8, 12, TQ[3]); });
  // the chief's two screens; the cargo console; the operator's wings; the alignment bench
  cell(C.CH0, (w, h, mk) => { const A = frame(w, h, 'TRANSPORTER CHIEF', 'TR-1'); rows([['PADS', busy ? 'ENERGIZING' : '7 CLEAR', busy ? TQ[1] : TQ[2]], ['BUFFERS', TPORT.checked ? 'CHECKED' : 'NOMINAL'], ['EMITTER', '412 H SINCE ALIGNED'], ['LAST', 'NO. ' + TPORT.log[TPORT.log.length - 1][0]]], A.x, A.y + 4, A.w, 26, 11); });
  cell(C.CH1, (w, h, mk) => { const A = frame(w, h, 'THIS WATCH', shipWatch().n, TQ[1]); rows([['TRANSPORTS', String(TPORT.log.length)], ['CARGO PAD', TPORT.cargo ? '1 ABOARD' : 'CLEAR', TPORT.cargo ? TQ[1] : TQ[2]], ['TARGET', T.kind], ['OPERATOR', 'AT THE CONSOLE']], A.x, A.y + 4, A.w, 26, 11); });
  cell(C.CGO, (w, h, mk) => { g.fillStyle = TQK; g.fillRect(0, 0, w, h); tab(6, 6, 170, 22, TQ[1], true, false); tx('CARGO TRANSPORT', 168, 18, 14, TQK, 'right', 700); g.fillStyle = TQ[3]; g.fillRect(180, 6, w - 186, 22); g.strokeStyle = TQ[1]; g.lineWidth = 2; g.strokeRect(14, 44, 104, 104); [[0, 0], [1, 0], [0, 1], [1, 1]].forEach(([a, b]) => { g.fillStyle = TPORT.cargo ? TQ[1] : '#14324a'; g.fillRect(22 + a * 48, 52 + b * 48, 40, 40); }); g.lineWidth = 1; if (TPORT.cargo) mk(14, 44, 104, 104, 'pulse', 0);
    ['ABOARD', 'AWAY', 'HOLD', 'SCAN', 'WEIGH', 'LOG'].forEach((t, i) => { const x = 132 + (i % 3) * 66, y = 44 + Math.floor(i / 3) * 34; tab(x, y, 60, 28, (i === 0 && TPORT.cargo) ? TQ[1] : [TQ[0], TQ[3], TQ[2]][i % 3], i % 3 === 0, i % 3 === 2); tx(t, x + 54, y + 19, 11, TQK, 'right', 700); }); tx(TPORT.cargo ? 'ONE CONTAINER ON THE PAD' : 'PAD CLEAR', 132, 126, 13, TPORT.cargo ? TQ[1] : TQ[2], 'left', 700); tx('MASS ' + (TPORT.cargo ? '412 KG' : '0 KG'), 132, 146, 12, TQ[3]); for (let i = 0; i < 4; i++) { g.fillStyle = [TQ[0], TQ[1], TQ[3], TQ[2]][i]; g.fillRect(340, 44 + i * 27, 66, 22); } mk(340, 44, 66, 104, 'sweep'); });
  cell(C.W0, (w, h, mk) => { g.fillStyle = TQK; g.fillRect(0, 0, w, h); tab(6, 6, 130, 22, TQ[0], true, false); tx('PADS', 128, 18, 14, TQK, 'right', 700); g.fillStyle = TQ[3]; g.fillRect(140, 6, w - 146, 22); [[0, 0]].concat([0, 1, 2, 3, 4, 5].map((k) => [Math.cos((k * 60 + 30) * Math.PI / 180), Math.sin((k * 60 + 30) * Math.PI / 180)])).forEach(([x, y], i) => { hex(150 + x * 76, 150 + y * 76, 36); g.fillStyle = '#14324a'; g.fill(); g.strokeStyle = TQ[0]; g.lineWidth = 2; g.stroke(); num(String(i + 1), 150 + x * 76, 152 + y * 76, 24, TQ[2], 'center'); }); g.lineWidth = 1; tab(206, 262, 88, 28, TQ[1], true, true); tx('ALL SEVEN', 250, 277, 12, TQK, 'center', 700); mk(206, 262, 88, 28, 'pulse', 0); });
  cell(C.W1, (w, h, mk) => { g.fillStyle = TQK; g.fillRect(0, 0, w, h); tab(6, 6, 130, 22, TQ[1], true, false); tx('TARGET', 128, 18, 14, TQK, 'right', 700); g.fillStyle = TQ[3]; g.fillRect(140, 6, w - 146, 22); tportTargets().forEach((q, i) => { const y = 42 + i * 62, on = q === T; tab(8, y, w - 16, 52, on ? TQ[0] : '#14324a', true, true); fit(q.n.toUpperCase(), 30, y + 18, 16, on ? TQK : TQ[2], w - 60, 700); fit(q.note.toUpperCase(), 30, y + 38, 11, on ? TQK : TQ[3], w - 60); if (on) mk(8, y, w - 16, 52, 'pulse', 0); }); tx('RANGE ' + T.rng.toUpperCase(), 10, h - 36, 13, TQ[2], 'left', 700); for (let i = 0; i < 12; i++) { g.fillStyle = [TQ[0], TQ[3], TQ[1]][i % 3]; g.fillRect(10 + i * 23.5, h - 20, 19, 12); } mk(10, h - 20, 282, 12, 'sweep'); });
  [0, 1].forEach((i) => cell(C['BN' + i], (w, h, mk) => { g.fillStyle = TQK; g.fillRect(0, 0, w, h); tab(6, 6, 180, 20, i ? TQ[1] : TQ[0], true, false); tx(i ? 'SCAN LOCK' : 'PHASE ALIGNMENT', 172, 17, 13, TQK, 'right', 700); g.fillStyle = TQ[3]; g.fillRect(190, 6, w - 196, 20);
    for (let k = 0; k < 7; k++) { const f = 0.55 + 0.4 * Math.abs(Math.sin(k * 1.3 + i)); tx(String(k + 1), 10, 42 + k * 12, 10, TQ[3]); bar(26, 37 + k * 12, 200, 8, f, k % 3 === 1 ? TQ[2] : TQ[0]); } mk(26, 37, 200, 82, 'sweep'); for (let k = 0; k < 8; k++) { tab(240 + (k % 4) * 38, 38 + Math.floor(k / 4) * 42, 34, 36, [TQ[0], TQ[3], TQ[1], TQ[2]][(k + i) % 4], false, false); } }));
  // the room's sign; plates; the racks' and the lockers' names; the pads' numbers; a buffer rack's front
  cell(C.SIGN, (w, h) => { g.fillStyle = '#05080c'; g.fillRect(0, 0, w, h); g.fillStyle = TQ[0]; g.fillRect(0, 0, 18, h); fit('TRANSPORTER ROOM', 36, 48, 50, TQ[0], 460, 700); num('DECK 6 · TR-1', 36, 98, 30, TQ[1]); });
  const plate = (R, t, c) => cell(R, (w, h) => { g.fillStyle = TQK; g.fillRect(0, 0, w, h); tab(4, 5, 30, h - 10, c || TQ[0], true, false); fit(t, 42, h / 2 + 1, Math.round(h * 0.5), TQ[2], w - 52, 700); });
  plate(C.DOOR, 'DECK 6 · LOBBY · LIFT 2'); plate(C.MED, 'FIRST RESPONSE', TQG); [0, 1, 2, 3].forEach((i) => { plate(C['R' + i], 'PATTERN BUFFER ' + (i + 1) + ' · 21 MODULES'); plate(C['K' + i], 'AWAY KIT ' + (i + 1) + (i < 2 ? ' · SURVEY' : ' · GENERAL'), TQ[1]); });
  for (let i = 0; i < 7; i++) cell(C['P' + i], (w, h) => { g.fillStyle = '#10161c'; g.fillRect(0, 0, w, h); hex(32, 32, 28); g.fillStyle = TQK; g.fill(); g.strokeStyle = TQ[0]; g.lineWidth = 3; g.stroke(); g.lineWidth = 1; num(String(i + 1), 32, 34, 30, TQ[2], 'center'); });
  cell(C.RACKF, (w, h, mk) => { g.fillStyle = '#0a0e13'; g.fillRect(0, 0, w, h); const r = mulberry(41); for (let i = 0; i < 3; i++) for (let j = 0; j < 7; j++) { const x = 10 + i * 88, y = 10 + j * 66; g.fillStyle = '#2a3038'; g.fillRect(x, y, 80, 56); g.fillStyle = '#1a1f25'; g.fillRect(x + 4, y + 4, 72, 48); const q = r(); g.fillStyle = TQ[0]; g.fillRect(x + 8, y + 12, 44, 7); mk(x + 8, y + 12, 44, 7, q < 0.5 ? 'pulse' : 'blink', q); g.fillStyle = (i + j) % 4 ? TQ[2] : TQ[1]; g.fillRect(x + 62, y + 12, 8, 7); for (let k = 0; k < 5; k++) { g.fillStyle = r() < 0.6 ? TQ[3] : '#14324a'; g.fillRect(x + 8 + k * 13, y + 30, 9, 14); } num(String(i * 7 + j + 1).padStart(2, '0'), x + 72, y + 42, 9, TQ[3], 'right'); } });
  g.setTransform(1, 0, 0, 1, 0, 0); marks.forEach((m) => ckMark(g, ...m)); if (TPORT.A.t) TPORT.A.t.needsUpdate = true;
}
const tportSig = () => [state.speed, state.cur, TPORT.tgt, TPORT.cargo ? 1 : 0, TPORT.log.length, TPORT.go ? 1 : 0, TPORT.checked ? 1 : 0, shipWatch().i].join('|');

// the live image, a few times a second: the operator's console (the pads as they lock, three levels, the target and the
// signal), the notice by the dais, the pattern signal
function tportLive(t) {
  const g = TPORT.L.g, go = TPORT.go, p = go && go.p || 0, K = TPORT.k, T = tportTarget(), Kd = TPORT.diag != null ? 1 : 0;
  const tx = (s, x, y, sz, c, al, wt) => { g.fillStyle = c; g.font = `${wt || 600} ${sz}px ${DISP}`; g.textAlign = al || 'left'; g.fillText(s, x, y); }, num = (s, x, y, sz, c, al) => { g.fillStyle = c; g.font = `600 ${sz}px ${MONO}`; g.textAlign = al || 'left'; g.fillText(s, x, y); };
  const P = (R, fn) => { const [x, y, w, h] = R; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); g.fillStyle = TQK; g.fillRect(0, 0, w, h); g.textBaseline = 'middle'; g.textAlign = 'left'; fn(w, h); g.restore(); }, cap = (x, w, s, c) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, 10, w, 34, 17); g.fill(); tx(s, x + 18, 28, 22, TQK, 'left', 700); };
  P(TP_LV.CON, (w, h) => { cap(12, 270, 'PAD ARRAY', TQ[0]); const cx = 150, cy = 172, R = 44;
    [[0, 0]].concat([0, 1, 2, 3, 4, 5].map((k) => [Math.cos((k * 60 + 30) * Math.PI / 180) * 1.5, Math.sin((k * 60 + 30) * Math.PI / 180) * 1.5])).forEach(([x, y], i) => { g.beginPath(); for (let j = 0; j < 6; j++) { const a = Math.PI / 6 + j * Math.PI / 3; g[j ? 'lineTo' : 'moveTo'](cx + x * R * 1.18 + R * 0.62 * Math.cos(a), cy + y * R * 1.18 + R * 0.62 * Math.sin(a)); } g.closePath();
      const on = go && go.kind === 'pads' && p > 0.05 + i * 0.03; g.fillStyle = on ? TQ[2] : '#14324a'; g.fill(); g.strokeStyle = TQ[0]; g.lineWidth = 2; g.stroke(); num(String(i + 1), cx + x * R * 1.18, cy + y * R * 1.18 + 1, 15, on ? TQK : TQ[3], 'center'); });
    ['LOCK', 'PHASE', 'BUFFER'].forEach((n, i) => { const x = 330 + i * 92, y0 = 60, y1 = 262, lv = go ? Math.min(1, p * (1.6 - i * 0.25)) : 0.12 + 0.04 * Math.sin(t * 1.3 + i); g.fillStyle = TQS; g.fillRect(x, y0, 60, y1 - y0);
      for (let s = 0; s < 14; s++) { const yy = y1 - (s + 1) * (y1 - y0) / 14; if (s / 14 < lv) { g.fillStyle = s > 10 ? TQ[1] : TQ[i % 2 ? 2 : 0]; g.fillRect(x + 4, yy + 3, 52, (y1 - y0) / 14 - 5); } } tx(n, x + 30, 280, 16, TQ[2], 'center', 700); });
    cap(620, 392, go ? (go.kind === 'cargo' ? 'ENERGIZING · CARGO' : 'ENERGIZING') : 'STANDBY', go ? TQ[1] : TQ[0]);
    [['TARGET', go && go.kind === 'cargo' ? 'CARGO PAD' : T.n.toUpperCase()], ['RANGE', T.rng.toUpperCase()], ['SIGNAL', go ? (92 + 7 * p).toFixed(1) + '%' : T.none ? 'NONE' : 'LOCKED'], ['BUFFER', (0.02 + 0.6 * K).toFixed(2)], ['ADVICE', T.note.toUpperCase()]].forEach(([a, b2], i) => { tx(a, 624, 74 + i * 42, 16, TQ[3], 'left', 700); let fs = 21; g.font = `600 ${fs}px ${MONO}`; while (fs > 11 && g.measureText(b2).width > 290) { fs--; g.font = `600 ${fs}px ${MONO}`; } num(b2, 1010, 76 + i * 42, fs, i === 2 && go ? TQ[1] : TQ[2], 'right'); g.fillStyle = 'rgba(127,208,255,0.25)'; g.fillRect(624, 94 + i * 42, 386, 1); }); });
  P(TP_LV.PST, (w, h) => { const on = !!go, fl = on && Math.floor(t * 3) % 2; g.fillStyle = on ? (fl ? TQ[1] : '#7a4a14') : '#0e2a3c'; g.beginPath(); g.roundRect(10, 10, w - 20, h - 54, 26); g.fill(); tx(on ? 'STAND CLEAR' : go === null && TPORT.diag != null ? 'BUFFER CHECK' : 'PADS CLEAR', w / 2, (h - 34) / 2 + 6, 64, on ? TQK : TQ[0], 'center', 700);
    g.fillStyle = TQS; g.fillRect(10, h - 34, w - 20, 22); g.fillStyle = on ? TQ[1] : TQ[3]; g.fillRect(10, h - 34, (w - 20) * (on ? p : TPORT.diag != null ? Math.min(1, (t - TPORT.diag) / 6) : 0.04 + 0.02 * Math.sin(t)), 22); });
  P(TP_LV.SIG, (w, h) => { g.fillStyle = TQ[0]; g.beginPath(); g.roundRect(8, 8, 220, 26, [13, 0, 0, 13]); g.fill(); tx('PATTERN SIGNAL', 22, 22, 17, TQK, 'left', 700); g.fillStyle = TQ[3]; g.fillRect(232, 8, w - 240, 26);
    g.strokeStyle = TQ[0]; g.lineWidth = 2.5; g.beginPath(); for (let x = 0; x <= 300; x += 3) { const y = 108 + Math.sin(x * 0.05 - t * 3) * 22 * (0.4 + 0.6 * Math.sin(x * 0.011 + t * 0.7)) * (1 + 2 * Math.max(K, Kd * 0.6)); if (x) g.lineTo(12 + x, y); else g.moveTo(12 + x, y); } g.stroke(); g.lineWidth = 1;
    for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++) { const on = mulberry(i * 7 + j * 31 + Math.floor(t * 2))() < 0.25 + 0.75 * Math.max(K, Kd); g.fillStyle = on ? ((i + j) % 5 === 0 ? TQ[1] : TQ[0]) : '#0f2333'; g.fillRect(330 + i * 29, 52 + j * 30, 24, 24); } tx(go ? 'HOLDING A PATTERN' : TPORT.diag != null ? 'CHECKING THE RACKS' : 'BUFFERS EMPTY', 12, h - 20, 16, go ? TQ[1] : TQ[2], 'left', 700); });
  if (typeof reactBoard === 'function') reactBoard(g, 'tport', t); // the ship's news under the operator's readings (react.js)
}
function tportInit() {
  if (TPORT.A) return; const k2 = TEX_HALF ? 1 : 1.5, A = cnv(Math.round(2048 * k2), Math.round(TP_H * k2)), L = cnv(1024, 512), ct = (c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso; return t; };
  TPORT.k2 = k2; TPORT.A = { c: A, g: A.getContext('2d', { willReadFrequently: true }) }; tportPaint(); TPORT.A.t = ct(A); TPORT.L = { c: L, g: L.getContext('2d'), k: -1 }; tportLive(0); TPORT.L.t = ct(L); TPORT.faces = [TPORT.L]; TPORT.sig = tportSig();
}

// the floor under you: the dais's step and top, the cargo pad (read through engFloor, eng.js)
function tportFloor(x, z) {
  if (!TPORT.built) return 0; const D = TPORT_D, d = Math.hypot(x - D.c[0], z - D.c[1]);
  if (d < D.r2) return D.h2; if (d < D.r) return D.h1;
  return Math.abs(x - D.cargo[0]) < D.cargo[2] && Math.abs(z - D.cargo[1]) < D.cargo[2] ? D.hc : 0;
}
// each frame while the room can be seen: the beam (energize: up, hold, fade over 4.5 s), the pads' glow, the lights that
// brighten with it (the ribs, the conduits, the way in), the live image, the condition image when something changed
function tportFrame(t) {
  const go = TPORT.go;
  if (go) { if (go.t0 == null) go.t0 = t; go.p = Math.min(1, (t - go.t0) / 4.5); const p = go.p;
    TPORT.k = p < 0.22 ? p / 0.22 : p < 0.68 ? 1 : Math.max(0, (1 - p) / 0.32);
    if (go.kind === 'cargo') { const v = clamp((p - 0.3) / 0.35, 0, 1), o = TPORT.cargo ? 1 - v : v; TPM.cargoIn.opacity = o; TPM.cargoIn.emissiveIntensity = 1.4 * (1 - Math.abs(o - 0.5) * 2) + 0.05; TPORT.box.visible = o > 0.01; }
    if (p >= 1) { const T = tportTarget(); if (go.kind === 'cargo') { TPORT.cargo = !TPORT.cargo; TPM.cargoIn.opacity = TPORT.cargo ? 1 : 0; TPM.cargoIn.emissiveIntensity = 0; TPORT.box.visible = TPORT.cargo; tportLogAdd('CARGO', TPORT.cargo ? 'ONE CONTAINER ABOARD' : 'ONE CONTAINER SENT'); } else tportLogAdd('PAD CYCLE', T.none ? 'TEST: NO TARGET AT WARP' : 'PADS EMPTY · LOCK ON ' + T.n.toUpperCase());
      TPORT.go = null; TPORT.k = 0; beep([880, 1320], 0.09, 0.04); toast(go.kind === 'cargo' ? (TPORT.cargo ? 'Container aboard and stable.' : 'Container sent.') : 'Transport complete. All patterns stable.', 'Transporter room'); if (typeof renderPanel === 'function') renderPanel(); } }
  if (TPORT.diag != null && t - TPORT.diag > 6) { TPORT.diag = null; TPORT.checked = true; beep([660, 990], 0.08, 0.035); toast('All four buffer racks pass.', 'Transporter room'); if (typeof renderPanel === 'function') renderPanel(); }
  const K = TPORT.k, pads = !TPORT.go || TPORT.go.kind === 'pads', tt = reduceMotion ? 0 : t, Kd = TPORT.diag != null ? 0.5 + 0.5 * Math.sin((t - TPORT.diag) * 5) : 0;
  TPM.beam.uniforms.t.value = tt; TPM.beam.uniforms.k.value = K; TPORT.beam.visible = K > 0.005 && pads; TPORT.cbeam.visible = K > 0.005 && !pads;
  TPM.pad.emissiveIntensity = 0.55 + 0.08 * Math.sin(tt * 1.7) + (pads ? 2.4 * K : 0); TPM.emit.emissiveIntensity = 0.35 + (pads ? 1.6 * K : 0);
  TPM.ice.color.setHex(0x7fd0ff).multiplyScalar(1 + 0.5 * K);
  if (TPORT.mats) TPORT.mats.glowK.color.setScalar(0.6 + 0.12 * Math.sin(tt * 1.7) + 1.5 * Math.max(K, Kd));
  if (TPORT.L) { const k = Math.floor(t * 8); if (k !== TPORT.L.k) { TPORT.L.k = k; tportLive(t); TPORT.L.t.needsUpdate = true; } const s = tportSig(); if (s !== TPORT.sig) { TPORT.sig = s; tportPaint(); } }
}
function tportEnergize(kind) { if (TPORT.go) return; TPORT.go = { kind, t0: null }; whoosh(true); beep([440, 660, 990], 0.12, 0.035); if (typeof renderPanel === 'function') renderPanel(); }

function tportBuild() {
  if (TPORT.built) return; TPORT.built = true; tportInit();
  const had = new Set(ENGROOT.children.concat(ENG.dg[6].children)); // what's new after the build is this room's (engSideRooms hides it off its deck)
  const L = shipTransporterLayout(6), F = shipFloorPlan(6), room = F.spaces.find((s) => s.n === 'Transporter room'), DG = ENG.dg[6], K = { root: DG, segs: ENG.segs[6], obs: ENG.obs[6], labels: [] };
  const RP = engP(room.poly), RH = STD.room.h, Y6 = deckY(6), xs = RP.map((p) => p[0]), zs = RP.map((p) => p[1]), [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)], dz = ewz(...L.door), D = TPORT_D;
  ENG.tpBox = [x0, x1, z0, z1]; ENG.rooms[6].splice(ENG.rooms[6].length - 1, 0, { label: 'Transporter room', x0, x1, z0, z1 });
  const B = BOX, [cx, cz] = ewz(...L.dais.c), padW = L.pads.map((p) => ewz(...p)), place = (it, y) => { const [x, z] = ewz(...it.c); return { x, z, y: Y6 + (y || 0), ry: Math.atan2(it.f[1], it.f[0]) }; };
  const cyl = (r0, r1, h, seg, mat, x, y, z, open, a0, aL) => mesh(new THREE.CylinderGeometry(r0, r1, h, seg, 1, !!open, a0 || 0, aL || Math.PI * 2), mat, x, y, z, DG);
  // parts that share a material are gathered and drawn as one mesh each (steel, the ice-blue lines, dark trim, the cargo pad's edging and plates)
  const steelL = [], iceL = [], darkL = [], hazL = [], padL = [], part = (l, g, x, y, z) => l.push([g, new THREE.Matrix4().makeTranslation(x, y, z)]), CG = (r0, r1, h, seg, open, a0, aL) => new THREE.CylinderGeometry(r0, r1, h, seg, 1, !!open, a0 || 0, aL || Math.PI * 2);
  const flatRing = (ri, ro, seg, mat, y, x, z) => { const m = mesh(new THREE.RingGeometry(ri, ro, seg), mat, x === undefined ? cx : x, y, z === undefined ? cz : z, DG); m.rotation.x = -Math.PI / 2; return m; };
  // the shell: floor, ceiling, walls (the 'tport' kind: blue-steel panels, an ice-blue line), the door from the lobby
  engFlat(DG, RP, null, 0.002, TPM.floor); engFlat(DG, RP, null, RH, TPM.ceil, true);
  engWalls(K, RP, roomWallMat(RH, 'tport'), RH, [{ x: dz[0], z: dz[1], w: 1.2 }]);
  doorAt(dz[0], dz[1], 0, 'Transporter', 'eng:tport', true, true, DG, 6);
  tportStations();
  // the dais: a step ring and a raised top, lit lines round both risers, a dark trim ring on the floor round its foot
  part(steelL, CG(D.r, D.r + 0.03, D.h1, 72), cx, D.h1 / 2, cz); part(steelL, CG(D.r2, D.r2 + 0.02, D.h2 - D.h1, 64), cx, D.h1 + (D.h2 - D.h1) / 2, cz);
  flatRing(D.r2, D.r, 72, ENGM.tread, D.h1 + 0.001); { const top = mesh(new THREE.CircleGeometry(D.r2, 72), TPM.dais, cx, D.h2 + 0.001, cz, DG); top.rotation.x = -Math.PI / 2; }
  part(iceL, CG(D.r + 0.035, D.r + 0.035, 0.022, 72, true), cx, D.h1 - 0.03, cz); part(iceL, CG(D.r2 + 0.025, D.r2 + 0.025, 0.018, 64, true), cx, D.h2 - 0.03, cz);
  flatRing(D.r + 0.03, D.r + 0.2, 72, ENGM.dark, 0.004); flatRing(D.r + 0.2, D.r + 0.225, 72, TPM.iceDim, 0.005);
  flatRing(D.r - 0.06, D.r - 0.03, 72, TPM.amber, D.h1 + 0.002); // the step's nosing line (amber: mind the edge)
  // the pads: hexagonal, each a dark collar, the faceted emitter face, a lit edge; and a lens over each in the ceiling
  TPORT.pads = kitProps({ root: ENGROOT }, [engPart(new THREE.CylinderGeometry(0.5, 0.52, 0.04, 6), ENGM.dark, 0, 0.02, 0), engPart(new THREE.CylinderGeometry(0.43, 0.45, 0.03, 6), TPM.pad, 0, 0.045, 0), engPart(new THREE.CylinderGeometry(0.47, 0.47, 0.012, 6, 1, true), TPM.ice, 0, 0.042, 0)],
    padW.map(([x, z]) => ({ x, z, y: Y6 + D.h2, ry: 0 })), 'transporter pads');
  // the ceiling emitter: a round housing over the dais, its underside (seven lens rings), a lit rim, a lens over each pad
  part(darkL, CG(2.32, 2.2, 0.2, 72), cx, RH - 0.1, cz); { const u = mesh(new THREE.CircleGeometry(2.2, 72), TPM.emit, cx, RH - 0.201, cz, DG); u.rotation.x = Math.PI / 2; u.rotation.z = Math.PI; }
  part(iceL, CG(2.205, 2.205, 0.025, 72, true), cx, RH - 0.19, cz); part(darkL, CG(1.35, 1.35, 0.06, 64, true), cx, RH - 0.23, cz);
  kitProps({ root: ENGROOT }, [engPart(new THREE.CylinderGeometry(0.34, 0.3, 0.07, 6), ENGM.dark, 0, -0.035, 0), engPart(new THREE.CylinderGeometry(0.26, 0.26, 0.01, 6), TPM.pad, 0, -0.075, 0)], padW.map(([x, z]) => ({ x, z, y: Y6 + RH - 0.2, ry: 0 })), 'transporter lenses');
  // the shroud: a curved backing behind the dais (forward side), ribs standing in front of it, each with a lit strip
  { const S = L.shroud, a0 = S.a0 * Math.PI / 180, aL = (S.a1 - S.a0) * Math.PI / 180, rr = S.r;
    cyl(rr + 0.08, rr + 0.08, RH, 36, TPM.panel, cx, RH / 2, cz, true, a0, aL);
    const ribs = []; for (let a = S.a0; a <= S.a1 + 0.01; a += 12) { const t = a * Math.PI / 180; ribs.push({ x: cx + rr * Math.sin(t), z: cz + rr * Math.cos(t), y: Y6, ry: t + Math.PI }); }
    kitProps({ root: ENGROOT }, [engPart(B(0.1, RH, 0.2), ENGM.dark, 0, RH / 2, 0), engPart(B(0.035, RH - 0.9, 0.01), TPM.ice, 0, RH / 2 + 0.1, 0.105), engPart(B(0.14, 0.3, 0.24), TPM.steel, 0, 0.15, 0), engPart(B(0.14, 0.12, 0.24), TPM.steel, 0, RH - 0.06, 0)], ribs, 'shroud ribs');
    for (let a = S.a0; a < S.a1; a += 12) { const t0 = a * Math.PI / 180, t1 = (a + 12) * Math.PI / 180; kitSeg(K, cx + rr * Math.sin(t0), cz + rr * Math.cos(t0), cx + rr * Math.sin(t1), cz + rr * Math.cos(t1), 0.2); }
    part(iceL, CG(rr + 0.03, rr + 0.03, 0.03, 36, true, a0, aL), cx, RH - 0.34, cz); cyl(rr + 0.03, rr + 0.03, 0.02, 36, TPM.amber, cx, 0.34, cz, true, a0, aL); }
  // the beam columns (hidden until energize): one geometry for all seven, one for the cargo pad
  { const list = padW.map(([x, z]) => [new THREE.CylinderGeometry(0.4, 0.4, 2.2, 24, 1, true), new THREE.Matrix4().makeTranslation(x, D.h2 + 0.05 + 1.1, z)]);
    TPORT.beam = mesh(kitGeo(list), TPM.beam, 0, 0, 0, DG); TPORT.beam.visible = false; TPORT.beam.renderOrder = 5; TPORT.beam.frustumCulled = false;
    const [cxp, czp, hs] = D.cargo; TPORT.cbeam = mesh(new THREE.CylinderGeometry(hs * Math.SQRT2 * 0.92, hs * Math.SQRT2 * 0.92, 2.3, 4, 1, true, Math.PI / 4), TPM.beam, cxp, D.hc + 1.15, czp, DG); TPORT.cbeam.visible = false; TPORT.cbeam.renderOrder = 5; }
  const it = (k) => L.items.filter((i) => i.k === k);
  L.items.filter((i) => i.k !== 'cargopad').forEach((i) => { const W = engP(i.poly); W.forEach((A, j) => { const Bq = W[(j + 1) % W.length]; kitSeg(K, A[0], A[1], Bq[0], Bq[1], 0.3); }); });
  // the cargo pad: a low square platform, hazard edging, four square emitter plates; a square emitter overhead
  { const [x, z, hs] = D.cargo;
    part(steelL, B(hs * 2, D.hc, hs * 2), x, D.hc / 2, z); [[0, -hs + 0.06, hs * 2, 0.12], [0, hs - 0.06, hs * 2, 0.12], [-hs + 0.06, 0, 0.12, hs * 2 - 0.24], [hs - 0.06, 0, 0.12, hs * 2 - 0.24]].forEach(([dx, dzz, w, d]) => part(hazL, B(w, 0.004, d), x + dx, D.hc + 0.002, z + dzz));
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => part(padL, B(0.86, 0.02, 0.86), x + a * 0.48, D.hc + 0.01, z + b * 0.48));
    part(darkL, B(hs * 2 + 0.1, 0.16, hs * 2 + 0.1), x, RH - 0.08, z); mesh(B(hs * 2 - 0.2, 0.01, hs * 2 - 0.2), TPM.emit, x, RH - 0.165, z, DG);
    [[0, -hs - 0.03, hs * 2 + 0.1, 0.02], [0, hs + 0.03, hs * 2 + 0.1, 0.02], [-hs - 0.03, 0, 0.02, hs * 2 + 0.1], [hs + 0.03, 0, 0.02, hs * 2 + 0.1]].forEach(([dx, dzz, w, d]) => part(iceL, B(w, 0.025, d), x + dx, RH - 0.15, z + dzz));
    TPORT.box = mesh(RBOX(1.0, 0.8, 0.9, 0.03), TPM.cargoIn, x, D.hc + 0.4, z, DG); TPORT.box.visible = false; TPORT.box.renderOrder = 4; }
  [[steelL, TPM.steel], [iceL, TPM.ice], [darkL, ENGM.dark], [hazL, ENGM.haz], [padL, TPM.pad]].forEach(([l, m]) => mesh(kitGeo(l), m, 0, 0, 0, DG));
  // cargo waiting: two containers side by side, one on top
  kitProps({ root: ENGROOT }, [engPart(RBOX(0.88, 0.72, 0.84, 0.03), TPM.crate, -0.47, 0.36, 0), engPart(RBOX(0.88, 0.72, 0.84, 0.03), TPM.crate, 0.47, 0.36, 0.02), engPart(RBOX(0.86, 0.6, 0.8, 0.03), TPM.crate, -0.2, 1.02, 0)], it('crates').map((i) => place(i)), 'cargo crates');

  // ---- the fit-out (visual pass, part 7): one mesh per material ----
  const b = TPORT.b = loungeBuilder(), { M, add, grid } = b, P = { dark: [0.028, 0.032, 0.04], cab: [0.07, 0.078, 0.092], mid: [0.13, 0.14, 0.16], steel: [0.3, 0.32, 0.35], hide: [0.05, 0.07, 0.1], case: [0.2, 0.21, 0.23], amber: [0.5, 0.26, 0.05] }, one = [1, 1, 1], uv = TP_UV, luv = TP_LUV;
  const GI = (k) => [0.5 * k, 0.82 * k, 1.0 * k], GA = (k) => [1.0 * k, 0.52 * k, 0.16 * k], GW = (k) => [0.85 * k, 0.92 * k, 1.0 * k], GG = (k) => [0.45 * k, 0.85 * k, 0.5 * k];
  const FA = (x, z, ry) => engFrameAt({ x, z, y: Y6, ry }, b), W = FA(0, 0, 0), box = (k, xa, xb, ya, yb, za, zb, c) => W.bx(k, Math.min(xa, xb), Math.max(xa, xb), ya, yb, Math.min(za, zb), Math.max(za, zb), c);
  const hit = (id, x, y, z, w, h, d, ry) => { const m = addHit(B(w, h, d), { station: id }, DG, x, y, z); if (ry) m.rotation.y = ry; FUNC[id] = 'acc'; return m; }, lit = (x, y, z, k, c, r) => ENG.lights.push([x, Y6 + y, z, k, 'T', 'o', c || [0.6, 0.85, 1.0], r || 5]);
  const front = (Ff, xa, xb, ya, yb, z, c) => Ff.bx('metal', xa, xb, ya, yb, z, z + 0.008, (x, y) => { const q = Math.max(0, (y - Y6 - ya) / (yb - ya)), k = q * q; return [P.dark[0] + c[0] * k, P.dark[1] + c[1] * k, P.dark[2] + c[2] * k]; }); // a panel lit from the edge light over it
  const seat = (Ff, lx, lz, ry2) => { Ff.geo('metal', new THREE.CylinderGeometry(0.22, 0.24, 0.03, 16), lx, 0.015, lz, P.dark); Ff.geo('metal', new THREE.CylinderGeometry(0.035, 0.045, 0.42, 8), lx, 0.24, lz, P.steel); Ff.geo('metal', RBOX(0.46, 0.07, 0.44, 0.02), lx, 0.47, lz, P.hide, ry2);
    Ff.geo('metal', RBOX(0.44, 0.4, 0.05, 0.02), lx + Math.sin(ry2) * 0.21, 0.75, lz + Math.cos(ry2) * 0.21, P.hide, ry2, 0.1); const q = Ff.f.W(lx, lz); kitObs(K, q[0], q[1], 0.28); Ff.shade(lx - 0.2, lx + 0.2, lz - 0.2, lz + 0.2, 0.6, 0.15); };

  // the operator's console: a wide head carrying the live face, a notice standing behind it, a wing each side (pads, target)
  { const p = place(it('tpcon')[0]), Fo = FA(p.x, p.z, p.ry), th = 0.2; Fo.bx('metal', -1.0, 1.0, 0, 0.08, -0.33, 0.13, P.dark); Fo.bx('glowK', -0.96, 0.96, 0.02, 0.04, 0.13, 0.134, GI(1)); Fo.bx('metal', -1.06, 1.06, 0.08, 0.86, -0.34, 0.1, P.cab); front(Fo, -0.98, 0.98, 0.16, 0.78, 0.1, [0.06, 0.16, 0.24]);
    Fo.geo('metal', new THREE.BoxGeometry(2.4, 0.06, 0.8), 0, 0.9, 0, P.dark, 0, th); Fo.slope('live', 2.2, 0.6445, 0, 0.9 + 0.032 * Math.cos(th), 0.032 * Math.sin(th), th, luv('CON')); Fo.geo('glowK', new THREE.BoxGeometry(2.34, 0.012, 0.012), 0, 0.9 - 0.4 * Math.sin(th) - 0.028, 0.4 * Math.cos(th), GI(1), 0, th);
    [-1, 1].forEach((s) => { Fo.bx('metal', Math.min(s * 1.11, s * 1.23), Math.max(s * 1.11, s * 1.23), 0, 1.0, -0.34, 0.22, P.dark); const ry2 = -s * 0.5, lx = s * 1.72, lz = 0.12; Fo.geo('metal', new THREE.BoxGeometry(0.42, 0.88, 0.34), lx, 0.44, lz - 0.05, P.cab, ry2); Fo.geo('metal', new THREE.BoxGeometry(0.6, 0.05, 0.6), lx, 0.95, lz, P.dark, ry2, 0.3);
      b.add('art', new THREE.PlaneGeometry(0.5, 0.5), Fo.f.m(lx - Math.sin(ry2) * 0 , Y6 + 0.95 + 0.027 * Math.cos(0.3), lz + 0.027 * Math.sin(0.3), ry2, -(Math.PI / 2 - 0.3)), one, uv(s < 0 ? 'W0' : 'W1')); Fo.shade(lx - 0.25, lx + 0.25, lz - 0.25, lz + 0.2, 0.55, 0.25); const q = Fo.f.W(lx, lz); kitObs(K, q[0], q[1], 0.3); });
    Fo.bx('metal', -0.52, 0.52, 1.0, 1.42, -0.4, -0.34, P.dark); Fo.scr('live', -0.47, 0.47, 1.025, 1.392, -0.336, luv('PST')); [-0.4, 0.4].forEach((x) => Fo.bx('metal', x - 0.02, x + 0.02, 0.9, 1.0, -0.39, -0.35, P.steel));
    Fo.bx('metal', -0.96, 0.96, 0.16, 0.78, -0.348, -0.34, P.dark); Fo.scr('art', -0.45, 0.45, 0.5, 0.725, -0.35, uv('SIGN'), Math.PI); for (let k = 0; k < 4; k++) Fo.bx('metal', -0.8, 0.8, 0.22 + k * 0.05, 0.245 + k * 0.05, -0.354, -0.348, P.mid); [-0.9, 0.9].forEach((x) => Fo.bx('glowK', x - 0.012, x + 0.012, 0.2, 0.76, -0.352, -0.348, GI(1))); // (its back, toward the dais: the room's name)
    Fo.pool(-1.0, 1.0, 0.3, 1.9, GI(0.1)); Fo.shade(-1.06, 1.06, -0.34, 0.14, 0.5, 0.35); hit('tpcon', p.x, 1.0, p.z, 2.4, 0.4, 0.9); lit(p.x, 1.3, p.z + 0.6, 0.25); }
  // the cargo console: a pedestal and a head tipped up to its operator
  { const p = place(it('cargocon')[0]), Fc = FA(p.x, p.z, p.ry), th = 0.25; Fc.bx('metal', -0.35, 0.35, 0, 0.05, -0.29, 0.21, P.dark); Fc.bx('metal', -0.2, 0.2, 0.05, 0.86, -0.26, 0.1, P.cab); front(Fc, -0.16, 0.16, 0.14, 0.76, 0.1, [0.22, 0.1, 0.02]);
    Fc.geo('metal', new THREE.BoxGeometry(1.16, 0.05, 0.56), 0, 0.9, 0, P.dark, 0, th); Fc.slope('art', 1.04, 0.42, 0, 0.9 + 0.027 * Math.cos(th), 0.027 * Math.sin(th), th, uv('CGO')); Fc.geo('glow', new THREE.BoxGeometry(1.1, 0.012, 0.012), 0, 0.9 - 0.28 * Math.sin(th) - 0.024, 0.28 * Math.cos(th), GA(0.9), 0, th);
    Fc.pool(-0.6, 0.6, 0.25, 1.4, GA(0.07)); Fc.shade(-0.4, 0.4, -0.3, 0.22, 0.55, 0.3); hit('tp:cargo', p.x, 1.0, p.z, 1.2, 0.5, 0.7); }
  // the chief's desk: two screens on arms, a strip of keys, a seat
  { const p = place(it('tpsup')[0]), Fd = FA(p.x, p.z, p.ry); Fd.bx('metal', -0.7, 0.7, 0.74, 0.79, -0.35, 0.35, P.dark); [-0.5, 0.5].forEach((x) => Fd.bx('metal', x - 0.18, x + 0.18, 0, 0.74, -0.31, 0.31, P.cab)); Fd.bx('metal', -0.32, 0.32, 0.2, 0.74, -0.32, -0.29, P.cab); Fd.bx('glowK', -0.68, 0.68, 0.725, 0.738, 0.35, 0.354, GI(1));
    [[-0.36, 'CH0'], [0.36, 'CH1']].forEach(([x, k]) => { Fd.bx('metal', x - 0.025, x + 0.025, 0.79, 0.98, -0.28, -0.24, P.steel); Fd.bx('metal', x - 0.345, x + 0.345, 0.96, 1.375, -0.28, -0.25, P.dark); Fd.scr('art', x - 0.33, x + 0.33, 0.982, 1.353, -0.248, uv(k)); });
    Fd.slope('live', 0.5, 0.195, 0, 0.797, 0.12, 0.05, luv('SIG')); seat(Fd, 0, 0.78, 0); Fd.shade(-0.7, 0.7, -0.35, 0.35, 0.55, 0.3); Fd.pool(-0.7, 0.7, 0.36, 1.5, GI(0.07)); hit('tp:chief', p.x, 1.1, p.z, 1.4, 0.9, 0.8); }
  // the pattern-buffer racks: a cabinet each, its front a wall of modules that blink, its name over it, a line of light at its foot
  it('bufrack').map((i) => place(i)).forEach((p, i) => { const Fr = FA(p.x, p.z, p.ry); Fr.bx('metal', -0.58, 0.58, 0, 2.2, -0.28, 0.24, P.cab); Fr.bx('metal', -0.6, 0.6, 0, 0.1, -0.29, 0.29, P.dark); Fr.bx('metal', -0.6, 0.6, 2.2, 2.36, -0.29, 0.27, P.dark); Fr.scr('art', -0.54, 0.54, 0.24, 2.1, 0.244, uv('RACKF')); Fr.scr('art', -0.525, 0.525, 2.21, 2.35, 0.274, uv('R' + i));
    Fr.bx('glowK', -0.5, 0.5, 0.11, 0.13, 0.29, 0.294, GI(1)); [-0.585, 0.585].forEach((x) => Fr.bx('glowK', x - 0.008, x + 0.008, 0.3, 2.05, 0.24, 0.244, GI(0.8))); Fr.pool(-0.55, 0.55, 0.3, 1.5, GI(0.09)); Fr.shade(-0.6, 0.6, -0.29, 0.29, 0.5, 0.3); });
  { const rk = it('bufrack').map((i) => place(i)); hit('tp:buffers', rk[0].x + 0.4, 1.2, (rk[0].z + rk[3].z) / 2, 0.5, 2.2, rk[3].z - rk[0].z + 1.2); lit(rk[1].x + 0.9, 1.2, (rk[0].z + rk[3].z) / 2, 0.3); }
  // the away-team lockers: two doors with windows onto racked kit, a lit strip, cased gear in the bay below, its name over it
  it('gearlock').map((i) => place(i)).forEach((p, i) => { const Fl = FA(p.x, p.z, p.ry); Fl.bx('metal', -0.58, 0.58, 0, 2.1, -0.28, 0.24, P.cab); Fl.bx('metal', -0.6, 0.6, 2.1, 2.26, -0.29, 0.27, P.dark); Fl.scr('art', -0.525, 0.525, 2.11, 2.25, 0.274, uv('K' + i)); Fl.bx('metal', -0.56, 0.56, 0.12, 0.72, 0.17, 0.19, P.dark);
    [-0.285, 0.285].forEach((x) => { Fl.bx('metal', x - 0.27, x + 0.27, 0.75, 2.05, 0.24, 0.27, P.mid); Fl.bx('metal', x - 0.18, x + 0.18, 1.41, 1.91, 0.27, 0.276, P.dark); Fl.bx('glow', x - 0.15, x + 0.15, 1.44, 1.5, 0.276, 0.28, GI(0.35)); Fl.bx('metal', x - 0.1, x + 0.1, 1.55, 1.86, 0.276, 0.282, [0.16, 0.2, 0.26]); Fl.bx('metal', x + (x < 0 ? 0.2 : -0.23), x + (x < 0 ? 0.23 : -0.2), 1.13, 1.43, 0.27, 0.31, P.steel); });
    Fl.bx('glowK', -0.012, 0.012, 0.85, 1.95, 0.27, 0.274, GI(1)); [[-0.34, 0.24, 0.34], [0.02, 0.2, 0.34], [0.36, 0.3, 0.28]].forEach(([x, h, w], k) => { Fl.bx('metal', x - w / 2, x + w / 2, 0.12, 0.12 + h, -0.16, 0.2, k === 2 ? P.dark : P.case); Fl.bx('metal', x - w / 2, x + w / 2, 0.12 + h * 0.55, 0.12 + h * 0.7, 0.2, 0.204, k === 2 ? P.steel : P.amber); });
    Fl.bx('metal', -0.55, 0.55, 0.08, 0.12, -0.14, 0.26, P.steel); Fl.shade(-0.6, 0.6, -0.29, 0.27, 0.5, 0.3); const q = Fl.f.W(0, 0.2); hit('tp:lockers', q[0], 1.2, q[1], 1.2, 2.0, 0.5, p.ry); });

  // the wall displays where the plan puts them (buffers and target forward, the log aft), the sign, a portal round the door
  [['BUF', 'tp:buffers'], ['TGT', 'tp:target'], ['LOG', 'tp:log']].forEach(([k, id], i) => { const d = L.displays[i], A = ewz(...d.a), Bp = ewz(...d.b), w = Math.hypot(Bp[0] - A[0], Bp[1] - A[1]), mx = (A[0] + Bp[0]) / 2, mz = (A[1] + Bp[1]) / 2, n = engIn2(RP, A, Bp), Fw = FA(mx + n[0] * STD.inset, mz + n[1] * STD.inset, Math.atan2(n[0], n[1]));
    Fw.bx('metal', -w / 2 - 0.07, w / 2 + 0.07, d.y0 - 0.07, d.y1 + 0.07, 0, 0.06, P.dark); Fw.scr('art', -w / 2, w / 2, d.y0, d.y1, 0.064, uv(k)); Fw.bx('glowK', -w / 2 - 0.05, w / 2 + 0.05, d.y0 - 0.1, d.y0 - 0.08, 0.02, 0.066, GI(1)); Fw.pool(-w / 2, w / 2, 0.1, 2.2, GI(0.07)); hit(id, mx + n[0] * 0.3, (d.y0 + d.y1) / 2, mz + n[1] * 0.3, Math.abs(n[1]) * w + 0.4, d.y1 - d.y0, Math.abs(n[0]) * w + 0.4); lit(mx + n[0] * 0.6, (d.y0 + d.y1) / 2, mz + n[1] * 0.6, 0.2, null, 6); });
  { const Fa = FA(0, z1 - STD.inset, Math.PI); Fa.scr('art', -3.15, -2.25, 2.4, 2.625, 0.012, uv('SIGN')); // (over the log) engPortal(FA(dz[0], z1 - STD.inset, Math.PI), 'art', uv('DOOR'));
    // the schedule (port of the door; this frame's +x is the room's port side)
    Fa.bx('metal', 2.83, 6.17, 0.98, 2.42, 0, 0.07, P.dark); Fa.scr('art', 2.9, 6.1, 1.05, 2.35, 0.074, uv('SCH')); Fa.bx('glowK', 2.83, 6.17, 0.955, 0.98, 0.03, 0.075, GI(1)); Fa.bx('metal', 2.9, 6.1, 0, 0.86, 0, 0.14, P.cab); Fa.pool(2.9, 6.1, 0.15, 2.2, GI(0.08)); hit('tp:schedule', -4.5, 1.6, z1 - 0.4, 3.2, 1.4, 0.5); lit(-4.5, 1.6, z1 - 0.7, 0.22, null, 6);
    // the arch inside the door: everyone who comes aboard walks through it
    const az = 0.95; [-1.02, 1.02].forEach((o) => { Fa.bx('metal', -dz[0] + o - 0.07, -dz[0] + o + 0.07, 0, 2.34, az - 0.09, az + 0.09, P.cab); Fa.bx('glowK', -dz[0] + o - Math.sign(o) * 0.074, -dz[0] + o - Math.sign(o) * 0.07, 0.2, 2.2, az - 0.03, az + 0.03, GI(1)); const q = Fa.f.W(-dz[0] + o, az); kitObs(K, q[0], q[1], 0.12); }); Fa.bx('metal', -dz[0] - 1.09, -dz[0] + 1.09, 2.34, 2.5, az - 0.11, az + 0.11, P.dark); Fa.bx('glowK', -dz[0] - 0.9, -dz[0] + 0.9, 2.334, 2.34, az - 0.03, az + 0.03, GI(1));
    grid('add', [dz[0] - 0.95, Y6 + 0.012, z1 - STD.inset - az - 0.5], [1.9, 0, 0], [0, 0, 1.0], 4, 4, (s, t) => GI(0.09 * (1 - Math.pow(Math.abs(2 * s - 1), 2)) * (1 - Math.pow(Math.abs(2 * t - 1), 2)))); hit('tp:arch', dz[0], 1.3, z1 - STD.inset - az, 2.0, 2.2, 0.3); }

  // starboard: the cargo manifest on the wall, a sled parked under it with a case aboard
  { const Fs = FA(x1 - STD.inset, 55.2, -Math.PI / 2); Fs.bx('metal', -1.27, 1.27, 1.08, 2.42, 0, 0.07, P.dark); Fs.scr('art', -1.2, 1.2, 1.15, 2.35, 0.074, uv('MAN')); Fs.bx('glow', -1.27, 1.27, 1.055, 1.08, 0.03, 0.075, GA(0.9)); hit('tp:manifest', x1 - 0.4, 1.7, 55.2, 0.5, 1.3, 2.4); lit(x1 - 0.7, 1.7, 55.2, 0.22, [1.0, 0.7, 0.4], 5);
    Fs.bx('metal', -0.75, 0.75, 0.1, 0.2, 0.18, 1.1, P.cab); Fs.bx('glowK', -0.7, 0.7, 0.07, 0.1, 0.22, 1.06, GI(0.8)); [[-0.75, 0.18], [0.72, 0.18], [-0.75, 1.07], [0.72, 1.07]].forEach(([x, z]) => Fs.bx('metal', x, x + 0.03, 0.2, 0.5, z, z + 0.03, P.steel)); Fs.bx('metal', -0.75, 0.75, 0.48, 0.51, 0.18, 0.21, P.steel); Fs.bx('metal', 0.72, 0.75, 0.2, 1.0, 0.6, 0.66, P.steel); Fs.bx('metal', 0.6, 0.78, 0.98, 1.02, 0.55, 0.71, P.dark);
    Fs.geo('metal', RBOX(0.8, 0.5, 0.7, 0.03), -0.2, 0.45, 0.64, P.case); Fs.bx('metal', -0.6, 0.2, 0.42, 0.5, 0.99, 0.994, P.amber); const q = Fs.f.W(0, 0.64); kitObs(K, q[0], q[1], 0.75); Fs.shade(-0.75, 0.75, 0.18, 1.1, 0.5, 0.35); hit('tp:sled', q[0], 0.6, q[1], 1.0, 1.0, 1.5); }
  // port: the first-response alcove between the racks and the lockers (kits behind glass, a folded litter beside them)
  { const Fm = FA(x0 + STD.inset, 55.65, Math.PI / 2); Fm.bx('metal', -0.8, 0.8, 0, 2.2, 0, 0.3, P.cab); Fm.bx('metal', -0.82, 0.82, 2.2, 2.3, 0, 0.32, P.dark); Fm.bx('metal', -0.74, 0.3, 0.9, 2.05, 0.3, 0.31, P.dark); Fm.bx('glow', -0.7, 0.26, 1.98, 2.0, 0.26, 0.3, GW(0.7));
    [[1.72, 0.26], [1.36, 0.26], [1.0, 0.26]].forEach(([y, h], r) => { Fm.bx('metal', -0.7, 0.26, y - 0.03, y, 0.06, 0.3, P.steel); [-0.52, -0.2, 0.1].forEach((x, k) => { if ((r + k) % 4 === 3) return; Fm.bx('metal', x - 0.13, x + 0.13, y, y + h - 0.06, 0.1, 0.27, [0.55, 0.57, 0.6]); Fm.bx('glow', x - 0.05, x + 0.05, y + 0.07, y + 0.13, 0.27, 0.274, GG(0.8)); }); });
    Fm.bx('glass', -0.72, 0.28, 0.92, 2.03, 0.312, 0.32, one); Fm.bx('metal', 0.4, 0.72, 0.3, 2.0, 0.3, 0.4, [0.5, 0.26, 0.05]); [0.6, 1.1, 1.7].forEach((y) => Fm.bx('metal', 0.38, 0.74, y, y + 0.05, 0.3, 0.42, P.steel)); Fm.bx('metal', 0.44, 0.47, 0.25, 2.05, 0.4, 0.43, P.steel); Fm.bx('metal', 0.65, 0.68, 0.25, 2.05, 0.4, 0.43, P.steel);
    Fm.scr('art', -0.7, 0.26, 0.66, 0.803, 0.304, uv('MED')); Fm.bx('metal', -0.74, 0.3, 0.1, 0.6, 0.3, 0.31, P.dark); Fm.bx('metal', -0.3, -0.14, 0.33, 0.37, 0.31, 0.33, P.steel); kitSeg(K, x0 + 0.42, 54.85, x0 + 0.42, 56.45, 0.12); Fm.shade(-0.8, 0.8, 0, 0.32, 0.5, 0.3); Fm.pool(-0.7, 0.7, 0.33, 1.4, GG(0.06)); hit('tp:med', x0 + 0.5, 1.3, 55.65, 0.5, 2.0, 1.6); }
  // forward, port: the alignment bench under the buffers' display
  { const Fb = FA(-4.5, z0 + STD.inset, 0), th = 0.35; Fb.bx('metal', -1.2, 1.2, 0, 0.84, 0, 0.5, P.cab); Fb.bx('metal', -1.16, 1.16, 0, 0.08, 0.5, 0.52, P.dark); front(Fb, -1.14, 1.14, 0.14, 0.76, 0.5, [0.06, 0.16, 0.24]); for (let k = 0; k < 4; k++) Fb.bx('metal', -1.0, -0.4, 0.24 + k * 0.05, 0.265 + k * 0.05, 0.508, 0.514, P.mid);
    Fb.geo('metal', new THREE.BoxGeometry(2.44, 0.05, 0.6), 0, 0.92, 0.27, P.dark, 0, th); [[-0.6, 'BN0'], [0.6, 'BN1']].forEach(([x, k]) => Fb.slope('art', 1.1, 0.361, x, 0.92 + 0.027 * Math.cos(th), 0.27 + 0.027 * Math.sin(th), th, uv(k))); Fb.geo('glowK', new THREE.BoxGeometry(2.36, 0.012, 0.012), 0, 0.92 - 0.3 * Math.sin(th) - 0.026, 0.27 + 0.3 * Math.cos(th), GI(1), 0, th);
    kitSeg(K, -5.7, z0 + 0.62, -3.3, z0 + 0.62, 0.15); Fb.shade(-1.2, 1.2, 0, 0.52, 0.5, 0.3); Fb.pool(-1.1, 1.1, 0.56, 1.8, GI(0.08)); hit('tp:bench', -4.5, 1.0, z0 + 0.5, 2.4, 0.6, 0.8); }
  // a notice post either side of the way up onto the dais; the pads' numbers on the dais; the way in marked on the deck
  [-1, 1].forEach((s) => { const a = s * 0.78, x = cx + Math.sin(a) * (D.r + 0.32), z = cz + Math.cos(a) * (D.r + 0.32), Fp = FA(x, z, a); Fp.bx('metal', -0.16, 0.16, 0, 0.04, -0.12, 0.12, P.dark); Fp.bx('metal', -0.035, 0.035, 0.04, 1.05, -0.035, 0.035, P.steel); Fp.geo('metal', new THREE.BoxGeometry(0.56, 0.04, 0.26), 0, 1.1, 0.02, P.dark, 0, 0.7); Fp.slope('live', 0.5, 0.195, 0, 1.1 + 0.022 * Math.cos(0.7), 0.02 + 0.022 * Math.sin(0.7), 0.7, luv('PST'));
    Fp.geo('glowK', new THREE.CylinderGeometry(0.04, 0.04, 0.03, 10), 0, 1.24, -0.1, GI(1)); kitObs(K, x, z, 0.16); Fp.shade(-0.16, 0.16, -0.12, 0.12, 0.6, 0.15); });
  padW.forEach(([x, z], i) => { const d = i ? Math.hypot(x - cx, z - cz) : 1, ux = i ? (x - cx) / d : 0, uz = i ? (z - cz) / d : 1, px = x + ux * 0.66, pz = z + uz * 0.66; grid('art', [px - 0.09, Y6 + D.h2 + 0.004, pz + 0.09], [0.18, 0, 0], [0, 0, -0.18], 1, 1, one, uv('P' + i)); });
  { const path = [[dz[0], z1 - 1.6], [-2.15, 58.3], [-2.15, 55.6], [-1.3, 54.55]]; for (let i = 0; i < path.length - 1; i++) { const [ax, az] = path[i], [bx, bz] = path[i + 1], len = Math.hypot(bx - ax, bz - az), n = Math.floor(len / 0.5), ry = Math.atan2(-(bz - az), bx - ax);
      for (let k = 0; k < n; k++) { const t = (k + 0.5) / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t; [-1, 1].forEach((sd) => add('glowK', new THREE.BoxGeometry(0.16, 0.002, 0.03), M(x, Y6 + 0.008, z, ry + sd * 0.6 + Math.PI / 2 * 0, 0, 0).multiply(new THREE.Matrix4().makeTranslation(-0.06, 0, sd * 0.045)), GI(0.7))); } } }
  // the conduits overhead: from each buffer rack to the dais's emitter, on to the cargo emitter and out to the wall; bands of light on them
  { const pipe = (ax, az, bx, bz, r, y) => { const len = Math.hypot(bx - ax, bz - az), ry = Math.atan2(-(bz - az), bx - ax); add('metal', new THREE.CylinderGeometry(r, r, len, 10), M((ax + bx) / 2, Y6 + y, (az + bz) / 2, ry, 0, Math.PI / 2), P.cab); for (let s = 0.5; s < len - 0.2; s += 0.9) { const t = s / len; add('glowK', new THREE.CylinderGeometry(r + 0.008, r + 0.008, 0.05, 10), M(ax + (bx - ax) * t, Y6 + y, az + (bz - az) * t, ry, 0, Math.PI / 2), GI(1)); } };
    it('bufrack').map((i) => place(i)).forEach((p, i) => { const a = Math.atan2(p.x + 0.3 - cx, p.z - cz), ex = cx + Math.sin(a) * 2.3, ez = cz + Math.cos(a) * 2.3; pipe(p.x - 0.1, p.z, ex, ez, 0.06, RH - 0.1); add('metal', new THREE.CylinderGeometry(0.06, 0.06, RH - 2.4, 10), M(p.x - 0.1, Y6 + (RH + 2.36) / 2 - 0.02, p.z), P.cab); });
    pipe(cx + 2.3, cz + 0.2, D.cargo[0] - D.cargo[2] - 0.05, D.cargo[1], 0.07, RH - 0.1); pipe(D.cargo[0] + D.cargo[2] + 0.05, D.cargo[1], x1 - 0.1, D.cargo[1], 0.07, RH - 0.1); }
  // ribs on the starboard wall and one to port, a beam across the ceiling aft of the emitters
  { const sh = new THREE.Shape(); [[0, 0], [0.4, 0], [0.4, 0.22], [0.2, 0.95], [0.2, 2.05], [0.6, 2.5], [0.6, 2.75], [0, 2.75]].forEach(([d, y], i) => (i ? sh.lineTo(d, y) : sh.moveTo(d, y))); sh.closePath(); const rg = new THREE.ExtrudeGeometry(sh, { depth: 0.2, bevelEnabled: false }), XS = x1 - STD.inset;
    [[1, 50.75], [1, 53.75], [1, 56.62], [-1, 54.62], [-1, 56.62]].forEach(([sd, rz]) => { add('metal', rg, sd > 0 ? M(XS, Y6, rz + 0.1, Math.PI) : M(-XS, Y6, rz - 0.1), P.dark); const xf = sd * (XS - 0.2); box('glowK', xf, xf - sd * 0.004, 1.0, 2.0, rz - 0.02, rz + 0.02, GI(1)); W.shade(Math.min(sd * XS, sd * (XS - 0.4)), Math.max(sd * XS, sd * (XS - 0.4)), rz - 0.1, rz + 0.1, 0.55, 0.3); });
    box('metal', -XS + 0.6, XS - 0.6, 2.52, RH, 56.53, 56.71, P.dark); box('metal', -XS + 0.6, XS - 0.6, 2.48, 2.52, 56.49, 56.75, P.cab); [-4.6, -2.3, 2.3, 4.6].forEach((x) => box('glow', x - 0.3, x + 0.3, 2.474, 2.48, 56.58, 56.66, GW(0.8))); }
  // shade under the dais's rim and the cargo pad, a pool of the pads' light on the deck round the dais
  add('ao', new THREE.RingGeometry(D.r, D.r + 0.7, 64, 1), M(cx, Y6 + 0.006, cz, 0, -Math.PI / 2), (x, y, z) => { const k = Math.hypot(x - cx, z - cz) < D.r + 0.1 ? 0.5 : 1; return [k, k, k]; });
  add('add', new THREE.RingGeometry(D.r + 0.22, D.r + 2.4, 64, 1), M(cx, Y6 + 0.012, cz, 0, -Math.PI / 2), (x, y, z) => { const k = Math.max(0, 1 - (Math.hypot(x - cx, z - cz) - D.r - 0.22) / 2.18); return GI(0.08 * k * k); });

  // the meshes
  const g0 = group(0, 0, 0, 0, DG); g0.name = 'transporter fit-out'; g0.userData.noBatch = true; g0.position.y = -Y6; // (the builder's heights are the world's; the deck's group is at its floor)
  const metal = triSurface(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.65, envMapIntensity: 0.6 }), { set: 'paint', metres: 0.7, ns: 0.7, rv: 0.8, low: 0.6 });
  TPORT.mats = { metal, glow: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), glowK: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), art: ckAnim(new THREE.MeshBasicMaterial({ map: TPORT.A.t, toneMapped: false })), live: new THREE.MeshBasicMaterial({ map: TPORT.L.t, toneMapped: false }),
    glass: new THREE.MeshStandardMaterial({ color: 0x9fc4dc, transparent: true, opacity: 0.16, roughness: 0.05, metalness: 0.6, envMapIntensity: 1.1, depthWrite: false }),
    add: new THREE.MeshBasicMaterial({ vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }),
    ao: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, depthWrite: false, fog: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }) };
  ['metal', 'ao', 'add', 'glow', 'glowK', 'art', 'live', 'glass'].forEach((k) => { const g = b.geo(k); if (!g) return; const m = mesh(g, TPORT.mats[k], 0, 0, 0, g0); m.name = 'transporter fit ' + k; m.renderOrder = k === 'ao' ? 1 : k === 'add' ? 2 : 0; });

  // light: the dais (a cool glow from the pads), the emitter, the cargo pad; downlights clear of the emitters; coves all round
  ENG.lights.push([cx, Y6 + 0.9, cz, 1.2, 'T', 'o', [0.55, 0.82, 1.0], 7], [cx, Y6 + RH - 0.5, cz, 0.45, 'T', 'o', [0.6, 0.85, 1.0], 5], [D.cargo[0], Y6 + 1.2, D.cargo[1], 0.35, 'T', 'o', [0.6, 0.85, 1.0], 5]);
  for (let x = x0 + 1.6; x < x1 - 0.8; x += 3.2) for (let z = z0 + 1.6; z < z1 - 0.8; z += 3.0) {
    if (Math.hypot(x - cx, z - cz) < 2.9 || (Math.abs(x - D.cargo[0]) < 1.6 && Math.abs(z - D.cargo[1]) < 1.6)) continue;
    kitDown(K, x, z, RH); ENG.lights.push([x, Y6 + RH - 0.01, z, 0.5, 'T', 'd', [0.85, 0.92, 1.0]]); }
  RP.forEach((A, i) => { const Bq = RP[(i + 1) % RP.length], Ln = Math.hypot(Bq[0] - A[0], Bq[1] - A[1]), n2 = engIn2(RP, A, Bq); for (let s = 0.5; s < Ln; s += 1.0) { const t = s / Ln; ENG.coves.push([A[0] + (Bq[0] - A[0]) * t + n2[0] * 0.2, Y6 + RH - 0.22, A[1] + (Bq[1] - A[1]) * t + n2[1] * 0.2, 'T']); } });
  RP.forEach((A, i) => { const Bq = RP[(i + 1) % RP.length], Ln = Math.hypot(Bq[0] - A[0], Bq[1] - A[1]), n2 = engIn2(RP, A, Bq), m = mesh(BOX(0.03, 0.03, Ln - 0.3), TPM.iceDim, (A[0] + Bq[0]) / 2 + n2[0] * 0.12, RH - 0.25, (A[1] + Bq[1]) / 2 + n2[1] * 0.12, DG); m.rotation.y = Math.atan2(Bq[0] - A[0], Bq[1] - A[1]); });
  if (typeof crewPlace === 'function') crewPlace(K, [crewAt(it('tpcon')[0], 'ops', 0.45)], 'transporter crew', 41, '6-tport'); // the operator (crew.js)
  TPORT.objs = ENGROOT.children.concat(ENG.dg[6].children).filter((o) => !had.has(o) && o.visible && o !== TPORT.beam && o !== TPORT.cbeam && o !== TPORT.box); // (the beams and the container: tportFrame)
}

// ---------- the stations ----------
function tportStations() {
  const S = (id, title, role, panel, fk) => { STATIONS[id] = { title, role, panel }; FUNC[id] = fk || 'acc'; }, nice = (s) => s[0] + s.slice(1).toLowerCase(), tg = () => tportTarget();
  S('eng:tport', 'Transporter room', 'Deck 6', () => ({ read: [['Inside', 'Seven-pad transporter, cargo pad, pattern buffers'], ['Status', TPORT.go ? 'Energizing' : 'Standing by']], note: 'Where crew and cargo leave the ship and come back. Walk up to the door to go in.', acts: [] }));
  const cargoAct = () => ({ label: TPORT.cargo ? 'Send the container away' : 'Beam a container aboard', on: !!(TPORT.go && TPORT.go.kind === 'cargo'), disabled: !!TPORT.go, fn: () => tportEnergize('cargo') });
  S('tpcon', 'Transporter console', 'Transporter room', () => ({ read: [['Pads', TPORT.go && TPORT.go.kind === 'pads' ? 'Energizing' : 'Seven, all clear'], ['Target', tg().n + (tg().none ? '' : ', ' + tg().rng)], ['Advice', tg().note], ['Cargo pad', TPORT.cargo ? 'One container aboard' : 'Clear'], ['Buffers', 'Four racks, ' + (TPORT.checked ? 'checked this watch' : 'nominal')]],
    note: 'The operator locks on, holds the pattern in the buffer and sends it. Energize to cycle the pads (no one is standing on them), or beam a cargo container aboard or away on the starboard pad.',
    acts: [{ label: TPORT.go && TPORT.go.kind === 'pads' ? 'Energizing…' : 'Energize', on: !!(TPORT.go && TPORT.go.kind === 'pads'), disabled: !!TPORT.go, fn: () => tportEnergize('pads') }, cargoAct(),
      { label: 'Next target', disabled: !!TPORT.go || tportTargets().length < 2, fn: () => { TPORT.tgt = (TPORT.tgt + 1) % tportTargets().length; beep([700], 0.05, 0.03); renderPanel(); } }] }));
  S('tp:cargo', 'Cargo console', 'Transporter room', () => ({ read: [['Cargo pad', TPORT.cargo ? 'One container aboard' : 'Clear'], ['Mass on the pad', TPORT.cargo ? '412 kg' : 'None'], ['Next out', 'CG-518, mail for Halden Reach']], note: 'Cargo goes on its own pad with its own emitter, so the personnel pads stay free.', acts: [cargoAct()] }));
  S('tp:chief', 'Transporter chief’s desk', 'Transporter room', () => ({ read: [['Transports logged', String(TPORT.log.length)], ['Buffers', TPORT.diag != null ? 'Checking…' : TPORT.checked ? 'Checked this watch' : 'Due a check'], ['Emitter', '412 hours since alignment']], note: 'The chief owns the log, the schedule and the state of the buffers.',
    acts: [{ label: TPORT.diag != null ? 'Checking the racks…' : 'Run a buffer check', on: TPORT.diag != null, disabled: TPORT.diag != null || !!TPORT.go, fn: () => { TPORT.diag = elapsed; beep([520, 620, 740], 0.1, 0.03); renderPanel(); } }] }));
  S('tp:buffers', 'Pattern buffers', 'Transporter room · PB-1 to 4', () => ({ read: [['Racks', '4, 21 modules each'], ['Holding', TPORT.go ? 'A pattern' : 'Nothing'], ['Checked', TPORT.checked ? 'This watch' : 'Last watch']], note: 'A pattern is held here between leaving and arriving. The conduits overhead carry it to the emitter.', acts: [] }));
  S('tp:target', 'Target', 'Transporter room', () => { const s = sysCur(), t = tg(); return { read: [['Target', t.n], ['Range', t.rng], ['Advice', t.note]].concat(t.planet ? [['Air', s.atm], ['Life', s.life]] : []), note: 'What the pads are locked on. The operator changes it at the console.', acts: [] }; });
  S('tp:log', 'Transport log', 'Transporter room', () => ({ read: TPORT.log.slice(-4).map(([no, what, det]) => ['No. ' + no + ', ' + nice(what), nice(det)]), note: 'Every transport is numbered and logged, the test cycles too.', acts: [] }));
  S('tp:manifest', 'Cargo manifest', 'Transporter room', () => ({ read: TP_MAN.slice(0, 4).map(([id, what, to, st]) => [id + ', ' + nice(what), nice(to) + ': ' + nice(st)]), note: 'What has come aboard by the cargo pad and where it went. The spare field coil is the one on engineering’s test stand.', acts: [] }));
  S('tp:schedule', 'Transport schedule', 'Transporter room', () => ({ read: [['Next', 'Recover survey team 2 from the surface'], ['Then', 'Mail to Halden Reach'], ['Watch', nice(shipWatch().n)]], note: 'What the room is expected to do this watch. Nothing goes at warp.', acts: [] }));
  S('tp:arch', 'Arrival arch', 'Transporter room', () => ({ read: [['Checks', 'Whoever walks through'], ['State', 'Clear']], note: 'Every party that comes aboard walks out through it. It is quicker than it sounds.', acts: [] }));
  S('tp:lockers', 'Away-team lockers', 'Transporter room', () => ({ read: [['Kits', '4: two survey, two general'], ['State', 'Stowed and sealed']], note: 'Kit for a party going down: packs, instruments, cased gear in the bay below.', acts: [] }));
  S('tp:med', 'First response', 'Transporter room', () => ({ read: [['Kits', '8 behind the glass'], ['Litter', '1, folded']], note: 'People sometimes come back hurt. This is here so nobody has to run for it.', acts: [] }));
  S('tp:sled', 'Cargo sled', 'Transporter room', () => ({ read: [['Load', 'One case'], ['For', 'Lab 2']], note: 'Carries a container from the pad to wherever it is going.', acts: [] }));
  S('tp:bench', 'Alignment bench', 'Transporter room', () => ({ read: [['Phase', 'Aligned, seven of seven'], ['Scan lock', 'Holding']], note: 'Where the emitter’s seven lenses are kept in step.', acts: [] }));
}
// paint the displays while the ship loads, not when Deck 6 is first built
(window.requestIdleCallback || ((f) => setTimeout(f, 4000)))(() => { try { if (typeof sim !== 'undefined' && sim && typeof engPen === 'function') tportInit(); } catch (e) { console.warn('transporter displays', e); } });
