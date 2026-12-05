// USS Santa Fe · fit3.js
// Deck 3's working and medical rooms fitted out (Designer, Nov 28: "add computer terminals, other items, make them feel
// truly functional ... fill them"). d3Rooms (deck3.js) builds each room's shell and its main fittings, then calls
// fit3Room(kind, F) with the room's frame (u along the door's wall, v into the room) and what it placed (F.ex); this
// adds the working detail: in the shield bays capacitor banks, power cabinets, wall power taps fed from the ceiling
// conduits, an operations desk, the generator's access steps, coolant runs, a status wall; in the computer core rack
// end panels, cable trays, a raised floor, wall terminals, chip storage; in the magazine a torpedo on its loading
// trolley, the arming desk, the inventory wall, the feed's interlock panel; in the medical lab analysers, sample
// stores, a fume hood, workstations, the morgue's stasis pod, lamp and instrument stand; in sickbay overhead bed
// scanners, monitor stands and carts. fit3Kits gives the kits (instanced by d3Cabins with the rest; +z faces into the
// room). The screens share one atlas canvas (FIT3.atlas), redrawn a few times a second while you're in one of these
// rooms (fit3Screens, from render.js). Files share one global scope and load in order (see index.html).
'use strict';

const FIT3 = {
  // cells of the screen atlas: [x, y, w, h] in a 1024 px canvas
  cells: { shield: [0, 0, 512, 256], core: [512, 0, 512, 256], torp: [0, 256, 512, 256], lab: [512, 256, 512, 256], inv: [0, 512, 256, 256],
    power: [256, 512, 256, 256], med: [512, 512, 256, 256], morgue: [768, 512, 256, 256], vert: [0, 768, 128, 256], cap: [128, 768, 128, 256],
    fridge: [256, 768, 128, 256], signOrd: [384, 768, 384, 64], signCore: [384, 832, 384, 64], signShd: [384, 896, 384, 64], signLab: [384, 960, 384, 64], dna: [768, 768, 256, 256] },
  live: ['shield', 'core', 'torp', 'lab', 'power', 'med', 'vert', 'cap', 'dna'], // cells that move
  t: -1,
};
const F3C = { amber: '#E8A06A', lilac: '#B693C4', blue: '#7FB6E8', butter: '#F2C88F', green: '#8DBF84', red: '#E05A50', teal: '#7fe0d6', bg: '#04060a', dim: '#141a24' };

// ---------- the screen atlas ----------
function fit3Pill(g, x, y, w, h, col) { g.fillStyle = col; g.beginPath(); g.roundRect(x, y, w, h, h / 2); g.fill(); }
function fit3Head(g, w, text, col, sz) {
  const s = sz || 24;
  fit3Pill(g, 6, 6, 40, s, col);
  g.fillStyle = col; g.beginPath(); g.roundRect(52, 6, w - 82, s, 4); g.fill();
  fit3Pill(g, w - 24, 6, 18, s, F3C.lilac);
  g.fillStyle = F3C.bg; g.font = `700 ${s - 5}px ${DISP}`; g.textBaseline = 'middle'; g.fillText(text, 62, 6 + s / 2 + 1);
}
function fit3DrawCell(name, g, w, h, t) {
  const sec = Math.floor(t * 2);
  g.fillStyle = F3C.bg; g.fillRect(0, 0, w, h); g.textBaseline = 'middle';
  if (name === 'shield') { // the forward field: twelve emitter segments round the generator, their outputs, the field's strength
    fit3Head(g, w, 'FORWARD SHIELDS · GENERATOR 1', F3C.lilac);
    const cx = 122, cy = 148, R0 = 84;
    // subtle polar telemetry reticle behind the emitter ring
    g.strokeStyle = 'rgba(127,182,232,0.16)'; g.lineWidth = 1;
    [36, 60, 96].forEach((rr) => { g.beginPath(); g.arc(cx, cy, rr, 0, Math.PI * 2); g.stroke(); });
    g.beginPath(); g.moveTo(cx - 102, cy); g.lineTo(cx + 102, cy); g.moveTo(cx, cy - 102); g.lineTo(cx, cy + 102); g.stroke();
    for (let i = 0; i < 12; i++) { const a0 = i / 12 * Math.PI * 2 + 0.045, a1 = (i + 1) / 12 * Math.PI * 2 - 0.045, k = 0.65 + 0.35 * Math.sin(t * 1.7 + i * 1.3);
      g.strokeStyle = `rgba(182,147,196,${(0.35 + 0.65 * k).toFixed(2)})`; g.lineWidth = 14; g.beginPath(); g.arc(cx, cy, R0, a0, a1); g.stroke(); }
    g.strokeStyle = F3C.blue; g.lineWidth = 2; g.beginPath(); g.arc(cx, cy, R0 - 22, 0, Math.PI * 2); g.stroke();
    g.fillStyle = F3C.lilac; g.beginPath(); g.arc(cx, cy, 24 + 3 * Math.sin(t * 3), 0, Math.PI * 2); g.fill(); g.fillStyle = F3C.bg; g.beginPath(); g.arc(cx, cy, 12, 0, Math.PI * 2); g.fill();
    for (let i = 0; i < 6; i++) { const y = 46 + i * 29, v = 0.55 + 0.4 * Math.abs(Math.sin(t * 0.9 + i));
      g.fillStyle = F3C.dim; g.beginPath(); g.roundRect(244, y, 204, 18, 9); g.fill();
      g.fillStyle = i === 4 ? F3C.amber : F3C.lilac; g.beginPath(); g.roundRect(244, y, Math.max(18, 204 * v), 18, 9); g.fill();
      g.fillStyle = F3C.butter; g.font = `600 15px ${DISP}`; g.fillText('E' + (i + 1), 456, y + 9); g.fillText(String(Math.round(v * 100)), 482, y + 9); }
    fit3Pill(g, 244, 224, 152, 22, '#162820'); g.fillStyle = F3C.green; g.font = `700 17px ${DISP}`; g.fillText('FIELD ' + (97 + Math.round(2 * Math.sin(t))) + '%', 258, 236);
    fit3Pill(g, 404, 224, 98, 22, F3C.amber); g.fillStyle = F3C.bg; g.font = `700 15px ${DISP}`; g.textAlign = 'center'; g.fillText('NOMINAL', 453, 236); g.textAlign = 'left';
  } else if (name === 'core') { // the core's activity: memory blocks lighting, a load trace
    fit3Head(g, w, 'COMPUTER CORE · UPPER · CORE 1', F3C.blue);
    const rr = mulberry(sec + 11);
    for (let j = 0; j < 6; j++) for (let i = 0; i < 20; i++) { const v = rr(); g.fillStyle = v < 0.12 ? F3C.butter : v < 0.45 ? F3C.blue : v < 0.6 ? F3C.lilac : '#182232';
      g.beginPath(); g.roundRect(12 + i * 24.4, 40 + j * 18, 20, 13, 3); g.fill(); }
    g.fillStyle = '#090e17'; g.beginPath(); g.roundRect(10, 156, 492, 66, 8); g.fill();
    g.strokeStyle = 'rgba(127,182,232,0.14)'; g.lineWidth = 1;
    for (let gy = 172; gy < 220; gy += 16) { g.beginPath(); g.moveTo(14, gy); g.lineTo(498, gy); g.stroke(); }
    g.strokeStyle = F3C.amber; g.lineWidth = 2.5; g.beginPath(); for (let x = 0; x <= 484; x += 4) { const y = 212 - 38 * (0.5 + 0.5 * Math.sin(x * 0.045 + t * 2.4) * Math.sin(x * 0.011 + t * 0.7)); if (x) g.lineTo(14 + x, y); else g.moveTo(14, y); } g.stroke();
    fit3Pill(g, 10, 228, 118, 20, F3C.blue); g.fillStyle = F3C.bg; g.font = `700 15px ${DISP}`; g.fillText('LOAD ' + (62 + (sec % 9)) + '%', 24, 239);
    g.fillStyle = F3C.butter; g.font = `500 15px ${MONO}`; g.fillText('ISOLINEAR ARRAY 4 · NOMINAL', 142, 239);
  } else if (name === 'torp') { // the racks' torpedoes: their state, the one on the trolley being loaded
    fit3Head(g, w, 'TORPEDO STATUS · MAGAZINE', F3C.red);
    const st = [['A1', 'READY', F3C.green], ['A2', 'READY', F3C.green], ['A3', 'SAFE', F3C.blue], ['B1', 'READY', F3C.green], ['B2', 'SAFE', F3C.blue], ['TROLLEY', 'LOADING', F3C.amber]];
    st.forEach(([n, s, c], i) => { const y = 44 + i * 33; g.fillStyle = '#0c111b'; g.beginPath(); g.roundRect(10, y, 492, 27, 6); g.fill();
      g.fillStyle = c; g.beginPath(); g.roundRect(10, y, 10, 27, 5); g.fill();
      g.fillStyle = '#262932'; g.beginPath(); g.roundRect(116, y + 6, 152, 15, 7); g.fill();
      g.fillStyle = c; g.beginPath(); g.roundRect(248, y + 7, 16, 13, 4); g.fill();
      g.fillStyle = F3C.butter; g.font = `600 17px ${DISP}`; g.fillText(n, 28, y + 14);
      fit3Pill(g, 286, y + 4, 88, 19, c); g.fillStyle = F3C.bg; g.font = `700 14px ${DISP}`; g.textAlign = 'center'; g.fillText(s, 330, y + 14); g.textAlign = 'left'; });
    const p = (t * 0.12) % 1; g.fillStyle = F3C.dim; g.beginPath(); g.roundRect(386, 214, 108, 15, 7); g.fill(); g.fillStyle = F3C.amber; g.beginPath(); g.roundRect(386, 214, Math.max(14, 108 * p), 15, 7); g.fill();
  } else if (name === 'lab') { // an analysis: a molecule turning, its spectrum
    fit3Head(g, w, 'MEDICAL LAB · ANALYSIS', F3C.teal);
    g.fillStyle = '#081014'; g.beginPath(); g.roundRect(10, 40, 244, 206, 8); g.fill();
    g.strokeStyle = 'rgba(127,224,214,0.12)'; g.lineWidth = 1;
    for (let gx = 34; gx < 250; gx += 28) { g.beginPath(); g.moveTo(gx, 44); g.lineTo(gx, 242); g.stroke(); }
    for (let gy = 64; gy < 242; gy += 28) { g.beginPath(); g.moveTo(14, gy); g.lineTo(250, gy); g.stroke(); }
    const atoms = [[0, 0, 0], [1, 0.3, 0.2], [-0.9, 0.5, -0.3], [0.4, -1, 0.4], [-0.5, -0.8, -0.6], [1.6, 1.1, 0.5], [-1.7, 1.2, 0.1]], bonds = [[0, 1], [0, 2], [0, 3], [0, 4], [1, 5], [2, 6]], a = t * 0.6;
    const pr = ([x, y, z]) => [132 + 52 * (x * Math.cos(a) + z * Math.sin(a)), 142 + 52 * y];
    g.strokeStyle = '#689290'; g.lineWidth = 5; bonds.forEach(([i, j]) => { const A = pr(atoms[i]), B = pr(atoms[j]); g.beginPath(); g.moveTo(...A); g.lineTo(...B); g.stroke(); });
    atoms.forEach((q, i) => { const [x, y] = pr(q), rad = i ? 11 : 16; g.fillStyle = [F3C.teal, F3C.amber, F3C.lilac, F3C.blue][i % 4]; g.beginPath(); g.arc(x, y, rad, 0, Math.PI * 2); g.fill(); g.fillStyle = 'rgba(255,255,255,0.45)'; g.beginPath(); g.arc(x - rad * 0.3, y - rad * 0.3, rad * 0.28, 0, Math.PI * 2); g.fill(); });
    for (let i = 0; i < 30; i++) { const v = 0.2 + 0.8 * Math.abs(Math.sin(i * 0.9 + t * 0.8) * Math.cos(i * 0.31)); g.fillStyle = i % 7 === 3 ? F3C.amber : F3C.teal; g.fillRect(268 + i * 7.7, 222 - v * 158, 5.5, v * 158); }
    fit3Pill(g, 266, 228, 236, 20, '#0f2424'); g.fillStyle = F3C.butter; g.font = `600 15px ${MONO}`; g.fillText('SAMPLE 3-02-' + (40 + (sec % 7)) + ' · 98%', 278, 239);
  } else if (name === 'inv') { // the magazine's count
    fit3Head(g, w, 'INVENTORY', F3C.amber, 22);
    [['PHOTON TORPEDOES', '24'], ['IN RACKS', '20'], ['FEED', '3'], ['TROLLEY', '1'], ['WARHEADS SAFE', '6']].forEach(([a, b], i) => { const y = 44 + i * 40;
      g.fillStyle = '#0c111b'; g.beginPath(); g.roundRect(8, y, 240, 32, 6); g.fill();
      g.fillStyle = F3C.butter; g.font = `500 15px ${DISP}`; g.fillText(a, 16, y + 16);
      fit3Pill(g, 198, y + 4, 44, 24, i === 0 ? F3C.amber : '#1d2738'); g.fillStyle = i === 0 ? F3C.bg : F3C.amber; g.font = `700 18px ${DISP}`; g.textAlign = 'center'; g.fillText(b, 220, y + 17); g.textAlign = 'left'; });
  } else if (name === 'power') { // a distribution panel: breakers and their lights
    fit3Head(g, w, 'EPS DIST', F3C.amber, 22);
    for (let j = 0; j < 5; j++) for (let i = 0; i < 4; i++) { const x = 12 + i * 60, y = 40 + j * 42, on = (i * 5 + j * 3 + sec) % 11 !== 0;
      g.fillStyle = '#0e1420'; g.beginPath(); g.roundRect(x, y, 52, 34, 6); g.fill();
      g.fillStyle = on ? (j === 2 && i === 1 ? F3C.amber : F3C.green) : '#42221e'; g.beginPath(); g.roundRect(x + 6, y + 7, 10, 20, 4); g.fill();
      g.fillStyle = '#2b3a52'; g.fillRect(x + 22, y + 9, 24, 6); g.fillRect(x + 22, y + 20, 18, 6); }
  } else if (name === 'med') { // vital signs: three traces and their numbers
    fit3Head(g, w, 'VITALS · BIO', F3C.teal, 20);
    g.fillStyle = '#071114'; g.beginPath(); g.roundRect(8, 34, 174, 212, 8); g.fill();
    g.strokeStyle = 'rgba(127,224,214,0.12)'; g.lineWidth = 1;
    for (let gx = 28; gx < 180; gx += 24) { g.beginPath(); g.moveTo(gx, 38); g.lineTo(gx, 242); g.stroke(); }
    for (let gy = 54; gy < 242; gy += 24) { g.beginPath(); g.moveTo(12, gy); g.lineTo(178, gy); g.stroke(); }
    [[F3C.teal, 74, 2.2, 'HR', '72'], [F3C.amber, 142, 1.1, 'BP', '118'], [F3C.lilac, 208, 0.6, 'O2', '98']].forEach(([c, y, f, lb, val], k) => {
      g.strokeStyle = c; g.lineWidth = 2.4; g.beginPath();
      for (let x = 0; x < 164; x += 3) { const ph = (x * 0.06 * f - t * 3 * f) % (Math.PI * 2), spike = k === 0 && Math.abs(Math.sin(ph * 0.5)) > 0.96 ? -24 : 0, yy = y + Math.sin(ph) * 9 + spike; if (x) g.lineTo(12 + x, yy); else g.moveTo(12, yy); } g.stroke();
      g.fillStyle = '#0c161c'; g.beginPath(); g.roundRect(188, y - 24, 60, 48, 8); g.fill();
      g.fillStyle = c; g.font = `600 12px ${MONO}`; g.fillText(lb, 194, y - 12);
      g.font = `700 24px ${DISP}`; g.fillText(val, 194, y + 10); });
  } else if (name === 'morgue') { // the morgue's record board: stasis and drawers (no detail)
    fit3Head(g, w, 'STASIS · REC', F3C.lilac, 22);
    g.fillStyle = '#09101a'; g.beginPath(); g.roundRect(14, 42, 96, 200, 18); g.fill();
    g.strokeStyle = F3C.blue; g.lineWidth = 2.5; g.stroke(); g.fillStyle = F3C.blue; g.fillRect(28, 140, 68, 3);
    g.fillStyle = F3C.butter; g.font = `600 15px ${DISP}`; ['STASIS 1', 'TEMP 4.0°C', 'DRAWERS 9', 'IN USE 0'].forEach((s, i) => {
      fit3Pill(g, 120, 46 + i * 34, 126, 26, '#121a28'); g.fillStyle = i === 1 ? F3C.teal : F3C.butter; g.fillText(s, 130, 60 + i * 34); });
    for (let i = 0; i < 6; i++) { g.fillStyle = '#2b3a52'; g.fillRect(122, 194 + (i % 2) * 18, 40 + (i * 23) % 80, 8); }
  } else if (name === 'vert') { // a slim status column (rack ends, pillars)
    fit3Pill(g, 8, 8, w - 16, 18, F3C.blue); const rr = mulberry(sec * 3 + 7);
    for (let j = 0; j < 9; j++) { const y = 34 + j * 24; g.fillStyle = '#0e1522'; g.beginPath(); g.roundRect(10, y, w - 20, 18, 6); g.fill();
      g.fillStyle = rr() < 0.65 ? F3C.blue : rr() < 0.5 ? F3C.lilac : F3C.amber; g.beginPath(); g.roundRect(10, y, Math.max(12, (w - 20) * (0.3 + rr() * 0.7)), 18, 6); g.fill(); }
  } else if (name === 'cap') { // a capacitor's charge
    const v = 0.72 + 0.2 * Math.sin(t * 0.8);
    fit3Pill(g, 10, 6, w - 20, 20, F3C.lilac); g.fillStyle = F3C.bg; g.font = `700 14px ${DISP}`; g.textAlign = 'center'; g.fillText(Math.round(v * 100) + '%', w / 2, 17); g.textAlign = 'left';
    g.fillStyle = '#0e1420'; g.beginPath(); g.roundRect(42, 34, 48, 210, 8); g.fill();
    const gr = g.createLinearGradient(0, 244, 0, 34); gr.addColorStop(0, F3C.lilac); gr.addColorStop(0.7, '#d6b4f8'); gr.addColorStop(1, '#fff2ff');
    g.fillStyle = gr; g.beginPath(); g.roundRect(42, 244 - 210 * v, 48, 210 * v, 6); g.fill();
    g.fillStyle = F3C.butter; for (let j = 0; j <= 8; j++) g.fillRect(20, 34 + j * 26, j % 2 ? 10 : 16, 2);
  } else if (name === 'fridge') { // sample racks behind glass: rows of vial caps, lit
    g.fillStyle = '#081214'; g.fillRect(0, 0, w, h); for (let j = 0; j < 7; j++) { const y = 18 + j * 34; g.fillStyle = '#1d2d30'; g.fillRect(6, y + 22, w - 12, 4);
      for (let i = 0; i < 7; i++) { g.fillStyle = [F3C.teal, F3C.blue, F3C.amber, F3C.teal, F3C.lilac][(i * 3 + j * 2) % 5]; g.beginPath(); g.roundRect(10 + i * 16, y + 4, 10, 18, 3); g.fill(); } }
  } else if (name === 'dna') { // a helix, scrolling
    fit3Head(g, w, 'GENOME SEQ', F3C.teal, 20);
    g.strokeStyle = 'rgba(127,224,214,0.1)'; g.lineWidth = 1;
    for (let gy = 48; gy < h - 8; gy += 28) { g.beginPath(); g.moveTo(10, gy); g.lineTo(w - 10, gy); g.stroke(); }
    for (let y = 36; y < h - 8; y += 6) { const a = y * 0.06 - t * 1.5, x1 = w / 2 + Math.sin(a) * 72, x2 = w / 2 - Math.sin(a) * 72, z = Math.cos(a);
      if (y % 18 === 0) { g.strokeStyle = 'rgba(127,224,214,0.42)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x1, y); g.lineTo(x2, y); g.stroke(); }
      g.fillStyle = z > 0 ? F3C.teal : '#3d6e6a'; g.beginPath(); g.arc(x1, y, 4, 0, Math.PI * 2); g.fill();
      g.fillStyle = z < 0 ? F3C.amber : '#7a5a3c'; g.beginPath(); g.arc(x2, y, 4, 0, Math.PI * 2); g.fill(); }
  } else if (name.startsWith('sign')) { // signs over the doors, inside — unified Bridge/CIC LCARS plates
    g.fillStyle = '#04060a'; g.fillRect(0, 0, w, h);
    fit3Pill(g, 8, 10, 44, h - 20, F3C.amber); fit3Pill(g, w - 34, 10, 26, h - 20, F3C.lilac);
    g.fillStyle = '#04060a'; g.font = `700 20px ${DISP}`; g.textAlign = 'center'; g.fillText('03', 30, h / 2 + 1);
    g.fillStyle = F3C.butter; g.font = `700 32px ${DISP}`; g.fillText({ signOrd: 'ORDNANCE · CREW ONLY', signCore: 'COMPUTER CORE', signShd: 'SHIELD GENERATOR', signLab: 'MEDICAL LAB · MORGUE' }[name], w / 2 + 6, h / 2 + 2); g.textAlign = 'left';
  }
}
function fit3Atlas() {
  if (FIT3.atlas) return FIT3.atlas;
  const S = 1024, c = cnv(S, S);
  Object.entries(FIT3.cells).forEach(([k, [x, y, w, h]]) => { const g = c.getContext('2d'); g.save(); g.translate(x, y); g.beginPath(); g.rect(0, 0, w, h); g.clip(); fit3DrawCell(k, g, w, h, 0); g.restore(); });
  const t = tex(c), mat = new THREE.MeshBasicMaterial({ map: t, toneMapped: false });
  if (typeof patchMat === 'function' && typeof CK_PIXEL_PATCH !== 'undefined') patchMat(mat, 'ckpix', CK_PIXEL_PATCH);
  // a plane w x h showing a cell (facing +z), optionally tilted back by rx
  const plane = (cell, w, h, rx) => { const [x, y, cw, ch] = FIT3.cells[cell], g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (x + uv.getX(i) * cw) / S, 1 - (y + (1 - uv.getY(i)) * ch) / S); if (rx) g.rotateX(rx); return g; };
  return (FIT3.atlas = { c, t, mat, plane, S });
}
// the moving cells, redrawn about three times a second while you're in one of these rooms
function fit3Screens(t) {
  if (!FIT3.atlas || LIFT.deck !== 3 || reduceMotion) return;
  const k = Math.floor(t * 3); if (k === FIT3.t) return; FIT3.t = k;
  const here = (D3.fitted || []).find((f) => f.kind && f.kind !== 'cabin' && f.kind !== 'dc' && player.x > f.bb[0] && player.x < f.bb[1] && player.z > f.bb[2] && player.z < f.bb[3]); if (!here) return;
  const A = FIT3.atlas, c = A.t.userData.canvas || A.c, g = c.getContext('2d');
  FIT3.live.forEach((name) => { const [x, y, w, h] = FIT3.cells[name]; g.save(); g.translate(x, y); g.beginPath(); g.rect(0, 0, w, h); g.clip(); fit3DrawCell(name, g, w, h, t); g.restore(); });
  A.t.needsUpdate = true;
}

// ---------- floors ----------
// working rooms: deck plate in 1.2 m panels (main engineering's plate, lighter and less glossy); the computer core: a
// raised floor of 0.6 m tiles, every other one perforated for the cooling air
function fit3Floor(kind) {
  if (kind === 'core') return CKIT.coreFloor || (CKIT.coreFloor = (() => { const S = 512, c = cnv(S, S), g = c.getContext('2d'), r = mulberry(29), T = S / 2;
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { const v = 118 + Math.round(r() * 8); g.fillStyle = `rgb(${v},${v + 3},${v + 8})`; g.fillRect(i * T, j * T, T, T);
      if ((i + j) % 2) { g.fillStyle = 'rgba(20,24,30,0.55)'; for (let y = 22; y < T - 16; y += 14) for (let x = 22; x < T - 16; x += 14) { g.beginPath(); g.arc(i * T + x, j * T + y, 3.2, 0, Math.PI * 2); g.fill(); } }
      for (let k = 0; k < 500; k++) { g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.05)'; g.fillRect(i * T + r() * T, j * T + r() * T, 2, 2); } }
    g.fillStyle = '#2a2e34'; [0, T].forEach((x) => { g.fillRect(x, 0, 5, S); g.fillRect(0, x, S, 5); });
    const t = tex(c), nm = normalTex(c, 1.6); [t, nm].forEach((q) => { q.wrapS = q.wrapT = THREE.RepeatWrapping; q.repeat.set(1 / 1.2, 1 / 1.2); });
    return new THREE.MeshStandardMaterial({ map: t, normalMap: nm, normalScale: new THREE.Vector2(0.4, 0.4), roughness: 0.5, metalness: 0.15, envMapIntensity: 0.5 }); })());
  if (typeof engDeckPlate !== 'function') return MAT.floorPlate;
  return CKIT.workFloor || (CKIT.workFloor = (() => { const m = engDeckPlate(); m.color.setHex(0xc8cacd); m.roughness = 0.36; m.metalness = 0.12; m.envMapIntensity = 0.55; return m; })());
}

// ---------- the kits ----------
function fit3Kits(c) {
  const { P, R, glow, casing, red, caseMat, torp, RH } = c, A = fit3Atlas(), S = A.mat, pl = A.plane, med = d3MedMats(RH);
  const rackGlow = CKIT.rackGlow || (CKIT.rackGlow = new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(0.55, 0.45, 1.0), toneMapped: false }));
  const ambGlow = CKIT.torpGlow || (CKIT.torpGlow = new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(1.0, 0.42, 0.22), toneMapped: false }));
  const G = MAT.gunDark, Gm = MAT.gun, St = MAT.steel, W = med.white, T = med.teal, Mg = med.glow;
  // stores and bottles in deeper colours (the bright working-room light washed the brass and red out)
  const binA = CKIT.binA || (CKIT.binA = new THREE.MeshStandardMaterial({ color: new THREE.Color(0x3c4b5a).convertSRGBToLinear(), roughness: 0.6, metalness: 0.2 }));
  const binB = CKIT.binB || (CKIT.binB = new THREE.MeshStandardMaterial({ color: new THREE.Color(0x6a5230).convertSRGBToLinear(), roughness: 0.55, metalness: 0.25 }));
  const exRed = CKIT.exRed || (CKIT.exRed = new THREE.MeshStandardMaterial({ color: new THREE.Color(0x9a2a22).convertSRGBToLinear(), roughness: 0.35, metalness: 0.2 }));
  const wheel = (x, z, r) => P(R(CYL(r || 0.05, r || 0.05, 0.04, 12), 0, 0, Math.PI / 2), G, x, r || 0.05, z);
  const wscr = (cell, w, h, y) => [P(BOX(w + 0.1, h + 0.1, 0.05), G, 0, y, 0.025), P(pl(cell, w, h), S, 0, y, 0.052), P(BOX(w + 0.1, 0.02, 0.06), Gm, 0, y - h / 2 - 0.07, 0.03)];
  const crate = (x, y, z, w, h, d, ry) => { const q = [P(BOX(w, h, d), Gm, 0, 0, 0), P(BOX(w + 0.02, 0.05, d + 0.02), G, 0, -h / 2 + 0.03, 0), P(BOX(w + 0.02, 0.05, d + 0.02), G, 0, h / 2 - 0.03, 0),
      P(BOX(w * 0.34, 0.1, 0.005), caseMat, -w * 0.22, h * 0.12, d / 2 + 0.003), P(BOX(w + 0.01, 0.04, d + 0.01), MAT.hazard, 0, -h * 0.2, 0)];
    return q.map((p) => { const g = p.geo; if (ry) g.rotateY(ry); g.translate(x, y, z); return p; }); };
  const steps = []; for (let i = 0; i < 3; i++) { const z = 0.35 - 0.3 * i, y = 0.25 * (i + 1); steps.push(P(BOX(0.9, y, 0.3), G, 0, y / 2, z), P(BOX(0.92, 0.02, 0.3), St, 0, y + 0.01, z), P(BOX(0.92, 0.02, 0.04), MAT.hazard, 0, y + 0.025, z + 0.13)); }
  [-0.47, 0.47].forEach((x) => steps.push(P(CYL(0.02, 0.02, 1.0, 8), St, x, 0.5, 0.45), P(CYL(0.02, 0.02, 1.7, 8), St, x, 0.85, -0.4), P(R(CYL(0.02, 0.02, 1.1, 8), -0.882), St, x, 1.35, 0.025)));
  return {
    // the shield bay
    capbank: [P(BOX(1.7, 0.16, 0.8), G, 0, 0.08, 0), P(BOX(1.7, 0.05, 0.01), MAT.hazard, 0, 0.08, 0.405), P(BOX(1.7, 0.14, 0.7), G, 0, 2.08, 0), P(CYL(0.1, 0.1, RH - 2.15, 12), Gm, 0, (2.15 + RH) / 2, 0)]
      .concat([-0.55, 0, 0.55].flatMap((x) => [P(CYL(0.24, 0.24, 1.85, 24), casing, x, 1.085, 0), ...[0.55, 1.1, 1.65].map((y) => P(CYL(0.25, 0.25, 0.05, 24), glow, x, y, 0))]),
        [-0.275, 0.275].map((x) => P(pl('cap', 0.12, 0.9), S, x, 1.1, 0.25))),
    pdcab: [P(BOX(1.0, 2.1, 0.55), Gm, 0, 1.05, 0), P(BOX(0.86, 1.3, 0.02), G, 0, 1.2, 0.28), P(pl('power', 0.5, 0.5), S, 0, 1.5, 0.292), P(BOX(0.03, 0.3, 0.03), St, 0.38, 1.1, 0.3),
      ...[0.25, 0.33, 0.41].map((y) => P(BOX(0.8, 0.03, 0.02), G, 0, y, 0.285)), P(BOX(0.9, 0.03, 0.02), glow, 0, 2.0, 0.28)],
    shcon: [P(BOX(1.4, 0.85, 0.6), G, 0, 0.425, -0.05), P(R(BOX(1.4, 0.05, 0.55), -0.45), Gm, 0, 0.96, 0.02), P(R(new THREE.PlaneGeometry(1.2, 0.42), -Math.PI / 2 - 0.45), D3.screenMat, 0, 0.99, 0.03),
      P(BOX(0.08, 0.4, 0.08), G, 0, 1.15, -0.25), P(BOX(1.3, 0.66, 0.05), G, 0, 1.62, -0.25), P(pl('shield', 1.2, 0.6), S, 0, 1.62, -0.223)],
    pillar: [P(BOX(0.36, 2.3, 0.36), G, 0, 1.15, 0), P(pl('vert', 0.28, 0.56), S, 0, 1.55, 0.181), P(pl('cap', 0.14, 0.28), S, 0, 0.95, 0.181), P(BOX(0.38, 0.04, 0.38), rackGlow, 0, 2.28, 0), P(BOX(0.38, 0.04, 0.38), rackGlow, 0, 0.06, 0)],
    epstap: [P(BOX(0.5, 0.7, 0.18), G, 0, 1.3, 0.09), P(BOX(0.06, 0.5, 0.01), glow, 0, 1.3, 0.185), P(BOX(0.52, 0.06, 0.19), MAT.hazard, 0, 0.93, 0.09), P(CYL(0.08, 0.08, RH - 0.44 - 1.65, 12), Gm, 0, (1.65 + RH - 0.44) / 2, 0.09),
      ...[1.9, 2.15].map((y) => P(CYL(0.1, 0.1, 0.04, 12), G, 0, y, 0.09))],
    steps,
    // field coil pylons round the generator, their arms reaching in over its crown
    pylon: [P(BOX(0.8, 0.12, 0.8), G, 0, 0.06, 0), P(BOX(0.42, 2.3, 0.42), casing, 0, 1.27, 0), P(BOX(0.06, 1.8, 0.01), glow, 0, 1.25, 0.215), P(BOX(0.06, 1.8, 0.01), glow, 0, 1.25, -0.215),
      P(BOX(0.55, 0.12, 0.55), G, 0, 2.46, 0), P(BOX(0.14, 0.14, 2.5), Gm, 0, 2.4, 1.4), P(BOX(0.2, 0.2, 0.12), G, 0, 2.4, 2.62), P(BOX(0.44, 0.06, 0.44), MAT.hazard, 0, 0.15, 0)],
    crates: [...crate(-0.48, 0.35, 0, 0.9, 0.7, 0.75), ...crate(0.48, 0.35, 0, 0.9, 0.7, 0.75), ...crate(-0.2, 1.0, 0, 0.8, 0.6, 0.7, 0.15)],
    cart: [P(BOX(0.9, 0.04, 0.55), St, 0, 0.88, 0), P(BOX(0.86, 0.03, 0.5), St, 0, 0.28, 0), ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].flatMap(([a, b]) => [P(CYL(0.018, 0.018, 0.85, 6), St, a * 0.42, 0.5, b * 0.25), wheel(a * 0.38, b * 0.22)]),
      P(R(CYL(0.015, 0.015, 0.5, 6), Math.PI / 2), St, 0.48, 1.0, 0), P(BOX(0.4, 0.18, 0.3), binB, -0.15, 0.39, 0), P(BOX(0.35, 0.12, 0.22), exRed, 0.15, 0.96, 0)],
    wsShield: wscr('shield', 2.4, 1.2, 1.65), wsInv: wscr('inv', 1.0, 1.0, 1.55), wsLab: wscr('lab', 1.6, 0.8, 2.0), wsDna: wscr('dna', 0.8, 0.8, 2.0), wsCore: wscr('core', 1.2, 0.6, 1.6),
    signOrd: [P(pl('signOrd', 1.2, 0.2), S, 0, 0, 0.012), P(BOX(1.26, 0.26, 0.02), G, 0, 0, 0)], signCore: [P(pl('signCore', 1.2, 0.2), S, 0, 0, 0.012), P(BOX(1.26, 0.26, 0.02), G, 0, 0, 0)],
    signShd: [P(pl('signShd', 1.2, 0.2), S, 0, 0, 0.012), P(BOX(1.26, 0.26, 0.02), G, 0, 0, 0)], signLab: [P(pl('signLab', 1.2, 0.2), S, 0, 0, 0.012), P(BOX(1.26, 0.26, 0.02), G, 0, 0, 0)],
    // the computer core
    rackend: [P(BOX(0.66, 2.45, 0.08), G, 0, 1.225, 0.04), P(pl('vert', 0.3, 0.6), S, 0, 1.65, 0.082), P(pl('vert', 0.3, 0.6), S, 0, 0.95, 0.082), P(BOX(0.02, 2.2, 0.01), rackGlow, -0.29, 1.2, 0.082), P(BOX(0.02, 2.2, 0.01), rackGlow, 0.29, 1.2, 0.082)],
    wallterm: [P(BOX(0.9, 0.55, 0.06), G, 0, 1.45, 0.03), P(pl('core', 0.8, 0.4), S, 0, 1.47, 0.062), P(BOX(0.7, 0.03, 0.18), Gm, 0, 1.12, 0.09), P(BOX(0.5, 0.012, 0.12), G, 0, 1.14, 0.1)],
    chipcab: [P(BOX(0.9, 2.0, 0.45), G, 0, 1.0, 0), P(new THREE.PlaneGeometry(0.8, 1.6), GLASS, 0, 1.05, 0.227), ...[0.4, 0.66, 0.92, 1.18, 1.44, 1.7].flatMap((y) => [P(BOX(0.8, 0.02, 0.35), St, 0, y, 0.02), P(BOX(0.72, 0.05, 0.02), rackGlow, 0, y + 0.04, 0.15)])],
    // the magazine
    torpcart: [P(BOX(2.3, 0.12, 0.6), G, 0, 0.22, 0), ...[-0.28, 0.28].map((z) => P(BOX(2.3, 0.06, 0.04), Gm, 0, 0.3, z)), ...[[-0.95, -0.3], [0.95, -0.3], [-0.95, 0.3], [0.95, 0.3]].map(([x, z]) => P(R(CYL(0.09, 0.09, 0.06, 14), Math.PI / 2), G, x, 0.09, z)),
      ...[-0.6, 0.6].flatMap((x) => [P(BOX(0.16, 0.09, 0.5), Gm, x, 0.325, 0), P(R(new THREE.TorusGeometry(0.27, 0.025, 6, 20, Math.PI), 0, Math.PI / 2, Math.PI), St, x, 0.62, 0)]),
      ...torp(0.62), ...[-0.22, 0.22].map((z) => P(CYL(0.02, 0.02, 0.7, 6), St, 1.2, 0.6, z)), P(R(CYL(0.02, 0.02, 0.46, 6), Math.PI / 2), St, 1.2, 0.95, 0), P(BOX(2.3, 0.03, 0.01), MAT.hazard, 0, 0.22, 0.305)],
    armcon: [P(BOX(1.6, 0.85, 0.55), G, 0, 0.425, 0.02), P(BOX(1.64, 0.05, 0.6), Gm, 0, 0.875, 0.02), P(R(new THREE.PlaneGeometry(0.6, 0.3), -Math.PI / 2), D3.screenMat, -0.4, 0.902, 0.05), P(BOX(0.3, 0.1, 0.2), red, 0.45, 0.95, 0.05),
      P(BOX(1.6, 0.9, 0.05), G, 0, 1.55, -0.25), P(pl('torp', 1.5, 0.75), S, 0, 1.55, -0.223), P(BOX(1.5, 0.02, 0.02), ambGlow, 0, 1.06, -0.24)],
    feedpanel: [P(pl('power', 0.44, 0.44), S, 0, 1.36, 0.6205), P(BOX(0.06, 0.06, 0.02), ambGlow, 0.16, 1.07, 0.62), P(BOX(0.06, 0.06, 0.02), med.glow, -0.16, 1.07, 0.62)],
    // the medical lab and morgue
    sequencer: [P(BOX(1.0, 1.95, 0.65), W, 0, 0.975, 0), P(pl('fridge', 0.7, 0.62), S, 0, 1.12, 0.326), P(new THREE.PlaneGeometry(0.76, 0.68), GLASS, 0, 1.12, 0.33), P(pl('lab', 0.7, 0.35), S, 0, 1.68, 0.326),
      P(BOX(1.02, 0.05, 0.66), T, 0, 0.6, 0), P(BOX(1.0, 0.08, 0.6), T, 0, 0.04, 0), ...[0.25, 0.42].map((y) => P(BOX(0.9, 0.01, 0.01), G, 0, y, 0.327))],
    fridge: [P(BOX(0.9, 2.0, 0.65), W, 0, 1.0, 0), P(pl('fridge', 0.72, 1.56), S, 0, 1.05, 0.3), P(new THREE.PlaneGeometry(0.78, 1.66), GLASS, 0, 1.05, 0.33), P(BOX(0.03, 0.6, 0.04), St, 0.36, 1.1, 0.35),
      P(BOX(0.9, 0.06, 0.66), T, 0, 1.94, 0), P(BOX(0.9, 0.08, 0.6), T, 0, 0.04, 0)],
    fumehood: [P(BOX(1.6, 0.88, 0.75), W, 0, 0.44, 0), P(BOX(1.64, 0.04, 0.8), CERAMIC, 0, 0.9, 0), P(BOX(1.6, 1.1, 0.06), W, 0, 1.47, -0.37), ...[-0.79, 0.79].map((x) => P(BOX(0.06, 1.1, 0.75), W, x, 1.47, 0)),
      P(BOX(1.6, 0.35, 0.8), W, 0, 2.2, 0), P(R(new THREE.PlaneGeometry(1.5, 0.7), -0.12), GLASS, 0, 1.45, 0.36), P(BOX(1.4, 0.02, 0.04), Mg, 0, 1.98, 0.1), P(BOX(1.6, 0.06, 0.04), T, 0, 2.0, 0.39),
      P(BOX(0.42, 0.05, 0.12), W, -0.3, 0.945, -0.1), ...[-0.45, -0.35, -0.25, -0.15].map((x) => P(CYL(0.025, 0.025, 0.12, 8), Mg, x, 1.0, -0.1))],
    labdesk: [P(BOX(1.6, 0.04, 0.75), CERAMIC, 0, 0.75, 0), ...[-0.75, 0.75].map((x) => P(BOX(0.05, 0.73, 0.65), W, x, 0.365, 0)), P(BOX(1.5, 0.4, 0.03), W, 0, 0.5, -0.33),
      ...[-0.38, 0.38].flatMap((x) => [P(BOX(0.05, 0.2, 0.05), G, x, 0.87, -0.22), P(BOX(0.64, 0.38, 0.03), G, x, 1.15, -0.22)]), P(pl('lab', 0.6, 0.3), S, -0.38, 1.15, -0.204), P(pl('dna', 0.32, 0.32), S, 0.38, 1.15, -0.204),
      P(BOX(0.45, 0.015, 0.15), G, 0, 0.775, 0.1)],
    stasis: [P(BOX(0.7, 0.55, 1.9), St, 0, 0.275, 0), P(BOX(0.9, 0.08, 2.1), W, 0, 0.6, 0), ...[-0.45, 0.45].map((x) => P(BOX(0.02, 0.02, 2.0), Mg, x, 0.66, 0)),
      P((() => { const q = new THREE.CylinderGeometry(0.42, 0.42, 2.0, 24, 1, true, 0, Math.PI); q.rotateZ(Math.PI / 2); q.rotateY(Math.PI / 2); return q; })(), med.glass, 0, 0.64, 0), ...[-1.0, 1.0].map((z) => P(R(new THREE.CircleGeometry(0.42, 16, 0, Math.PI), 0, z > 0 ? 0 : Math.PI), W, 0, 0.64, z)),
      P(BOX(0.5, 0.36, 0.04), W, 0, 0.95, 1.08), P(pl('morgue', 0.34, 0.34), S, 0, 0.95, 1.102)],
    instray: [P(CYL(0.2, 0.22, 0.04, 14), St, 0, 0.02, 0), P(CYL(0.02, 0.02, 0.85, 6), St, 0, 0.45, 0), P(BOX(0.55, 0.02, 0.35), St, 0, 0.88, 0), ...[-0.12, 0, 0.12].map((x, i) => P(BOX(0.025, 0.012, 0.22), i === 1 ? G : St, x, 0.9, 0))],
    termstand: [P(CYL(0.22, 0.25, 0.05, 16), W, 0, 0.025, 0), P(CYL(0.05, 0.05, 0.95, 10), St, 0, 0.5, 0), P(R(BOX(0.5, 0.36, 0.05), -0.5), W, 0, 1.12, 0), P(R(pl('morgue', 0.32, 0.32), -0.5), S, 0, 1.12 + 0.026 * Math.sin(0.5), 0.026 * Math.cos(0.5))],
    scope: [P(BOX(0.18, 0.025, 0.24), W, 0, 0.0125, 0), P(BOX(0.04, 0.28, 0.05), W, 0, 0.16, -0.08), P(BOX(0.08, 0.08, 0.18), W, 0, 0.3, -0.02), P(R(CYL(0.015, 0.015, 0.08, 8), -0.5), G, 0, 0.36, 0.04), P(BOX(0.12, 0.01, 0.12), G, 0, 0.12, 0.02)],
    centrifuge: [P(CYL(0.16, 0.17, 0.16, 20), W, 0, 0.08, 0), P(CYL(0.14, 0.14, 0.01, 20), G, 0, 0.165, 0), P(BOX(0.04, 0.02, 0.005), Mg, 0, 0.1, 0.165)],
    // the second layer: wall dressing and floor equipment
    jbox: [P(BOX(0.45, 0.55, 0.14), G, 0, 1.45, 0.07), P(BOX(0.05, 0.05, 0.01), Mg, 0.15, 1.64, 0.145), P(BOX(0.2, 0.05, 0.005), caseMat, 0, 1.28, 0.142), P(CYL(0.035, 0.035, RH - 1.77, 8), Gm, 0, (1.72 + RH) / 2, 0.06)],
    extbox: [P(BOX(0.36, 0.7, 0.16), exRed, 0, 1.1, 0.08), P(new THREE.PlaneGeometry(0.26, 0.5), GLASS, 0, 1.06, 0.162), P(BOX(0.3, 0.06, 0.005), CERAMIC, 0, 1.5, 0.161), P(CYL(0.07, 0.07, 0.42, 10), exRed, 0, 1.05, 0.08)],
    wpanelA: [P(BOX(0.46, 0.46, 0.05), G, 0, 1.42, 0.025), P(pl('power', 0.38, 0.38), S, 0, 1.42, 0.052)],
    wpanelB: [P(BOX(0.6, 0.36, 0.05), G, 0, 1.45, 0.025), P(pl('core', 0.52, 0.26), S, 0, 1.45, 0.052), P(BOX(0.6, 0.02, 0.08), Gm, 0, 1.25, 0.04)],
    vent: [P(BOX(0.7, 0.32, 0.04), Gm, 0, 0.42, 0.02), ...[0.32, 0.38, 0.44, 0.5].map((y) => P(BOX(0.62, 0.02, 0.02), G, 0, y, 0.04))],
    riser: [...[[-0.08, Gm], [0.08, St]].map(([x, m]) => P(CYL(0.05, 0.05, RH, 10), m, x, RH / 2, 0.09)), ...[0.6, 1.6, 2.4].map((y) => P(BOX(0.32, 0.05, 0.14), G, 0, y, 0.07)), P(BOX(0.12, 0.04, 0.12), MAT.hazard, 0.08, 1.2, 0.09)],
    medpanel: [P(BOX(0.46, 0.42, 0.04), W, 0, 1.45, 0.02), P(pl('med', 0.32, 0.32), S, 0, 1.45, 0.042), P(BOX(0.46, 0.03, 0.045), T, 0, 1.22, 0.022)],
    dispenser: [P(BOX(0.3, 0.42, 0.14), W, 0, 1.25, 0.07), P(BOX(0.3, 0.04, 0.145), T, 0, 1.1, 0.07), P(BOX(0.06, 0.06, 0.01), Mg, 0, 1.36, 0.142)],
    partsrack: [...[[-0.78, -0.23], [0.78, -0.23], [-0.78, 0.23], [0.78, 0.23]].map(([x, z]) => P(BOX(0.05, 1.9, 0.05), Gm, x, 0.95, z)), ...[0.25, 0.75, 1.25, 1.75].map((y) => P(BOX(1.6, 0.03, 0.5), Gm, 0, y, 0)),
      P(BOX(0.5, 0.3, 0.38), binB, -0.45, 0.42, 0), P(BOX(0.4, 0.22, 0.3), binA, 0.4, 0.38, 0), P(R(new THREE.TorusGeometry(0.17, 0.06, 8, 18), Math.PI / 2), casing, -0.3, 0.83, 0), P(R(new THREE.TorusGeometry(0.17, 0.06, 8, 18), Math.PI / 2), casing, 0.25, 0.83, 0),
      P(R(CYL(0.09, 0.09, 0.7, 12), 0, 0, Math.PI / 2), Gm, 0, 1.36, 0.05), P(BOX(0.6, 0.25, 0.4), G, -0.35, 1.9, 0), P(BOX(0.35, 0.2, 0.3), binA, 0.45, 1.86, 0), P(BOX(0.3, 0.12, 0.2), G, 0.4, 1.32, -0.05)],
    floorjb: [P(BOX(0.7, 0.9, 0.7), Gm, 0, 0.45, 0), P(BOX(0.72, 0.05, 0.72), G, 0, 0.92, 0), P(BOX(0.71, 0.06, 0.71), MAT.hazard, 0, 0.12, 0), P(BOX(0.04, 0.5, 0.01), glow, 0, 0.55, 0.351),
      ...[-0.16, 0.16].map((x) => P(CYL(0.07, 0.07, RH - 0.95, 10), G, x, (0.95 + RH) / 2, 0)), P(R(pl('power', 0.3, 0.3), 0, Math.PI / 2), S, 0.352, 0.6, 0)],
    workstand: [P(BOX(0.5, 0.04, 0.5), G, 0, 0.02, 0), P(BOX(0.26, 1.0, 0.26), G, 0, 0.5, 0), P(R(BOX(0.7, 0.04, 0.5), 0.5), Gm, 0, 1.06, 0), P(R(pl('shield', 0.6, 0.3), -Math.PI / 2 + 0.5), S, 0, 1.085, 0.01)],
    gascyl: [P(BOX(0.8, 0.05, 0.4), G, 0, 0.025, 0), ...[[-0.26, exRed], [0, Gm], [0.26, binA]].flatMap(([x, m]) => [P(CYL(0.11, 0.11, 1.3, 14), m, x, 0.7, 0), P(CYL(0.05, 0.06, 0.14, 10), St, x, 1.42, 0)]),
      P(BOX(0.8, 0.04, 0.04), St, 0, 1.0, -0.14), ...[-0.4, 0.4].map((x) => P(BOX(0.04, 1.1, 0.04), St, x, 0.55, -0.16))],
    labstation: [P(BOX(2.0, 0.86, 0.9), W, 0, 0.43, 0), P(BOX(2.06, 0.04, 0.96), CERAMIC, 0, 0.88, 0), ...[-0.95, 0.95].map((x) => P(BOX(0.05, 0.85, 0.05), St, x, 1.3, 0)), ...[1.35, 1.65].map((y) => P(BOX(2.0, 0.02, 0.32), GLASS, 0, y, 0)),
      ...[-0.6, -0.45, -0.3, 0.35, 0.5, 0.65].map((x, i) => P(CYL(0.025, 0.025, 0.12, 8), i % 2 ? Mg : T, x, 1.42, 0.02)), P(BOX(0.4, 0.2, 0.25), W, 0.2, 1.75, 0), P(BOX(0.64, 0.34, 0.02), G, -0.3, 1.1, 0),
      P(pl('lab', 0.6, 0.3), S, -0.3, 1.1, 0.011), P(R(pl('lab', 0.6, 0.3), 0, Math.PI), S, -0.3, 1.1, -0.011)],
    bioscan: [P(BOX(0.7, 0.6, 2.0), W, 0, 0.3, 0), P(BOX(0.76, 0.08, 2.0), med.tealCloth, 0, 0.64, 0), P(new THREE.TorusGeometry(0.78, 0.11, 10, 36, Math.PI), W, 0, 0.55, -0.1), P(new THREE.TorusGeometry(0.66, 0.02, 6, 36, Math.PI), Mg, 0, 0.55, -0.02), ...[-0.78, 0.78].map((x) => P(BOX(0.22, 0.55, 0.26), W, x, 0.275, -0.1)),
      P(BOX(0.4, 1.0, 0.3), W, 0.0, 0.5, 1.15), P(R(pl('med', 0.3, 0.3), -0.5), S, 0, 1.06, 1.31), P(BOX(0.4, 0.04, 0.32), T, 0, 0.2, 1.15)],
    // sickbay
    medcart: [P(BOX(0.6, 0.85, 0.45), W, 0, 0.5, 0), ...[0.3, 0.45, 0.6, 0.75].flatMap((y) => [P(BOX(0.56, 0.01, 0.01), T, 0, y, 0.227), P(BOX(0.2, 0.02, 0.02), St, 0, y + 0.06, 0.235)]), P(BOX(0.66, 0.03, 0.5), CERAMIC, 0, 0.94, 0),
      ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => wheel(a * 0.25, b * 0.17, 0.04)), P(R(CYL(0.015, 0.015, 0.55, 6), 0, 0, Math.PI / 2), St, 0, 1.0, -0.27), ...[-0.26, 0.26].map((x) => P(CYL(0.015, 0.015, 0.12, 6), St, x, 0.95, -0.27))],
    monstand: [...[0, 1, 2, 3, 4].map((k) => P(R(BOX(0.25, 0.03, 0.04), 0, k * 1.2566).translate(Math.cos(k * 1.2566) * 0.12, 0, -Math.sin(k * 1.2566) * 0.12), St, 0, 0.05, 0)), P(CYL(0.015, 0.015, 1.85, 6), St, 0, 0.98, 0),
      P(BOX(0.3, 0.3, 0.05), W, 0, 1.35, 0.04), P(pl('med', 0.25, 0.25), S, 0, 1.35, 0.067), P(BOX(0.12, 0.18, 0.04), med.tealCloth, 0.08, 1.72, 0), P(R(new THREE.TorusGeometry(0.06, 0.008, 5, 10, Math.PI), 0, 0, Math.PI), St, 0.06, 1.9, 0)],
    bedscan: [P(CYL(0.08, 0.08, 0.03, 12), W, 0, RH - 0.015, 0), P(BOX(0.08, 0.5, 0.08), W, 0, RH - 0.27, 0), P(BOX(1.05, 0.07, 0.2), W, 0, RH - 0.55, 0), P(BOX(0.95, 0.01, 0.06), Mg, 0, RH - 0.59, 0)],
  };
}

// ---------- placing them, room by room ----------
function fit3Room(kind, F) {
  const { L, inside, span, vmax, ux, uy, o, wp, cx, cz, place, small, RH, inP, neg, ex, put } = F;
  const insets = {}, IN = (m) => insets[m] || (insets[m] = insetPoly(wp, m));
  const at = (p, d, s) => [p[0] + d[0] * s, p[1] + d[1] * s], dot = (a, b) => a[0] * b[0] + a[1] * b[1], sub = (a, b) => [a[0] - b[0], a[1] - b[1]], nrm = (v) => { const l = Math.hypot(...v); return [v[0] / l, v[1] / l]; };
  const dirAt = (a) => [ux[0] * Math.cos(a) + uy[0] * Math.sin(a), ux[1] * Math.cos(a) + uy[1] * Math.sin(a)], uv = (p) => [dot(sub(p, o), ux), dot(sub(p, o), uy)];
  // an item's footprint: c its centre, dir its front (+z), w across, d deep
  const fp = (c, dir, w, d) => { const x = [dir[1], -dir[0]]; return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [c[0] + x[0] * a * w / 2 + dir[0] * b * d / 2, c[1] + x[1] * a * w / 2 + dir[1] * b * d / 2]); };
  const fits = (c, dir, w, d, m) => fp(c, dir, w, d).every((q) => inP(IN(m === undefined ? 0.04 : m), q[0], q[1]));
  const used = [], free = (c, r) => used.every(([x, z, q]) => Math.hypot(c[0] - x, c[1] - z) >= r + q) && Math.hypot(c[0] - o[0], c[1] - o[1]) > r + 1.1;
  const rect = (c, dir, w, d) => { const Q = fp(c, dir, w, d); for (let i = 0; i < 4; i++) kitSeg(D3, ...Q[i], ...Q[(i + 1) % 4], 0.2); };
  // place a fitting if it fits the room and is clear of what's there: its collision outline, its space taken
  const put1 = (k, c, dir, w, d, y, opt) => { opt = opt || {}; if (!opt.force && (!fits(c, dir, w, d, opt.m) || !free(c, opt.r || Math.max(w, d) / 2))) return null;
    place(k, c[0], c[1], dir, y || 0); if (!opt.noHit) rect(c, dir, w, d); used.push([c[0], c[1], opt.r || Math.max(w, d) / 2]); return { k, x: c[0], z: c[1], ry: Math.atan2(dir[0], dir[1]), c, dir }; };
  const ray = (g, d, m) => { const P = IN(m || 0); let t = 0.3; while (t < 30 && inP(P, g[0] + d[0] * t, g[1] + d[1] * t)) t += 0.05; return t - 0.05; };
  const strip = (mat, A, B, w, h, y) => { const l = Math.hypot(B[0] - A[0], B[1] - A[1]), g = BOX(w, h, l); g.rotateY(Math.atan2(B[0] - A[0], B[1] - A[1])); g.translate((A[0] + B[0]) / 2, y, (A[1] + B[1]) / 2); put(mat, g); };
  const tube = (mat, A, B, r, y) => { const l = Math.hypot(B[0] - A[0], B[1] - A[1]), g = CYL(r, r, l, 8); g.rotateX(Math.PI / 2); g.rotateY(Math.atan2(B[0] - A[0], B[1] - A[1])); g.translate((A[0] + B[0]) / 2, y, (A[1] + B[1]) / 2); put(mat, g); };
  // two coolant pipes low along the walls (not across the door), on brackets
  const pipes = () => { const Q = IN(0.11); Q.forEach((A, i) => { const B = Q[(i + 1) % Q.length], l = Math.hypot(B[0] - A[0], B[1] - A[1]), n = Math.max(1, Math.ceil(l / 1.5));
    for (let k = 0; k < n; k++) { const a = at(A, nrm(sub(B, A)), l * k / n), b = at(A, nrm(sub(B, A)), l * (k + 1) / n), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      if (Math.hypot(m[0] - o[0], m[1] - o[1]) < 1.0 + l / n / 2) continue; tube(MAT.steel, a, b, 0.045, 0.16); tube(MAT.gun, a, b, 0.045, 0.3); strip(MAT.gunDark, a, at(a, nrm(sub(b, a)), 0.06), 0.16, 0.3, 0.22); } }); };
  const vw = Math.min(...wp.map((p) => uv(p)[1])); // the door's wall's face (o is on the plan's line, the wall stands STD.inset inside it)
  const sign = (k) => place(k, ...L(0, vw + 0.012), uy, RH - 0.24);
  // along the curved wall (the run of short edges), fittings in turn with their backs to it: queue [[k, w, d, gapAfter]]
  const curvedRun = (queue, opt) => { opt = opt || {}; const n = wp.length, sh = []; let st = wp.findIndex((A, i) => { const B = wp[(i + 1) % n]; return Math.hypot(B[0] - A[0], B[1] - A[1]) >= 3; });
    for (let k = 1; k <= n; k++) { const i = (st + k) % n, A = wp[i], B = wp[(i + 1) % n], l = Math.hypot(B[0] - A[0], B[1] - A[1]); if (l >= 3) { if (sh.length) break; continue; } sh.push([A, B, l]); }
    const tot = sh.reduce((a, q) => a + q[2], 0), pt = (s0) => { let s = s0; for (const [A, B, l] of sh) { if (s <= l) { const e = nrm(sub(B, A)); let nn = [-e[1], e[0]]; const p = at(A, e, s); if (!inP(wp, ...at(p, nn, 0.3))) nn = neg(nn); return [p, nn]; } s -= l; } return null; };
    let s = opt.start || 0.8, qi = 0, done = 0; const out = [];
    while (s < tot - 0.8 && qi < queue.length) { const [k, w, d, gap] = queue[qi], q = pt(s + w / 2); if (!q) break; const c = at(q[0], q[1], d / 2 + 0.05);
      const r = put1(k, c, q[1], w, d, 0, { r: Math.max(w, d) / 2 + 0.1, m: 0 }); if (r) { out.push(r); s += w + (gap || 0.35); qi++; done++; } else s += 0.25; }
    return out; };

  if (kind === 'shield') {
    const g = ex.g, con = ex.con, toDoor = neg(uy), gv = uv(g);
    used.push([g[0], g[1], 2.9], [con.x, con.z, 0.8]); sign('signShd'); pipes();
    // where the generator's ceiling conduits meet the walls (as d3Rooms runs them): a power tap, fed down the wall
    [[1, 0], [0, 1], [Math.SQRT1_2, Math.SQRT1_2], [-1, 0], [0, -1]].forEach(([a, b]) => { const d = [ux[0] * a + uy[0] * b, ux[1] * a + uy[1] * b]; let t = 1.3; while (t < 20 && inP(wp, g[0] + d[0] * (t + 0.3), g[1] + d[1] * (t + 0.3))) t += 0.25;
      if (t < 2.5) return; const tw = ray(g, d, 0), c = at(g, d, tw - 0.01); if (Math.hypot(c[0] - o[0], c[1] - o[1]) < 1.5) return; put1('epstap', c, neg(d), 0.5, 0.2, 0, { force: true, r: 0.45, noHit: true }); });
    // capacitor banks round the curved wall, facing the generator, clear of the power taps
    curvedRun([['capbank', 1.7, 0.8, 1.6], ['capbank', 1.7, 0.8, 1.6], ['capbank', 1.7, 0.8, 1.6], ['capbank', 1.7, 0.8, 1.6], ['capbank', 1.7, 0.8, 1.6]], { start: 1.2 });
    // power distribution cabinets along the long straight wall that isn't the door's
    wp.forEach((A, i) => { const B = wp[(i + 1) % wp.length], l = Math.hypot(B[0] - A[0], B[1] - A[1]); if (l < 6) return; const e = nrm(sub(B, A)), mid = at(A, e, l / 2);
      if (Math.abs(dot(e, uy)) < 0.3) return; // the door's wall runs along u: this is the other one
      let n2 = [-e[1], e[0]]; if (!inP(wp, ...at(mid, n2, 0.5))) n2 = neg(n2); let k = 0;
      for (let t = 1.3; t < l - 1.0 && k < 6; t += 1.12) { const c = at(at(A, e, t), n2, 0.46); if (put1('pdcab', c, n2, 1.0, 0.55, 0, { r: 0.5 })) k++; }
      const cc = at(at(A, e, l - 1.5), n2, 0.6); put1('crates', cc, n2, 1.9, 0.8, 0, { r: 0.95 }); });
    // the operations desk: a second console beside the first, chairs, a status pillar; the bay's status on the door wall
    const dC = [Math.sin(con.ry), Math.cos(con.ry)], xC = [dC[1], -dC[0]], sx = Math.hypot(...sub(at([con.x, con.z], xC, 1.3), o)) > Math.hypot(...sub(at([con.x, con.z], xC, -1.3), o)) ? 1 : -1;
    const c2 = put1('shcon', at([con.x, con.z], xC, 1.5 * sx), dC, 1.4, 0.6, 0, { r: 0.7, m: 0.2 });
    [[con.x, con.z], c2 && c2.c].forEach((p) => { if (p) place('chair', ...at(p, dC, 0.72), neg(dC)); });
    if (c2) put1('pillar', at(c2.c, xC, 1.1 * sx), dC, 0.4, 0.4, 0, { r: 0.3 });
    const su = -Math.sign(ex.cu) * 3.4; if (inside(su - 1.3, 0.2) && inside(su + 1.3, 0.2)) { place('wsShield', ...L(su, vw), uy, 0); used.push([...L(su, vw + 0.3), 1.3]); }
    // four field coil pylons round the generator, each on a floor duct back to the plinth
    [45, 135, -45, -135].forEach((deg) => { const d = dirAt(deg * Math.PI / 180), c = at(g, d, 4.3); if (!put1('pylon', c, neg(d), 0.8, 0.8, 0, { r: 0.55 })) return;
      const A = at(g, d, 2.12), B = at(g, d, 3.92); strip(MAT.gun, A, B, 0.36, 0.05, 0.025); [-0.2, 0.2].forEach((o2) => strip(MAT.hazard, at(A, [d[1], -d[0]], o2), at(B, [d[1], -d[0]], o2), 0.04, 0.052, 0.026)); });
    // the access steps at the rail's opening, a tool cart beside the generator, the walkway from the door
    place('steps', ...at(g, toDoor, 2.72), toDoor, 0); kitObs(D3, ...at(g, toDoor, 2.8), 0.45);
    [70, -70, 110, -110].some((deg) => !!put1('cart', at(g, dirAt(-Math.PI / 2 + deg * Math.PI / 180), 3.7), dirAt(deg * Math.PI / 180), 0.9, 0.55, 0, { r: 0.55 }));
    const wv1 = gv[1] - 3.35; if (wv1 > 1.2) [-0.75, 0.75].forEach((du) => strip(MAT.hazard, L(gv[0] + du, 0.9), L(gv[0] + du, wv1), 0.07, 0.006, 0.004));
  }

  if (kind === 'core') {
    sign('signCore'); (ex.far || []).concat(ex.near || []).forEach((p) => used.push([p.x, p.z, 0.65]));
    const rows = [[ex.far || [], neg(uy)], [(ex.near || []).filter((p) => uv([p.x, p.z])[0] < 0), uy], [(ex.near || []).filter((p) => uv([p.x, p.z])[0] > 0), uy]];
    rows.forEach(([R0, dir]) => { if (!R0.length) return; const us = R0.map((p) => uv([p.x, p.z])[0]), v = uv([R0[0].x, R0[0].z])[1] + dot(dir, uy) * -0.06, u0 = Math.min(...us) - 0.6, u1 = Math.max(...us) + 0.6;
      [[u0 - 0.045, neg(ux)], [u1 + 0.045, ux]].forEach(([u, d]) => { if (inside(u + d[0] * 0, v, 0.0)) { const p = L(u, v); place('rackend', p[0], p[1], d); } });
      // the cable tray over the row and its cables
      const A = L(u0 - 0.3, v), B = L(u1 + 0.3, v); strip(MAT.gunDark, A, B, 0.44, 0.03, RH - 0.11);
      [[-0.13, MAT.steel], [0, CKIT.red || MAT.gun], [0.13, MAT.gun]].forEach(([dv, m]) => tube(m, at(A, uy, dv), at(B, uy, dv), 0.03, RH - 0.065)); });
    // terminals either side of the door, the chip stores at the ends of the strip behind the near row, a cart
    [-2.2, 2.2].forEach((u) => { if (inside(u - 0.5, 0.15) && inside(u + 0.5, 0.15)) { place('wallterm', ...L(u, vw), uy, 0); used.push([...L(u, vw + 0.3), 0.5]); } });
    const q = span(0.7); if (q) [[q[0] + 0.32, ux], [q[1] - 0.32, neg(ux)]].forEach(([u, d]) => put1('chipcab', L(u, 0.7), d, 0.9, 0.45, 0, { r: 0.45, m: 0 }));
    const far = (ex.far || []).map((p) => uv([p.x, p.z])[0]); if (far.length) { const um = ex.a0 !== undefined && Math.abs(Math.max(...far) - ex.a0) > Math.abs(Math.min(...far) - ex.a0) ? Math.max(...far) - 0.3 : Math.min(...far) + 0.3;
      put1('cart', L(um, (1.9 + vmax - 0.8) / 2), ux, 0.9, 0.55, 0, { r: 0.45, m: 0.1 }); }
  }

  if (kind === 'magazine') {
    sign('signOrd');
    const sg = ex.fu > 0 ? 1 : -1; (ex.racks || []).forEach((p) => used.push([p.x, p.z, 1.3])); used.push([...L(ex.fu, 1.7), 0.75], [...L(ex.fu > 0 ? ex.fu - 1.9 : ex.fu + 1.9, 1.3), 0.4]);
    // the next torpedo out on its trolley under the hoist; the arming desk on the door's wall, the inventory beside the door
    if (ex.hu !== undefined) { const c = L(ex.hu, ex.rv), d = neg(uy); place('torpcart', c[0], c[1], d); rect(c, d, 2.4, 0.75); used.push([c[0], c[1], 1.2]); }
    put1('armcon', L(-sg * 2.15, vw + 0.32), uy, 1.6, 0.6, 0, { r: 0.6, m: 0 }) || put1('armcon', L(-sg * 1.95, vw + 0.32), uy, 1.6, 0.6, 0, { r: 0.6, m: 0 });
    if (inside(sg * 2.0, 0.2)) { place('wsInv', ...L(sg * 2.0, vw), uy, 0); used.push([...L(sg * 2.0, vw + 0.3), 0.6]); }
    place('feedpanel', ...L(ex.fu, 1.7), uy);
    const q = span(1.4); if (q) put1('cart', L(sg > 0 ? q[0] + 0.4 : q[1] - 0.4, 1.4), sg > 0 ? ux : neg(ux), 0.9, 0.55, 0, { r: 0.45, m: 0.05 });
  }

  if (kind === 'lab') {
    sign('signLab');
    const g = [cx, cz], side = ex.side; for (let u = 1.6; u < 7; u += 0.95) used.push([...L(-side * u, vw + 0.3), 0.5]); // the cabinets along the door's wall
    (ex.islands || []).forEach((p) => { used.push([p.x, p.z, 1.4]); small('scope', p, [-0.05, 0.3, 0.9]); });
    (ex.benches || []).forEach((p, i) => { used.push([p.x, p.z, 1.0]); if (i % 2 === 0) small('centrifuge', p, [-0.05, 0.12, 0.9]); });
    // the morgue: a lamp over the examination table, an instrument stand, a records terminal, the stasis pod by the drawers
    const slab = L(side * 3.4, 2.4); used.push([...L(side * 3.4, 0.45), 1.35], [...L(side * 2.9, 2.4), 0.5], [...L(side * 3.9, 2.4), 0.5]);
    place('oplamp', slab[0], slab[1], ux, RH); put1('instray', L(side * 3.4, 3.3), uy, 0.55, 0.35, 0, { r: 0.3, noHit: true }) && kitObs(D3, ...L(side * 3.4, 3.3), 0.3);
    put1('termstand', L(side * 5.0, 2.6), neg(ux).map((v) => v * side), 0.5, 0.5, 0, { r: 0.35 });
    put1('stasis', L(side * 5.75, vw + 1.15), uy, 0.95, 2.2, 0, { r: 0.6, m: 0 }) || put1('stasis', L(side * 5.55, vw + 1.15), uy, 0.95, 2.2, 0, { r: 0.6, m: 0 });
    (ex.benches || []).forEach((p, i) => { if (i === 1 || i === 4) small(i === 1 ? 'wsLab' : 'wsDna', p, [0, -0.36, 0]); });
    // round the curved wall, facing the room: fume hoods, analysers, sample stores, workstations, in groups
    curvedRun([['fumehood', 1.6, 0.8, 0.35], ['sequencer', 1.0, 0.7, 0.25], ['sequencer', 1.0, 0.7, 1.4], ['fridge', 0.9, 0.7, 0.2], ['fridge', 0.9, 0.7, 1.2], ['labdesk', 1.6, 0.8, 1.2],
      ['sequencer', 1.0, 0.7, 0.25], ['fumehood', 1.6, 0.8, 1.4], ['labdesk', 1.6, 0.8, 1.2], ['fridge', 0.9, 0.7, 0.2], ['sequencer', 1.0, 0.7, 0.4]], { start: 1.0 })
      .forEach((r) => { if (r.k === 'labdesk') place('chair', ...at(r.c, r.dir, 0.72), neg(r.dir)); });
    // a medical cart by the islands
    [[1, 2.2], [-1, 2.2], [1, -2.2], [-1, -2.2]].some(([a, b]) => !!put1('medcart', at(at(g, ux, a * 3.4), uy, b), ux, 0.65, 0.5, 0, { r: 0.45 }));
  }

  // ---------- the second layer (Designer, Nov 28: "needs another pass of more stuff") ----------
  if (kind === 'dc' || kind === 'sickbay') return;
  // open floor: equipment in clusters where there's room, each kept 0.9 m clear of everything (walkways stay open)
  const floorFill = (list, ok, max, seed) => { const P = IN(1.0), xs = P.map((q) => q[0]), zs = P.map((q) => q[1]), cand = [];
    for (let x = Math.min(...xs); x <= Math.max(...xs); x += 0.6) for (let z = Math.min(...zs); z <= Math.max(...zs); z += 0.6) if (inP(P, x, z) && ok([x, z])) cand.push([x, z]);
    const r = mulberry(seed); for (let i = cand.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [cand[i], cand[j]] = [cand[j], cand[i]]; }
    let n = 0; for (const c of cand) { if (n >= max) break; const [k, w, d] = list[n % list.length], to = nrm(sub([cx, cz], c)), dir = Math.abs(to[0]) + Math.abs(to[1]) > 0 ? to : uy;
      if (put1(k, c, dir, w, d, 0, { r: Math.max(w, d) / 2 + 0.9, m: 0.3 })) n++; } return n; };
  if (kind === 'shield') { const g = ex.g, gv = uv(g);
    floorFill([['partsrack', 1.6, 0.5], ['floorjb', 0.7, 0.7], ['workstand', 0.7, 0.5], ['gascyl', 0.8, 0.4], ['partsrack', 1.6, 0.5], ['floorjb', 0.7, 0.7]],
      (c) => Math.hypot(c[0] - g[0], c[1] - g[1]) > 5.1 && Math.hypot(c[0] - o[0], c[1] - o[1]) > 3.0 && !(Math.abs(uv(c)[0] - gv[0]) < 1.6 && uv(c)[1] < gv[1]), 6, 41);
    // a gantry over the bay: two rails across the ceiling and a hoist trolley on them
    const q = span(gv[1]); if (q) { [-1.4, 1.4].forEach((dv) => strip(MAT.gunDark, L(q[0] + 0.3, gv[1] + dv), L(q[1] - 0.3, gv[1] + dv), 0.16, 0.14, RH - 0.09));
      const tr = L(gv[0] + 2.6, gv[1]); strip(MAT.gun, at(tr, uy, -1.5), at(tr, uy, 1.5), 0.3, 0.12, RH - 0.2); strip(MAT.hazard, at(tr, uy, -0.2), at(tr, uy, 0.2), 0.36, 0.22, RH - 0.34); }
  }
  if (kind === 'lab') floorFill([['labstation', 2.0, 0.9], ['bioscan', 1.75, 2.4], ['medcart', 0.65, 0.5], ['labstation', 2.0, 0.9]], (c) => Math.hypot(c[0] - o[0], c[1] - o[1]) > 3.0, 4, 17);
  // the walls: junction boxes, panels, pipe risers, vents and fire cabinets wherever the wall is bare
  const med = kind === 'lab', pat = med ? ['medpanel', 'dispenser', 'vent', 'extbox', 'medpanel', 'dispenser'] : ['jbox', 'wpanelA', 'riser', 'extbox', 'jbox', 'vent', 'wpanelB', 'riser'];
  { const n = wp.length, E = wp.map((A, i) => { const B = wp[(i + 1) % n]; return [A, B, Math.hypot(B[0] - A[0], B[1] - A[1])]; }), tot = E.reduce((a, q) => a + q[2], 0); let s0 = 0.6, pi = 0, acc = 0, ei = 0;
    for (let s = s0; s < tot - 0.3; s += 1.15) { while (ei < n && acc + E[ei][2] < s) { acc += E[ei][2]; ei++; } if (ei >= n) break; const [A, B, l] = E[ei], t = s - acc;
      if (l > 1.5 && (t < 0.35 || t > l - 0.35)) continue; const e = nrm(sub(B, A)); let nn = [-e[1], e[0]]; const p = at(A, e, t); if (!inP(wp, ...at(p, nn, 0.2))) nn = neg(nn);
      if (Math.hypot(p[0] - o[0], p[1] - o[1]) < 1.2 || !free(at(p, nn, 0.3), 0.32)) continue; const k = pat[pi++ % pat.length]; place(k, p[0], p[1], nn); used.push([...at(p, nn, 0.2), 0.3]); } }
  // overhead: a duct along each long straight wall of the working rooms, under the ceiling
  if (!med && kind !== 'core') wp.forEach((A, i) => { const B = wp[(i + 1) % wp.length], l = Math.hypot(B[0] - A[0], B[1] - A[1]); if (l < 4) return; const e = nrm(sub(B, A)); let nn = [-e[1], e[0]]; if (!inP(wp, ...at(at(A, e, l / 2), nn, 0.3))) nn = neg(nn);
    for (let t = 0.3; t < l - 0.4; t += 0.8) { const a = at(at(A, e, t), nn, 0.32), b = at(at(A, e, Math.min(l - 0.3, t + 0.8)), nn, 0.32); if (Math.hypot((a[0] + b[0]) / 2 - o[0], (a[1] + b[1]) / 2 - o[1]) < 1.4) continue;
      strip(MAT.gun, a, b, 0.4, 0.2, RH - 0.13); strip(MAT.gunDark, a, at(a, e, 0.06), 0.44, 0.24, RH - 0.13); } });
}

// sickbay: a scanner over each biobed, monitor stands by the odd beds, a cart by the stores
function fit3Sickbay(F) {
  const { Lay, W, Wd, place } = F, beds = Lay.items.filter((q) => q.k === 'bed' && typeof q.n === 'number'), sides = Lay.items.filter((q) => q.k === 'bedside');
  beds.forEach((b, i) => { const f = b.f, c = [b.c[0] - f[0] * 0.25, b.c[1] - f[1] * 0.25]; place('bedscan', ...W(c), Wd(f), 0);
    if (b.n % 2 === 0) return; const perp = [-f[1], f[0]], bs = sides[i], s = bs ? Math.sign((bs.c[0] - b.c[0]) * perp[0] + (bs.c[1] - b.c[1]) * perp[1]) : 1;
    const p = W([b.c[0] - perp[0] * s * 0.8 + f[0] * 0.1, b.c[1] - perp[1] * s * 0.8 + f[1] * 0.1]); place('monstand', p[0], p[1], Wd(f)); kitObs(D3, p[0], p[1], 0.22); });
  [[[59.72, -5.2], [1, 0]]].forEach(([c, f]) => { const p = W(c); place('medcart', p[0], p[1], Wd(f)); kitObs(D3, p[0], p[1], 0.38); });
}
