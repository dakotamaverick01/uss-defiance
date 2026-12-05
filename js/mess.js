// USS Santa Fe · mess.js
// Deck 4, the crew's deck. Its framework (corridors, sealed rooms, Lift 1's landing, collision, the readout, the light)
// is built from the plan by deckshell.js (stage B, Nov 29). The old mess hall and galley that stood here (Nov 28) were
// retired: the mess hall moves to the bow and their space is Transporter room 1 (sealed for now). What is still hand
// built here: the crew passage aft of Lift 1, the crew lounge (port) and the gym (starboard), laid out by shipCrewLayout.
// Files share one global scope and load in order (see index.html).
'use strict';

const DECK4 = group(0, deckY(4), 0, 0); DECK4.name = 'Deck 4';
const D4 = { root: DECK4, segs: [], obs: [], rooms: [], labels: [], door: null, lights: [], coves: [], faces: [], built: false };
const D4H = STD.room.h;
const MM = {
  steel: new THREE.MeshStandardMaterial({ color: 0xb9bdc1, roughness: 0.3, metalness: 0.9, envMapIntensity: 1.0 }),
  steelDk: new THREE.MeshStandardMaterial({ color: 0x55595e, roughness: 0.4, metalness: 0.75, envMapIntensity: 0.7 }),
  stone: new THREE.MeshStandardMaterial({ color: 0x2b2826, roughness: 0.22, metalness: 0.1, envMapIntensity: 0.9 }),
  top: new THREE.MeshStandardMaterial({ color: 0xe8e2d8, roughness: 0.35, metalness: 0.02, envMapIntensity: 0.5 }), // round tables' pale tops
  shellA: new THREE.MeshStandardMaterial({ color: 0x8a3b1c, roughness: 0.45, metalness: 0.02, envMapIntensity: 0.4 }), // chairs: burnt orange
  shellB: new THREE.MeshStandardMaterial({ color: 0x1f4248, roughness: 0.45, metalness: 0.02, envMapIntensity: 0.4 }), // and deep teal
  seat: new THREE.MeshStandardMaterial({ color: 0x4a2018, roughness: 0.85, envMapIntensity: 0.2 }), // booth upholstery
  ceil: new THREE.MeshStandardMaterial({ color: 0x8f877c, roughness: 0.85, metalness: 0.02, envMapIntensity: 0.2 }),
  warm: new THREE.MeshBasicMaterial({ color: 0xffd9a8, toneMapped: false }), // pendant and cove glow
  amber: new THREE.MeshBasicMaterial({ color: 0xff9a3c, toneMapped: false }),
  oven: new THREE.MeshBasicMaterial({ color: 0x7a3a12, toneMapped: false }),
  burner: new THREE.MeshBasicMaterial({ color: 0x9a3010, toneMapped: false }),
  cool: new THREE.MeshBasicMaterial({ color: 0xcfe6ff, toneMapped: false }),
  alcove: new THREE.MeshBasicMaterial({ color: 0x4f6f88, toneMapped: false }), // the replicators' lit backs
  blue: new THREE.MeshBasicMaterial({ color: 0x6fc4ff, toneMapped: false }),
  black: new THREE.MeshStandardMaterial({ color: 0x0d0d0e, roughness: 0.3, metalness: 0.4 }),
  glass: new THREE.MeshStandardMaterial({ color: 0xc8dce6, transparent: true, opacity: 0.18, roughness: 0.05, metalness: 0.6, envMapIntensity: 1.2, depthWrite: false }),
  food: [0xc0662a, 0x7d9a3a, 0x8a5a32, 0xe0c890, 0xb83a2a, 0xd8a838].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, envMapIntensity: 0.2 })),
  box: [0x5f7f8f, 0xa86a3a, 0x7a8a5a, 0xc8c0b0].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.7, envMapIntensity: 0.2 })),
};
// the screens: the star windows (one wide starfield with a planet's edge and a faint nebula; each window shows its
// own part of it, and it drifts slowly), the menu board, the notice board over the tray return, the replicators' panels
function messCanvas(kind) {
  if (kind === 'stars') {
    const W = 2048, H = 512, c = cnv(W, H), g = c.getContext('2d'), r = mulberry(909);
    const bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#010207'); bg.addColorStop(0.55, '#030612'); bg.addColorStop(1, '#02040c');
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    // sweeping galactic dust lane & multi-hued nebulae across the full panorama
    for (let i = 0; i < 28; i++) {
      const fx = (i / 28) * W + (r() - 0.5) * 90;
      const fy = H * (0.34 + 0.26 * Math.sin(i * 0.24)) + (r() - 0.5) * 70;
      const R = 130 + r() * 220;
      const cols = ['rgba(68,54,132,0.12)', 'rgba(34,84,142,0.11)', 'rgba(130,68,94,0.09)', 'rgba(36,102,126,0.08)'];
      const gr = g.createRadialGradient(fx, fy, 0, fx, fy, R);
      gr.addColorStop(0, cols[i % cols.length]); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(fx - R, fy - R, R * 2, R * 2);
    }
    // distant tilted spiral galaxy in the port panorama
    { g.save(); g.translate(450, 148); g.rotate(-0.38); g.scale(1, 0.38);
      const gc = g.createRadialGradient(0, 0, 0, 0, 0, 96);
      gc.addColorStop(0, 'rgba(255,244,220,0.65)'); gc.addColorStop(0.28, 'rgba(176,196,240,0.28)'); gc.addColorStop(0.7, 'rgba(92,116,184,0.09)'); gc.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gc; g.fillRect(-100, -100, 200, 200);
      g.strokeStyle = 'rgba(190,210,250,0.18)'; g.lineWidth = 4;
      for (let arm = 0; arm < 2; arm++) { g.beginPath(); for (let t = 0.2; t < 4.2; t += 0.15) { const a = t + arm * Math.PI, rr = t * 20; if (t < 0.3) g.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); else g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } g.stroke(); }
      g.restore(); }
    // 4,200 spectral stars with denser galactic band clustering + bright diffraction-cross hero stars
    const spec = [[185, 218, 255], [244, 248, 255], [255, 242, 210], [255, 204, 152], [255, 168, 138]];
    for (let i = 0; i < 4200; i++) {
      const band = i < 1600;
      const sx = r() * W;
      const sy = band ? (H * (0.34 + 0.26 * Math.sin((sx / W) * 6.7)) + ((r() + r() + r()) / 3 - 0.5) * 210 + H) % H : r() * H;
      const b = r(), sz = b > 0.99 ? 2.3 : b > 0.92 ? 1.45 : 0.78, a = 0.3 + 0.7 * r();
      const sp = spec[b < 0.22 ? 0 : b < 0.62 ? 1 : b < 0.82 ? 2 : b < 0.94 ? 3 : 4];
      g.fillStyle = `rgba(${sp[0]},${sp[1]},${sp[2]},${a.toFixed(2)})`;
      g.beginPath(); g.arc(sx, sy, sz, 0, Math.PI * 2); g.fill();
      if (b > 0.991) {
        const hg = g.createRadialGradient(sx, sy, 0, sx, sy, 10);
        hg.addColorStop(0, `rgba(${sp[0]},${sp[1]},${sp[2]},0.65)`); hg.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = hg; g.fillRect(sx - 10, sy - 10, 20, 20);
        g.strokeStyle = `rgba(${sp[0]},${sp[1]},${sp[2]},0.45)`; g.lineWidth = 1;
        g.beginPath(); g.moveTo(sx - 9, sy); g.lineTo(sx + 9, sy); g.moveTo(sx, sy - 9); g.lineTo(sx, sy + 9); g.stroke();
      }
    }
    // vivid exoplanet limb with oceanic/continental shading, swirling cloud bands, terminator shadow, and Fresnel atmospheric rim
    const px = 1180, py = 900, PR = 640;
    const pg = g.createRadialGradient(px - 170, py - 290, 50, px, py, PR);
    pg.addColorStop(0, '#72a2c8'); pg.addColorStop(0.35, '#3b6a94'); pg.addColorStop(0.7, '#1b3556'); pg.addColorStop(1, '#060c18');
    g.save(); g.beginPath(); g.arc(px, py, PR, 0, Math.PI * 2); g.clip();
    g.fillStyle = pg; g.fillRect(0, 0, W, H);
    // subtle landmass patches
    for (let i = 0; i < 14; i++) {
      const lx = px - 380 + r() * 680, ly = py - PR + 40 + r() * 240, lr = 40 + r() * 90;
      const lg = g.createRadialGradient(lx, ly, 0, lx, ly, lr);
      lg.addColorStop(0, i % 2 ? 'rgba(92,138,112,0.22)' : 'rgba(148,128,96,0.18)'); lg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = lg; g.fillRect(lx - lr, ly - lr, lr * 2, lr * 2);
    }
    // layered cloud bands and gentle swirls
    for (let i = 0; i < 56; i++) {
      g.strokeStyle = `rgba(232,242,252,${(0.05 + 0.08 * r()).toFixed(3)})`;
      g.lineWidth = 3 + r() * 14; g.beginPath();
      const yy = py - PR + r() * 310;
      g.moveTo(px - PR, yy);
      g.bezierCurveTo(px - 220, yy - 45 + r() * 90, px + 200, yy - 45 + r() * 90, px + PR, yy - 20 + r() * 60);
      g.stroke();
    }
    // night-side shadow terminator on the trailing limb
    const tm = g.createLinearGradient(px - 120, py - PR, px + 360, py - 240);
    tm.addColorStop(0, 'rgba(0,0,0,0)'); tm.addColorStop(0.55, 'rgba(4,8,20,0.45)'); tm.addColorStop(1, 'rgba(2,4,10,0.88)');
    g.fillStyle = tm; g.fillRect(0, 0, W, H);
    g.restore();
    // multi-layer blue-cyan atmospheric rim glow
    [[14, 'rgba(96,178,255,0.22)'], [6, 'rgba(148,214,255,0.52)'], [2.5, 'rgba(218,244,255,0.82)']].forEach(([lw, col]) => {
      g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); g.arc(px, py, PR + 1, Math.PI * 1.08, Math.PI * 1.92); g.stroke();
    });
    return c;
  }
  const W = kind === 'rep' ? 256 : 1024, H = kind === 'rep' ? 384 : 400, c = cnv(W, H), g = c.getContext('2d');
  g.fillStyle = '#05060a'; g.fillRect(0, 0, W, H); g.textBaseline = 'middle';
  const tab = (x, y, w, h, col) => { g.fillStyle = col; g.beginPath(); g.roundRect(x, y, w, h, h / 2); g.fill(); };
  if (kind === 'menu') {
    elbow(g, 14, 14, 58, 18, W - 28, 48, true, '#E8A06A');
    g.fillStyle = '#B693C4'; g.fillRect(14, 150, 58, 120); g.fillStyle = '#D9B07E'; g.fillRect(14, 278, 58, H - 292);
    g.fillStyle = '#05060a'; g.font = `700 32px ${DISP}`; g.fillText('GALLEY MENU · DECK 4 · STARDATE 52147', 88, 39);
    [['Braised root stew, black bread', 'MAIN'], ['Grilled fish with lemon rice', 'MAIN'], ['Three-bean chili', 'MAIN'], ['Greens, roasted squash, seeds', 'SIDE'], ['Spiced apple cake', 'SWEET'], ['Raktajino · tea · juice', 'DRINKS']].forEach(([t, k], i) => {
      const y = 96 + i * 48; tab(88, y - 16, 110, 32, i < 3 ? '#E8A06A' : i === 5 ? '#7FD0FF' : '#B693C4');
      g.fillStyle = '#05060a'; g.font = `700 21px ${DISP}`; g.textAlign = 'center'; g.fillText(k, 143, y + 1); g.textAlign = 'left';
      g.fillStyle = '#F2E6D2'; g.font = `500 30px ${DISP}`; g.fillText(t, 214, y + 1);
      g.fillStyle = 'rgba(232,160,106,0.14)'; g.fillRect(88, y + 23, W - 104, 1); });
  } else if (kind === 'board') {
    elbow(g, 14, 14, 58, 18, W - 28, 48, true, '#D9B07E');
    g.fillStyle = '#B693C4'; g.fillRect(14, 160, 58, H - 174);
    g.fillStyle = '#05060a'; g.font = `700 32px ${DISP}`; g.fillText('TRAYS AND DISHES HERE · THANK YOU', 88, 39);
    [['0700', 'Morning watch breakfast to 0830'], ['1200', 'Midday meal, both watches'], ['1830', 'Evening meal · senior staff table aft'], ['2200', 'Night watch: replicators only']].forEach(([a, b], i) => {
      const y = 114 + i * 68; tab(88, y - 22, 120, 44, i === 1 ? '#E8A06A' : '#B693C4'); g.fillStyle = '#05060a'; g.font = `700 30px ${DISP}`; g.textAlign = 'center'; g.fillText(a, 148, y + 1); g.textAlign = 'left'; g.fillStyle = '#F2E6D2'; g.font = `500 31px ${DISP}`; g.fillText(b, 226, y + 1); });
  } else if (kind === 'rep') {
    elbow(g, 10, 10, 34, 12, W - 20, 38, true, '#B693C4');
    g.fillStyle = '#05060a'; g.font = `700 24px ${DISP}`; g.fillText('REPLICATOR', 54, 30);
    ['HOT MEAL', 'COLD MEAL', 'DRINK', 'DESSERT', 'UTENSILS'].forEach((t, i) => { tab(52, 66 + i * 60, W - 64, 44, i === 2 ? '#E8A06A' : '#1b1e2a'); g.fillStyle = i === 2 ? '#05060a' : '#D9B07E'; g.font = `600 24px ${DISP}`; g.fillText(t, 68, 89 + i * 60); });
  }
  return c;
}
const MS = {};
{ const t = tex(messCanvas('stars')); t.wrapS = THREE.RepeatWrapping; MS.stars = new THREE.MeshBasicMaterial({ map: t, toneMapped: false }); }

// each frame on Deck 4 (render.js): the stars drift past the lounge's and the gym's windows
function messFrame(t) { if (D4.built) { MS.stars.map.offset.x = ((reduceMotion ? 0 : t) * 0.0016) % 1; if (typeof loungeFrame === 'function') loungeFrame(t); if (typeof bowMessFrame === 'function') bowMessFrame(t); } }

// ---------- the build: the framework from the plan, then the hand-built rooms ----------
function buildDeck4() {
  if (D4.built) return; D4.built = true;
  deckShellBuild(4, D4, { hand: [[70.25, 86, -9, 9]], lifts: [1, 2, 3, 4], kit: 'crew', keep: [[-4.0, 69.4 - 64, 0.7], [-2.8, 126.75 - 64, 0.7]] }); // keep: the deck signs by Lifts 1 and 2 // the crew passage, lounge and gym are built below
  buildCrew4(D4);
  // the deck sign on the landing's port end wall, beside Lift 1
  { const c = cnv(560, 256), x = c.getContext('2d'); x.fillStyle = '#04060a'; x.fillRect(0, 0, 560, 256);
    elbow(x, 14, 14, 72, 20, 316, 32, true, '#E8A06A'); elbow(x, 14, 242, 72, 16, 220, 26, false, '#D9B07E');
    x.fillStyle = '#B693C4'; x.beginPath(); x.roundRect(338, 14, 208, 32, 16); x.fill();
    x.fillStyle = '#04060a'; x.font = `700 18px ${DISP}`; x.textBaseline = 'middle'; x.fillText('RECREATION · QUARTERS', 352, 31);
    x.fillStyle = '#F2E6D2'; x.font = `700 148px ${DISP}`; x.fillText('4', 110, 134);
    x.fillStyle = '#E8A06A'; x.font = `700 44px ${DISP}`; x.fillText('DECK 4', 220, 92); x.fillStyle = '#7FD0FF'; x.font = `600 28px ${DISP}`; x.fillText('CREW DECK', 222, 140);
    x.fillStyle = '#D9B07E'; x.font = `500 21px ${MONO}`; x.fillText('LOUNGE · GYM · RINGS AFT', 222, 186);
    const sm = new THREE.MeshBasicMaterial({ map: tex(c), toneMapped: false }); if (typeof patchMat === 'function' && typeof SCREEN_PATCH !== 'undefined') patchMat(sm, 'screen', SCREEN_PATCH);
    const z = 69.4 - 64, m = mesh(new THREE.PlaneGeometry(1.1, 0.5), sm, -4.0 + 0.026, 1.6, z, DECK4); m.rotation.y = Math.PI / 2; // (4 mm proud of its backing plate's face, so they don't flicker)
    mesh(RBOX(0.02, 0.62, 1.22, 0.008), MAT.gunDark, -4.0 + 0.012, 1.6, z, DECK4); }
  shellLandingSign({ G: DECK4 }, '4', 'CREW DECK', 'SPINE FORWARD · LIFT 1', -2.8, 126.75); // the deck sign facing Lift 2's doors (eng.js)
  DECK4.traverse((o) => { if (o.isMesh) o.userData.probeLit = true; }); // one even light for the whole deck (deckShellLight), no light map
}
// Lift 1 to the inner ring (the corridor aft of it is deckshell.js's). The lounge opens onto it through a glass
// wall with a wide doorway: a bar along the outer wall, sofa groups with floor lamps, a game table with a lit board,
// bookcases, planters, big star windows. The gym has its own door: treadmills and bikes facing a screen, rowers, a weight
// rack and bench, dumbbells under a mirror wall, a padded sparring mat, heavy bags, lockers, a fountain.
const D4MAT = { x0: 2.9, x1: 7.5, z0: 15.2, z1: 19.8, h: 0.05 }; // the sparring mat (world), a step up underfoot
function messFloor(x, z) { const M = D4MAT; return x > M.x0 && x < M.x1 && z > M.z0 && z < M.z1 ? M.h : typeof bmFloor === 'function' ? bmFloor(x, z) : 0; } // (bmFloor: the bow mess's window lounge, bowmess.js)
function crewCanvas(kind) {
  if (kind === 'rubber') { const S = 512, c = cnv(S, S), g = c.getContext('2d'), r = mulberry(61); g.fillStyle = '#26282a'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 16000; i++) { const v = r(); g.fillStyle = v < 0.04 ? '#4b6a78' : v < 0.08 ? '#6b6e70' : v < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.12)'; g.fillRect(r() * S, r() * S, 1.6, 1.6); }
    g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth = 3; g.strokeRect(0, 0, S, S); return c; }
  if (kind === 'game') { const S = 512, c = cnv(S, S), g = c.getContext('2d'); g.fillStyle = '#05070c'; g.fillRect(0, 0, S, S); const h = S / 2;
    for (let ring = 0; ring < 4; ring++) for (let i = 0; i < 12; i++) { const a0 = i * Math.PI / 6, a1 = a0 + Math.PI / 6, r0 = 40 + ring * 52, r1 = r0 + 50;
      g.beginPath(); g.arc(h, h, r1, a0, a1); g.arc(h, h, r0, a1, a0, true); g.closePath(); g.fillStyle = (i + ring) % 2 ? 'rgba(111,196,255,0.22)' : 'rgba(232,160,106,0.18)'; g.fill(); g.strokeStyle = 'rgba(160,220,255,0.6)'; g.lineWidth = 1.5; g.stroke(); }
    const r = mulberry(8); for (let i = 0; i < 10; i++) { const a = r() * Math.PI * 2, rr = 60 + r() * 170; g.fillStyle = i % 2 ? '#E8A06A' : '#7FD0FF'; g.beginPath(); g.arc(h + Math.cos(a) * rr, h + Math.sin(a) * rr, 9, 0, Math.PI * 2); g.fill(); }
    return c; }
  if (kind === 'gym') { const W = 1024, H = 300, c = cnv(W, H), g = c.getContext('2d'); g.fillStyle = '#04060a'; g.fillRect(0, 0, W, H); g.textBaseline = 'middle';
    elbow(g, 12, 12, 54, 16, 440, 42, true, '#E8A06A');
    g.fillStyle = '#B693C4'; g.fillRect(12, 128, 54, 72); g.fillStyle = '#D9B07E'; g.fillRect(12, 208, 54, 80);
    g.fillStyle = '#04060a'; g.font = `700 28px ${DISP}`; g.fillText('CONDITIONING · DECK 4', 80, 34);
    g.fillStyle = '#B693C4'; g.beginPath(); g.roundRect(462, 12, W - 474, 42, 21); g.fill();
    g.fillStyle = '#04060a'; g.font = `600 22px ${DISP}`; g.fillText('FITNESS STANDARD CHECK DUE · ALL HANDS BY STARDATE 52160', 484, 34);
    // ECG telemetry graph frame with fine grid
    g.fillStyle = '#090e17'; g.beginPath(); g.roundRect(80, 68, 540, 174, 10); g.fill();
    g.strokeStyle = 'rgba(127,208,255,0.14)'; g.lineWidth = 1;
    for (let gx = 100; gx < 610; gx += 30) { g.beginPath(); g.moveTo(gx, 72); g.lineTo(gx, 238); g.stroke(); }
    for (let gy = 92; gy < 238; gy += 28) { g.beginPath(); g.moveTo(84, gy); g.lineTo(616, gy); g.stroke(); }
    g.strokeStyle = '#7FD0FF'; g.lineWidth = 3; g.beginPath();
    for (let x = 0; x < 516; x += 3) { const ph = x % 108, spike = ph > 36 && ph < 42 ? -54 : ph >= 42 && ph < 47 ? 20 : 0; const y = 172 + Math.sin(x * 0.08) * 10 + spike; if (x) g.lineTo(92 + x, y); else g.moveTo(92, y); }
    g.stroke();
    // segmented cardio intensity bar beneath graph
    g.fillStyle = '#D9B07E'; g.font = `600 17px ${MONO}`; g.fillText('AEROBIC ZONE 3', 82, 266);
    for (let k = 0; k < 18; k++) { g.fillStyle = k < 13 ? (k > 9 ? '#E8A06A' : '#7FD0FF') : '#1a2230'; g.fillRect(262 + k * 20, 256, 15, 20); }
    // right-side telemetry readout cards
    [['PACE', '5:42', '#E8A06A'], ['DIST', '3.1 KM', '#7FD0FF'], ['HEART', '142 BPM', '#B693C4']].forEach(([a, b, col], i) => {
      const y = 68 + i * 74; g.fillStyle = '#0a0f18'; g.beginPath(); g.roundRect(638, y, 372, 62, 10); g.fill();
      g.fillStyle = col; g.beginPath(); g.roundRect(638, y, 16, 62, 8); g.fill();
      g.fillStyle = col; g.font = `600 22px ${DISP}`; g.fillText(a, 668, y + 32);
      g.fillStyle = '#F2E6D2'; g.font = `700 38px ${DISP}`; g.textAlign = 'right'; g.fillText(b, 992, y + 32); g.textAlign = 'left';
    });
    return c; }
  if (kind === 'books') { const W = 512, H = 128, c = cnv(W, H), g = c.getContext('2d'), r = mulberry(33); g.fillStyle = '#1a1512'; g.fillRect(0, 0, W, H); let x = 0;
    while (x < W) { const w = 8 + r() * 14, h = 70 + r() * 50, col = ['#6b2a22', '#2c4a5a', '#7a6a3a', '#3a5a3a', '#5a3a5e', '#8a7a68', '#2a2a2e'][Math.floor(r() * 7)]; g.fillStyle = col; g.fillRect(x, H - h, w - 1, h); g.fillStyle = 'rgba(255,230,180,0.25)'; g.fillRect(x + 2, H - h + 10, w - 5, 3); x += w; }
    return c; }
}
function buildCrew4(K, x0, x1) {
  const L = shipCrewLayout(4), R = DECK4, Yd = deckY(4), H = D4H, HC = STD.corridor.h, I = STD.inset, B = BOX, part = engPart, Cy = (a, b, h, s) => new THREE.CylinderGeometry(a, b, h, s || 16);
  const W = (m, x) => [x, m - 64], P = (it) => { const [x, z] = W(...it.c); return { x, z, y: 0, ry: Math.atan2(it.f[1], it.f[0]) }; };
  const at = (p, a, b, dry) => ({ x: p.x + Math.cos(p.ry) * a + Math.sin(p.ry) * b, z: p.z - Math.sin(p.ry) * a + Math.cos(p.ry) * b, y: 0, ry: p.ry + (dry || 0) });
  const its = (k) => L.items.filter((i) => i.k === k), places = (k) => its(k).map(P);
  const pz0 = 70.2 - 64, pz1 = 86 - 64, lz0 = 72.6 - 64, px0 = -1.2, px1 = 1.4, lx1 = -1.3, gx0 = 1.5, dz = (L.lounge.door[0]) - 64, gz = L.gym.door[0] - 64;
  const flat = (x0_, x1_, z0_, z1_, y, mat, down) => engFlat(R, [[x0_, z0_], [x1_, z0_], [x1_, z1_], [x0_, z1_]], null, y, mat, down);
  const gymFloor = (() => { const t = tex(crewCanvas('rubber')); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / 1.0, 1 / 1.0); return new THREE.MeshStandardMaterial({ map: t, roughness: 0.85, metalness: 0, envMapIntensity: 0.2 }); })();
  // ---- the passage: carpet, its own lower ceiling, walls (the lift shaft's side, the lounge's glass, the gym's wall), coves ----
  flat(px0, px1, pz0, pz1, 0.002, SHELL_FLOOR); flat(px0, px1, pz0, pz1, HC, SHELL_CEIL, true);
  { const s = mesh(B(px1 - px0, H - HC, 0.1), MM.ceil, (px0 + px1) / 2, (H + HC) / 2, pz0 + 0.05, R); } // the arch's head over the passage
  const wP = roomWallMat(HC, 'shell'); wP.color.multiplyScalar(0.6); // (light pass part 1: the passage's and the gym's pale walls and ceiling down out of the clipped white)
  kitWall(K, wP, [px0 + I, pz0], [px0 + I, lz0], [1, 0], HC); // the lift shaft's side
  kitWall(K, wP, [px1 - I, pz0], [px1 - I, pz1 - I], [-1, 0], HC, [{ a: gz - 0.6 - pz0, b: gz + 0.6 - pz0, y0: 0, y1: 2.3 }]);
  [[px0 + 0.1, (pz0 + pz1) / 2, pz1 - pz0 - 0.4, Math.PI / 2], [px1 - 0.1, (pz0 + pz1) / 2, pz1 - pz0 - 0.4, Math.PI / 2]].forEach(([x, z, Ln, ry]) => {
    mesh(B(Ln, 0.03, 0.03), SLOT, x, HC - 0.2, z, R).rotation.y = ry; mesh(B(Ln - 0.2, 0.02, 0.02), STRIP, x, 0.06, z, R).rotation.y = ry;
    for (let s = -Ln / 2 + 0.5; s < Ln / 2; s += 1.0) D4.coves.push([x, Yd + HC - 0.2, z + s, 'P']); });
  for (let z = pz0 + 1.6; z < pz1 - 0.5; z += 3.0) { kitDown(K, 0.1, z, HC); D4.lights.push([0.1, Yd + HC - 0.01, z, 0.5, 'P', 'd', [1.0, 0.94, 0.86]]); }
  doorAt(px1 + 0.05, gz, -Math.PI / 2, 'GYM', 'mess:gymdoor', true, true, R, 4);
  STATIONS['mess:gymdoor'] = { title: 'Gym', role: 'Deck 4', panel: () => ({ read: [['Inside', 'Treadmills, bikes, rowers, weights, a sparring mat']], note: 'Walk up to the door to go in.', acts: [] }) };
  { const c = cnv(512, 96), g = c.getContext('2d'); g.fillStyle = '#04060a'; g.fillRect(0, 0, 512, 96);
    g.fillStyle = '#E8A06A'; g.beginPath(); g.roundRect(10, 14, 72, 68, 34); g.fill();
    g.fillStyle = '#B693C4'; g.beginPath(); g.roundRect(466, 14, 36, 68, 18); g.fill();
    g.fillStyle = '#04060a'; g.font = `700 26px ${DISP}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('04', 46, 49); g.textAlign = 'left';
    g.fillStyle = '#F2E6D2'; g.font = `700 50px ${DISP}`; g.fillText('CREW LOUNGE', 102, 50);
    const lm = new THREE.MeshBasicMaterial({ map: tex(c), toneMapped: false }); if (typeof patchMat === 'function' && typeof SCREEN_PATCH !== 'undefined') patchMat(lm, 'screen', SCREEN_PATCH);
    const m = mesh(new THREE.PlaneGeometry(1.4, 0.26), lm, px0 + I + 0.012, 2.45, dz, R); m.rotation.y = Math.PI / 2; }
  K.rooms.push({ label: 'Crew passage', x0: px0, x1: px1, z0: pz0, z1: pz1 }, { label: 'Crew lounge', x0: -9, x1: lx1, z0: lz0, z1: pz1 }, { label: 'Gym', x0: gx0, x1: 9, z0: pz0, z1: pz1 });
  // ---- the lounge: carpet, ceiling, warm walls, the glass wall onto the passage (a wide doorway at its middle) ----
  // (the lounge's floor, ceiling and everything in it: lounge.js, the visual pass's showpiece; this file keeps its walls,
  // its glass wall and its collision)
  const wL = roomWallMat(H, 'mess');
  kitWall(K, wL, [-9 + I, lz0 + I], [lx1, lz0 + I], [0, 1], H); kitWall(K, wL, [-9 + I, lz0 + I], [-9 + I, pz1 - I], [1, 0], H); kitWall(K, wL, [-9 + I, pz1 - I], [lx1, pz1 - I], [0, -1], H);
  { const gx = lx1 + 0.03, d0 = dz - 1.2, d1 = dz + 1.2; // the glass wall: a low walnut sill, glass to a head rail, mullions every 1.4 m; the doorway open
    [[lz0, d0], [d1, pz1]].forEach(([za, zb]) => { const Ln = zb - za, zc = (za + zb) / 2;
      mesh(B(0.12, 0.35, Ln), WOOD, gx, 0.175, zc, R); mesh(B(0.14, 0.03, Ln), MM.stone, gx, 0.36, zc, R); mesh(B(0.02, 1.95, Ln), MM.glass, gx, 1.35, zc, R);
      for (let z = za; z <= zb + 0.01; z += Ln / Math.max(1, Math.round(Ln / 1.4))) mesh(B(0.06, 2.0, 0.06), MM.steelDk, gx, 1.33, z, R);
      kitSeg(K, gx, za, gx, zb, 0.2); });
    mesh(B(0.14, HC - 2.32, pz1 - lz0), MM.steelDk, gx, (HC + 2.32) / 2, (lz0 + pz1) / 2, R); mesh(B(0.12, H - HC, pz1 - lz0), MM.ceil, gx, (H + HC) / 2, (lz0 + pz1) / 2, R);
    mesh(B(0.16, 0.06, 2.4), MM.steelDk, gx, 2.32, dz, R); }
  if (typeof loungeBuild === 'function') loungeBuild(K, { R, L, wall: wL });
  // ---- the gym: rubber floor, panel lights, grey bulkhead walls, a mirror wall ----
  const gymCeil = MAT.ceiling.clone(); gymCeil.userData = {}; gymCeil.color.multiplyScalar(0.55); // (userData cleared: a copy of a material the bake has patched would carry its notes as plain data)
  flat(gx0, 9, pz0, pz1, 0.002, gymFloor); flat(gx0, 9, pz0, pz1, H, gymCeil, true);
  const wG = roomWallMat(H, 'bulk'); wG.color.multiplyScalar(0.5);
  kitWall(K, wG, [gx0 + I, pz0 + I], [9 - I, pz0 + I], [0, 1], H); kitWall(K, wG, [9 - I, pz0 + I], [9 - I, pz1 - I], [-1, 0], H); kitWall(K, wG, [gx0 + I, pz1 - I], [9 - I, pz1 - I], [0, -1], H);
  kitWall(K, wG, [gx0 + I, pz0 + I], [gx0 + I, pz1 - I], [1, 0], H, [{ a: gz - 0.6 - pz0 - I, b: gz + 0.6 - pz0 - I, y0: 0, y1: 2.3 }]);
  for (let x = 3.2; x < 8.6; x += 2.6) for (let m = 72.2; m < 85.8; m += 3.0) { const z = m - 64; kitPanel(K, x, z, H, 1.2, 0.5); D4.lights.push([x, Yd + H - 0.05, z, 0.55, 'Y', 'd', [0.95, 0.98, 1.0]]); }
  // treadmills, bikes, rowers
  kitProps(K, [part(B(0.84, 0.18, 1.9), MM.steelDk, 0, 0.09, -0.05), part(B(0.62, 0.02, 1.6), MM.black, 0, 0.19, -0.1), ...[-0.4, 0.4].map((x) => part(B(0.05, 1.2, 0.08), MM.steelDk, x, 0.75, 0.82)),
    part(B(0.84, 0.32, 0.12), MM.steelDk, 0, 1.38, 0.86, -0.4), part(B(0.5, 0.22, 0.01), MM.blue, 0, 1.4, 0.8, -0.4), ...[-0.4, 0.4].map((x) => part(Cy(0.018, 0.018, 0.6).rotateX(Math.PI / 2), MM.steel, x, 1.05, 0.55))], places('treadmill'), 'gym treadmills');
  kitProps(K, [part(B(0.12, 0.06, 1.2), MM.steelDk, 0, 0.05, 0), part(B(0.06, 0.95, 0.06), MM.steelDk, 0, 0.5, -0.35, 0.25), part(RBOX(0.24, 0.06, 0.3, 0.02), MM.black, 0, 0.98, -0.42), part(B(0.06, 1.0, 0.06), MM.steelDk, 0, 0.6, 0.35, -0.2),
    part(Cy(0.012, 0.012, 0.5).rotateZ(Math.PI / 2), MM.steel, 0, 1.12, 0.45), part(Cy(0.24, 0.24, 0.08, 24).rotateZ(Math.PI / 2), MM.black, 0, 0.32, 0.3), part(B(0.22, 0.14, 0.02), MM.blue, 0, 1.15, 0.38, -0.5)], places('bike'), 'gym bikes');
  kitProps(K, [part(B(0.12, 0.08, 2.2), MM.steel, 0, 0.32, -0.05), part(B(0.08, 0.3, 0.08), MM.steelDk, 0, 0.15, -1.05), part(Cy(0.26, 0.26, 0.24, 24).rotateZ(Math.PI / 2), MM.black, 0, 0.42, 0.95), part(RBOX(0.34, 0.06, 0.34, 0.02), MM.black, 0, 0.4, -0.35),
    part(B(0.4, 0.04, 0.2), MM.steelDk, 0, 0.28, 0.55, 0.6), part(Cy(0.015, 0.015, 0.5).rotateZ(Math.PI / 2), MM.steel, 0, 0.55, 0.7), part(B(0.2, 0.12, 0.02), MM.blue, 0, 0.75, 1.0, -0.4)], places('rower'), 'gym rowers');
  // the weight rack (a loaded bar on hooks, plates on pegs), the bench, the dumbbells
  kitProps(K, [...[-1.0, 1.0].flatMap((x) => [part(B(0.08, 2.2, 0.08), MM.steelDk, x, 1.1, -0.3), part(B(0.08, 2.2, 0.08), MM.steelDk, x, 1.1, 0.3), part(B(0.08, 0.06, 0.7), MM.steelDk, x, 0.03, 0), part(B(0.12, 0.06, 0.12), MM.steel, x, 1.4, 0.32)]),
    part(B(2.08, 0.08, 0.08), MM.steelDk, 0, 2.16, -0.3), part(Cy(0.016, 0.016, 2.2).rotateZ(Math.PI / 2), MM.steel, 0, 1.46, 0.36), ...[-0.85, 0.85].flatMap((x) => [part(Cy(0.22, 0.22, 0.05, 24).rotateZ(Math.PI / 2), MM.black, x, 1.46, 0.36), part(Cy(0.18, 0.18, 0.04, 24).rotateZ(Math.PI / 2), MM.black, x * 1.07, 1.46, 0.36)]),
    ...[0.3, 0.55, 0.8].map((y, i) => part(Cy(0.17 - i * 0.03, 0.17 - i * 0.03, 0.1, 20).rotateZ(Math.PI / 2), MM.black, -1.16, y, 0))], places('rack'), 'gym rack');
  kitProps(K, [part(RBOX(0.3, 0.07, 1.1, 0.02), MM.seat, 0, 0.45, 0), part(B(0.06, 0.42, 0.06), MM.steelDk, 0, 0.21, -0.45), part(B(0.06, 0.42, 0.06), MM.steelDk, 0, 0.21, 0.45), part(B(0.5, 0.04, 0.06), MM.steelDk, 0, 0.02, -0.45), part(B(0.5, 0.04, 0.06), MM.steelDk, 0, 0.02, 0.45)], places('bench'), 'gym bench');
  { const pr = [part(B(2.0, 0.06, 0.55), MM.steelDk, 0, 0.45, -0.02), part(B(2.0, 0.06, 0.45), MM.steelDk, 0, 0.8, -0.1), ...[-0.95, 0.95].map((x) => part(B(0.05, 0.85, 0.5), MM.steelDk, x, 0.42, -0.05))];
    for (let i = 0; i < 8; i++) { const x = -0.82 + i * 0.235, y = i % 2 ? 0.86 : 0.51, z = i % 2 ? -0.1 : 0.05, r = 0.045 + i * 0.006; pr.push(part(Cy(r, r, 0.07, 6).rotateX(Math.PI / 2), MM.black, x - 0.08, y + r, z), part(Cy(r, r, 0.07, 6).rotateX(Math.PI / 2), MM.black, x + 0.08, y + r, z), part(Cy(0.014, 0.014, 0.12).rotateZ(Math.PI / 2), MM.steel, x, y + r, z)); }
    kitProps(K, pr, places('dumbbells'), 'gym dumbbells'); }
  // the mat (a step up, collision free: you walk onto it), the heavy bags, the lockers and bench, the fountain
  { const M = D4MAT, mx = (M.x0 + M.x1) / 2, mz = (M.z0 + M.z1) / 2, mt = new THREE.MeshStandardMaterial({ color: 0x2d4f7a, roughness: 0.7, envMapIntensity: 0.3 });
    mesh(B(M.x1 - M.x0, M.h, M.z1 - M.z0), mt, mx, M.h / 2, mz, R); mesh(B(M.x1 - M.x0 - 0.5, 0.004, M.z1 - M.z0 - 0.5), new THREE.MeshStandardMaterial({ color: 0x8a3b1c, roughness: 0.7 }), mx, M.h + 0.002, mz, R);
    mesh(new THREE.RingGeometry(0.85, 0.92, 40).rotateX(-Math.PI / 2), MM.top, mx, M.h + 0.004, mz, R); }
  kitProps(K, [part(Cy(0.008, 0.008, H - 1.95, 6), MM.steel, 0, (H + 1.95) / 2, 0), part(Cy(0.18, 0.18, 1.0, 18), MM.seat, 0, 1.45, 0), part(Cy(0.19, 0.19, 0.06, 18), MM.black, 0, 1.97, 0), part(Cy(0.19, 0.19, 0.04, 18), MM.black, 0, 0.94, 0)], places('bag'), 'gym bags');
  { const pr = [part(B(3.0, 0.1, 0.5), MM.black, 0, 0.05, 0), part(B(3.0, 0.08, 0.52), MM.steelDk, 0, 2.0, 0)];
    for (let i = 0; i < 6; i++) { const x = -1.25 + i * 0.5; pr.push(part(B(0.48, 1.86, 0.48), i % 2 ? MM.box[0] : MM.steelDk, x, 1.03, -0.01), part(B(0.3, 0.02, 0.01), MM.black, x, 1.75, 0.235), part(B(0.3, 0.02, 0.01), MM.black, x, 1.7, 0.235), part(B(0.02, 0.18, 0.03), MM.steel, x + 0.17, 1.1, 0.245), part(B(0.12, 0.06, 0.01), MM.top, x, 1.88, 0.236)); }
    kitProps(K, pr, places('lockers'), 'gym lockers'); }
  kitProps(K, [part(B(1.8, 0.05, 0.4), WOOD, 0, 0.45, 0), part(B(0.06, 0.43, 0.32), MM.steelDk, -0.8, 0.215, 0), part(B(0.06, 0.43, 0.32), MM.steelDk, 0.8, 0.215, 0)], places('lockerbench'), 'gym locker bench');
  kitProps(K, [part(B(0.5, 0.5, 0.3), MM.steel, 0, 0.85, -0.05), part(B(0.4, 0.04, 0.3), MM.steelDk, 0, 0.62, 0), part(B(0.3, 0.05, 0.02), MM.blue, 0, 1.0, 0.105), part(Cy(0.012, 0.012, 0.06), MM.steel, 0, 1.12, 0.05)], places('fountain'), 'gym fountain');
  // displays: the lounge's star windows (bezels and sills), the gym's screen, the mirror wall
  { const sc = new THREE.MeshBasicMaterial({ map: tex(crewCanvas('gym')), toneMapped: false }), mir = new THREE.MeshStandardMaterial({ color: 0xbfc5c8, roughness: 0.04, metalness: 1.0, envMapIntensity: 1.3 });
    if (typeof patchMat === 'function' && typeof SCREEN_PATCH !== 'undefined') patchMat(sc, 'screen', SCREEN_PATCH);
    let wi = 3; L.displays.filter((d) => d.k !== 'window' || typeof loungeBuild !== 'function').forEach((d) => { const A = W(...d.a), Bp = W(...d.b), w = Math.hypot(Bp[0] - A[0], Bp[1] - A[1]), h = d.y1 - d.y0, mx = (A[0] + Bp[0]) / 2, mz = (A[1] + Bp[1]) / 2;
      const n = Math.abs(mx) > 8.9 ? [-Math.sign(mx), 0] : [0, 1], ry = Math.atan2(n[0], n[1]), off = I + 0.03, y = (d.y0 + d.y1) / 2, g = new THREE.PlaneGeometry(w, h);
      if (d.k === 'window') { const u0 = (wi++ * 0.17) % 1, uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + uv.getX(i) * 0.22 * w / 1.7, 0.04 + uv.getY(i) * 0.92); }
      const p = mesh(g, d.k === 'window' ? MS.stars : d.k === 'mirror' ? mir : sc, mx + n[0] * off, y, mz + n[1] * off, R); p.rotation.y = ry;
      if (d.k !== 'mirror') { [[0, h / 2 + 0.06, w + 0.24, 0.12], [0, -h / 2 - 0.06, w + 0.24, 0.12], [-w / 2 - 0.06, 0, 0.12, h], [w / 2 + 0.06, 0, 0.12, h]].forEach(([a, b, ww, hh]) => {
        const f = mesh(B(ww, hh, d.k === 'window' ? 0.16 : 0.06), MAT.gunDark, mx + n[0] * (off + 0.02) + Math.cos(ry) * a, y + b, mz + n[1] * (off + 0.02) - Math.sin(ry) * a, R); f.rotation.y = ry; }); }
      else { const f = mesh(B(w + 0.08, h + 0.08, 0.02), MM.steelDk, mx + n[0] * (off - 0.015), y, mz + n[1] * (off - 0.015), R); f.rotation.y = ry; }
      if (d.k === 'window') { const s = mesh(B(w + 0.3, 0.04, 0.2), MM.stone, mx + n[0] * (off + 0.08), d.y0 - 0.14, mz + n[1] * (off + 0.08), R); s.rotation.y = ry; D4.lights.push([mx + n[0] * 0.5, Yd + y, mz + n[1] * 0.5, 0.12, 'N', 'o', [0.7, 0.8, 1.0], 3]); } }); }
  // collision round the fittings (not the mat: you walk onto it)
  L.items.filter((i) => i.k !== 'mat').forEach((i) => { const Q = i.poly.map(([m, x]) => W(m, x)); Q.forEach((A, j) => { const Bq = Q[(j + 1) % Q.length]; kitSeg(K, A[0], A[1], Bq[0], Bq[1], 0.3); }); });
  // stations: a treadmill
  // (the bar's and the game table's stations: lounge.js)
  { const t = its('treadmill')[1], [x, z] = W(...t.c); addHit(B(0.9, 1.4, 2.0), { station: 'mess:run' }, R, x, 0.8, z); FUNC['mess:run'] = 'acc'; }
  STATIONS['mess:run'] = { title: 'Treadmill', role: 'Gym · Deck 4', panel: () => ({ read: [['Program', 'Hill intervals, 20 min'], ['Screen', 'Pace, distance, heart rate']], note: 'Three treadmills and two bikes face the screen on the forward wall.',
    acts: [{ label: 'Run a kilometre', fn: () => { beep([300, 360, 420], 0.1, 0.02); toast('One kilometre in 5:42. The screen logs it for the fitness check.', 'Gym'); } }] }) };
}
deckDef(4, { built: true, envAt: [-1.0, 1.6, 5.4], floor: (x, z) => messFloor(x, z), root: () => DECK4, segs: () => deckShellSegs(4, D4), obs: () => D4.obs, rooms: () => D4.rooms, door: () => D4.door, door2: () => D4.door2 || null, door3: () => D4.door3 || null, door4: () => D4.door4 || null, light: () => deckShellLight(4), build: () => buildDeck4() });
