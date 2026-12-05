// USS Santa Fe · cic.js
// The combat information center: Deck 7, forward of the Lift 2 lobby, m 112.2-124. Designer (Nov 28): a tactical table at its
// heart, dark with red tactical light, the planned room. Laid out by shipCICLayout (shipgeo.js), so the deck-plan page and
// the checks agree: the table, six consoles on a ring round it (their operators stand on the table's side, as crew.js puts
// them), three wall stations a side under wall displays, the big display on the forward wall. It belongs to main
// engineering's group and light (eng.js: same deck, built and lit with it; its light space is 'C').
// Rebuilt for the visual pass, part 6 (Designer, Nov 30: "focus on displays ... a rich ship full of stuff"):
//   - One tactical picture, shown everywhere (cicTracks): the convoy she is escorting, the station, passing traffic, the
//     unknowns out on the edge; hostile only at red alert or in the ship's own combat drill (sim.drill), when they close.
//   - Displays: one image for everything that changes only with the ship's condition (cicPaint: the forward summary, the
//     force and threat boards, four wall displays, the six ring consoles, desks, name strips, the watch and status boards
//     aft, two glass plot boards, a chart, rack fronts), moved in the shader (ckMark / ckAnim); and one small live image
//     drawn a few times a second (cicLive: the plot on the table and on the forward display, the track table, torpedoes
//     and beams, a ticker).
//   - The room (cicBuild): the table with the picture standing over it in light (range rings under a dome, own ship, every
//     track at its bearing and range, moving), a gantry hung over that, ring consoles with a tilted head, wall stations
//     built up the wall to their displays, the forward wall filled, boards and racks aft, a chart table, an arms locker,
//     two edge-lit glass boards written on from behind, a compass let into the deck, ribs and beams.
// The fit-out is one mesh per material (lounge.js's builder, engfit.js's frames). Needs lounge.js, engdisp.js, engfit.js.
// Files share one global scope and load in order (see index.html).
'use strict';

const CIC = { faces: [], built: false, scale: 1, sig: '', last: -9, A: null, L: null, R: null, b: null, mats: null, holo: null, k2: 1 };
const CICM = {
  floor: (() => { const m = engDeckPlate(); m.color.setHex(0x5c5c5c); m.roughness = 0.4; m.metalness = 0.2; m.envMapIntensity = 0.45; return m; })(), // darker, less glossy (it reflects engineering's snapshot)
  ceil: new THREE.MeshStandardMaterial({ color: 0x1d1f22, roughness: 0.85, metalness: 0.3, envMapIntensity: 0.2 }),
  red: new THREE.MeshBasicMaterial({ color: 0xd8463a, toneMapped: false }),
  redDim: new THREE.MeshBasicMaterial({ color: 0x6a1a14, toneMapped: false }),
};
const QR = '#E0483A', QA = '#F29A3C', QT = '#F2C88F', QO = '#C9683A', QB = '#6FB4FF', QG = '#8DBF84', QH = '#FF4A3A', QK = '#060304', QSL = '#1a0c0b';
const CIC_KC = { f: QB, n: QA, u: QT, h: QH }, CIC_KN = { f: 'FRIEND', n: 'NEUTRAL', u: 'UNKNOWN', h: 'HOSTILE' };

// ---------- the tactical picture ----------
// [track number, name, class, kind (f friend, n neutral, u unknown), bearing from the bow in degrees, range in thousands of km]
const CIC_TRK = [['4101', 'HALDEN REACH', 'FREIGHTER', 'f', 176, 7.0], ['4102', 'TALLOW STAR', 'FREIGHTER', 'f', 185, 9.4], ['4103', 'OSTRANDER', 'FREIGHTER', 'f', 170, 11.8], ['4104', 'PELL’S PROMISE', 'TANKER', 'f', 189, 14.2],
  ['4110', 'MERIDIAN STATION', 'STATION', 'f', 292, 150], ['4117', 'SURVEY DRONE 12', 'DRONE', 'n', 48, 96], ['4121', 'ORE HAULER', 'MERCHANT', 'n', 247, 410],
  ['4130', 'UNKNOWN', 'UNIDENTIFIED', 'u', 22, 520], ['4131', 'UNKNOWN', 'UNIDENTIFIED', 'u', 351, 600], ['4132', 'UNKNOWN', 'UNIDENTIFIED', 'u', 38, 640]];
const CIC_SCALES = [60, 240, 720]; // the plot's outer ring, thousands of km (the table's "Range scale")
const cicLevel = () => (sim.drill.on || state.alert === 'red' ? 2 : state.alert === 'yellow' ? 1 : 0); // 0 quiet, 1 unknowns watched, 2 unknowns hostile
// every track now: at warp only the convoy keeps company; the station is in the first system only; two of the unknowns are
// held only above green; in a drill the three close from where they were found
function cicTracks(t) {
  const L = cicLevel(), warp = state.speed === 'warp', sc = CIC_SCALES[CIC.scale], out = [];
  CIC_TRK.forEach(([id, n, cls, k, b, r], i) => { if ((warp && i > 3) || (k === 'u' && L === 0 && i > 7) || (i === 4 && state.cur !== 0)) return;
    let kind = k, name = n, c2 = cls, rng = r * (1 + 0.03 * Math.sin(t * 0.05 + i)); const brg = ((b + 4 * Math.sin(t * 0.031 + i * 1.7)) % 360 + 360) % 360;
    if (k === 'u' && L === 2) { kind = 'h'; c2 = 'RAIDER'; name = (sim.drill.on ? 'SIM RAIDER ' : 'HOSTILE ') + (i - 6); if (sim.drill.on) rng = 70 + (r - 70) * Math.max(0.1, sim.drill.t / SIM.drill.time); }
    const a = brg * Math.PI / 180; out.push({ id, n: name, cls: c2, k: kind, brg, rng, q: Math.min(1.05, rng / sc), off: rng > sc * 1.05, ca: Math.cos(a), sa: Math.sin(a), i }); });
  return out;
}
const cicCount = (T) => { const c = { f: 0, n: 0, u: 0, h: 0, all: T.length }; T.forEach((q) => c[q.k]++); return c; };
const cicPosture = () => ['WEAPONS SAFE', 'WEAPONS TIGHT', 'WEAPONS FREE'][state.alert === 'red' ? 2 : state.alert === 'yellow' ? 1 : 0];
const cicKm = (r) => (Math.round(r * 10) * 100).toLocaleString('en-US'); // thousands of km, as a figure in km

// ---------- the images ----------
// the condition image's cells [w, h] (design pixels; packed into a sheet 2048 wide; drawn at CIC.k2 times that)
const CIC_SZ = { MAIN: [1440, 380], F1: [608, 340], F2: [608, 340], G1: [520, 316], G2: [520, 316], CHART: [450, 300], A1: [608, 288], A2: [608, 288], W1: [480, 228], W3: [480, 228], W4: [480, 228], W6: [480, 228],
  R0: [456, 192], R1: [456, 192], R2: [456, 192], R3: [456, 192], R4: [456, 192], R5: [456, 192], RACK: [128, 320], D0: [456, 100], D1: [456, 100], D2: [456, 100], DOOR: [420, 60], GS: [1024, 40],
  H0: [372, 48], H1: [372, 48], H2: [372, 48], H3: [372, 48], H4: [372, 48], H5: [372, 48], ARMS: [296, 44], N0: [228, 30], N1: [228, 30], N2: [228, 30], N3: [228, 30], N4: [228, 30], N5: [228, 30], B0: [80, 40], B1: [80, 40], B2: [80, 40], B3: [80, 40] };
const CIC_CELLS = {}; let CIC_H = 0;
{ let x = 0, y = 0, rh = 0; Object.keys(CIC_SZ).sort((a, b) => CIC_SZ[b][1] - CIC_SZ[a][1] || CIC_SZ[b][0] - CIC_SZ[a][0]).forEach((k) => { const [w, h] = CIC_SZ[k]; if (x + w > 2048) { x = 0; y += rh + 4; rh = 0; } CIC_CELLS[k] = [x, y, w, h]; x += w + 4; rh = Math.max(rh, h); }); CIC_H = y + rh; }
const CIC_UV = (k, x0, x1) => { const [x, y, w, h] = CIC_CELLS[k], p = 1; return [(x + (x0 || 0) * w + p) / 2048, 1 - (y + h - p) / CIC_H, (x + (x1 === undefined ? 1 : x1) * w - p) / 2048, 1 - (y + p) / CIC_H]; };
// the live image's panels [x, y, w, h] on 1024 x 1024
const CIC_LV = { PLOT: [0, 0, 1024, 634], LW: [0, 640, 512, 243], LT: [512, 640, 512, 243], T1: [0, 888, 512, 136], T2: [512, 888, 512, 136] };
const CIC_LUV = (k) => { const [x, y, w, h] = CIC_LV[k], p = 1.5; return [(x + p) / 1024, 1 - (y + h - p) / 1024, (x + w - p) / 1024, 1 - (y + p) / 1024]; };
const CIC_RING = [['TACTICAL OFFICER', 'tao'], ['TRACK SUPERVISOR', 'tracks'], ['WEAPONS', 'weapons'], ['SENSORS', 'sensors'], ['ELECTRONIC WARFARE', 'ew'], ['SHIP CONTROL', 'shipctl']];
const CIC_WALL = [['LONG-RANGE SENSORS', 'lrs', 'W1'], ['TRACK TABLE', 'ident', 'LT'], ['SIGNALS', 'signals', 'W3'], ['BEAM DIRECTORS', 'beams', 'W4'], ['TORPEDO CONTROL', 'torps', 'LW'], ['DEFENCE', 'shields', 'W6']]; // port forward to aft, then starboard

function cicPaint() {
  const g = CIC.A.g, sc = CIC.k2, marks = [], pen = engPen(g, marks, sc), { tx, num, tab, cell, plan, side } = pen, C = CIC_CELLS, T = cicTracks(elapsed), n = cicCount(T), L = cicLevel(), red = state.alert === 'red', yel = state.alert === 'yellow', warp = state.speed === 'warp', imp = state.speed === 'impulse';
  const condC = red ? QH : yel ? QT : QG, cond = red ? 'RED' : yel ? 'YELLOW' : 'GREEN', bar = (x, y, w, h, f, c) => { g.fillStyle = QSL; g.fillRect(x, y, w, h); g.fillStyle = c || QA; g.fillRect(x, y, Math.max(0, Math.min(1, f)) * w, h); };
  g.setTransform(sc, 0, 0, sc, 0, 0); g.globalAlpha = 1; g.fillStyle = QK; g.fillRect(0, 0, 2048, CIC_H);
  // a display's frame: red blocks down its left, a title bar, a foot; returns the box inside it
  const frame = (w, h, title, code, c) => { g.font = `700 21px ${DISP}`; const c0 = c || QR, tw = Math.min(0.55 * w, 76 + g.measureText(title).width); g.fillStyle = QK; g.fillRect(0, 0, w, h); g.fillStyle = c0; g.beginPath(); g.moveTo(6, 62); g.lineTo(6, 30); g.arcTo(6, 6, 30, 6, 24); g.lineTo(6 + tw, 6); g.lineTo(6 + tw, 32); g.lineTo(60, 32); g.arcTo(44, 32, 44, 48, 16); g.lineTo(44, 62); g.closePath(); g.fill(); tx(title, 66, 20, 21, QK, 'left', 700);
    g.fillStyle = QO; g.fillRect(12 + tw, 6, 0.16 * w, 26); tx(code, 18 + tw, 20, 17, QK, 'left', 700); g.fillStyle = QA; g.fillRect(18 + tw + 0.16 * w, 6, w - 24 - tw - 0.16 * w, 26);
    let yy = 66; [0.2, 0.3, 0.14, 0.36].forEach((f, i) => { const bh = f * (h - 104); g.fillStyle = [QO, QA, QT, QR][i]; g.fillRect(6, yy, 38, bh - 4); num(String(17 + i * 19), 41, yy + bh - 12, 9, QK, 'right'); yy += bh; });
    g.fillStyle = c0; g.beginPath(); g.moveTo(6, yy); g.lineTo(44, yy); g.lineTo(44, h - 26); g.arcTo(44, h - 20, 50, h - 20, 6); g.lineTo(0.45 * w, h - 20); g.lineTo(0.45 * w, h - 6); g.lineTo(22, h - 6); g.arcTo(6, h - 6, 6, h - 22, 16); g.closePath(); g.fill();
    return { x: 56, y: 40, w: w - 64, h: h - 66, bx: 18 + tw + 0.16 * w, bw: w - 24 - tw - 0.16 * w }; };
  const head = (t, x, y, w, c) => { g.fillStyle = c || QO; g.fillRect(x, y, w, 16); tx(t, x + 5, y + 9, 12, QK, 'left', 700); }, rule = (x, y, w) => { g.fillStyle = 'rgba(224,72,58,0.3)'; g.fillRect(x, y, w, 1); };
  const rows = (list, x, y, w, dy, sz) => list.forEach(([l, q, c], i) => { tx(l, x, y + i * dy + 8, sz || 12, QA); num(q, x + w, y + i * dy + 9, (sz || 12) + 3, c || QT, 'right'); rule(x, y + i * dy + dy - 4, w); });
  const sym = (k, x, y, s) => { g.strokeStyle = g.fillStyle = CIC_KC[k]; g.lineWidth = 2; if (k === 'f') { g.beginPath(); g.arc(x, y, s, 0, 7); g.stroke(); } else if (k === 'n') g.strokeRect(x - s, y - s, 2 * s, 2 * s); else if (k === 'h') { g.beginPath(); g.moveTo(x, y - s * 1.2); g.lineTo(x + s * 1.2, y); g.lineTo(x, y + s * 1.2); g.lineTo(x - s * 1.2, y); g.closePath(); g.fill(); } else { g.beginPath(); g.moveTo(x - s, y + s); g.lineTo(x - s, y - s); g.lineTo(x + s, y - s); g.lineTo(x + s, y + s); g.stroke(); } g.lineWidth = 1; };

  // ---- the forward display: the sector, the live plot and track table (their windows are left dark), the count, the posture ----
  cell(C.MAIN, (w, h, mk) => { const A = frame(w, h, 'TACTICAL SUMMARY', 'CIC-00', red ? QH : QR); mk(A.bx, 6, A.bw, 26, 'sweep');
    head('SECTOR', A.x, A.y + 4, 270); const S = [[0.2, 0.3], [0.78, 0.2], [0.34, 0.82], [0.86, 0.74]].map(([a, b]) => [A.x + 10 + a * 250, A.y + 34 + b * 210]);
    g.strokeStyle = 'rgba(242,154,60,0.3)'; [[0, 1], [0, 2], [1, 3], [2, 3], [1, 2]].forEach(([a, b]) => { g.beginPath(); g.moveTo(S[a][0], S[a][1]); g.lineTo(S[b][0], S[b][1]); g.stroke(); });
    g.strokeStyle = QB; g.lineWidth = 2; g.setLineDash([7, 5]); g.beginPath(); g.moveTo(S[state.cur][0], S[state.cur][1]); g.lineTo(S[state.dest][0], S[state.dest][1]); g.stroke(); g.setLineDash([]); g.lineWidth = 1;
    SYSTEMS.forEach((s, i) => { const on = i === state.cur; g.fillStyle = on ? QT : i === state.dest ? QB : QO; g.beginPath(); g.arc(S[i][0], S[i][1], on ? 8 : 5, 0, 7); g.fill(); if (on) { g.strokeStyle = QT; g.beginPath(); g.arc(S[i][0], S[i][1], 15, 0, 7); g.stroke(); mk(S[i][0] - 17, S[i][1] - 17, 34, 34, 'pulse', 0); } tx(s.star.toUpperCase(), S[i][0], S[i][1] + (S[i][1] > A.y + 150 ? -18 : 20), 12, on ? QT : QA, 'center', 700); });
    tx(warp ? 'AT WARP FOR ' + sysDest().star.toUpperCase() : 'IN THE ' + sysCur().star.toUpperCase() + ' SYSTEM', A.x, A.y + A.h - 22, 13, QT, 'left', 700); tx('NEXT: ' + sysDest().star.toUpperCase(), A.x, A.y + A.h - 6, 11, QA);
    // the windows (the live plot and track table are laid over them)
    [[344, 48, 484, 300, 'LOCAL PLOT'], [840, 48, 290, 138, 'TRACK TABLE']].forEach(([x, y, ww, hh, t]) => { g.strokeStyle = QO; g.strokeRect(x - 2.5, y - 2.5, ww + 5, hh + 5); tx(t, x + 6, y + 12, 11, QO); });
    // the count
    [['TRACKED', n.all, QT], ['FRIEND', n.f, QB], ['NEUTRAL', n.n, QA], ['UNKNOWN', n.u, QT], ['HOSTILE', n.h, n.h ? QH : QO]].forEach(([l, q, c], i) => { const x = 840 + i * 58; g.fillStyle = QSL; g.fillRect(x, 198, 54, 106); g.fillStyle = c; g.fillRect(x, 198, 54, 5); num(String(q), x + 27, 246, 40, c, 'center'); tx(l, x + 27, 292, 10, QA, 'center', 700); if (l === 'HOSTILE' && q) mk(x, 198, 54, 106, 'blink', 0); });
    tx(warp ? 'LOCAL PLOT HELD AT WARP · CONVOY IN COMPANY' : 'RANGE SCALE AT THE TABLE', 840, 322, 11, QA); for (let i = 0; i < 20; i++) { g.fillStyle = i % 5 === 2 ? QT : [QR, QO, QA][i % 3]; g.fillRect(840 + i * 14.6, 334, 11, 12); } mk(840, 334, 290, 12, 'sweep');
    // the posture
    const rx = 1146, rw = A.x + A.w - rx; head('POSTURE', rx, A.y + 4, rw, red ? QH : QO);
    rows([['CONDITION', cond, condC], ['WEAPONS', cicPosture().slice(8), red ? QH : QT], ['SHIELDS', sim.shields.up > 0.5 ? 'RAISED' : 'DOWN', sim.shields.up > 0.5 ? QB : QT], ['EMISSIONS', state.scanning ? 'ACTIVE SWEEP' : 'PASSIVE'], ['SPEED', warp ? 'WARP 6' : imp ? 'IMPULSE' : 'ALL STOP'], ['THREAT AXIS', L ? '022' : 'NONE', L === 2 ? QH : QT], ['TORPEDOES', String(torpsLeft())]], rx, A.y + 28, rw, 31, 12);
    tab(rx, A.y + A.h - 62, rw, 34, n.h ? QH : L ? QT : QO, true, true); tx(n.h ? n.h + ' HOSTILE · ' + cicPosture() : L ? 'UNKNOWNS UNDER WATCH' : 'NO HOSTILE TRACKS', rx + 16, A.y + A.h - 44, 16, QK, 'left', 700); if (n.h) mk(rx, A.y + A.h - 62, rw, 34, 'blink', 0);
    tx(sim.drill.on ? 'COMBAT DRILL · ALL HOSTILE TRACKS SIMULATED' : 'U.S.S. SANTA FE · EV-0408', rx, A.y + A.h - 14, 11, sim.drill.on ? QH : QA); });

  // ---- force status: the convoy, ship by ship ----
  cell(C.F1, (w, h, mk) => { const A = frame(w, h, 'FORCE STATUS', 'ESCORT', QR); mk(A.bx, 6, A.bw, 26, 'sweep'); head('TRACK', A.x, A.y + 4, 56); head('SHIP', A.x + 60, A.y + 4, 200); head('CLASS', A.x + 264, A.y + 4, 96); head('STATION', A.x + 364, A.y + 4, A.w - 364);
    T.filter((q) => q.k === 'f').forEach((q, i) => { const y = A.y + 26 + i * 33; g.fillStyle = i % 2 ? 'rgba(224,72,58,0.06)' : 'rgba(224,72,58,0.13)'; g.fillRect(A.x, y, A.w, 29); tab(A.x, y + 3, 54, 23, QB, true, false); num(q.id, A.x + 49, y + 15, 13, QK, 'right'); tx(q.n, A.x + 64, y + 15, 15, QT, 'left', 700); tx(q.cls, A.x + 268, y + 15, 12, QA);
      tab(A.x + 364, y + 4, A.w - 364, 21, q.cls === 'STATION' ? QA : QG, false, true); tx(q.cls === 'STATION' ? 'BEARING ' + String(Math.round(q.brg)).padStart(3, '0') : warp ? 'AT WARP IN COMPANY' : 'IN STATION ASTERN', A.x + 370, y + 15, 11, QK, 'left', 700); });
    tx('ORDERS', A.x, A.y + A.h - 58, 12, QA, 'left', 700); tx('ESCORT THE CONVOY THROUGH THE SECTOR. SCREEN AHEAD OF IT.', A.x, A.y + A.h - 40, 14, QT); tx(warp ? 'THE CONVOY HOLDS FORMATION AT WARP' : 'FOUR SHIPS FORMED UP ASTERN, 7,000 TO 14,000 KM', A.x, A.y + A.h - 22, 12, QA); });

  // ---- the threat board ----
  cell(C.F2, (w, h, mk) => { const A = frame(w, h, 'THREAT BOARD', 'TAO', L === 2 ? QH : QR); mk(A.bx, 6, A.bw, 26, 'sweep'); const lv = ['LOW', 'GUARDED', 'HIGH'][L], lc = [QG, QT, QH][L];
    g.fillStyle = QSL; g.fillRect(A.x, A.y + 4, 200, 112); g.fillStyle = lc; g.fillRect(A.x, A.y + 4, 200, 6); tx('THREAT', A.x + 10, A.y + 26, 13, QA, 'left', 700); tx(lv, A.x + 100, A.y + 74, 44, lc, 'center', 700); if (L === 2) mk(A.x, A.y + 4, 200, 112, 'blink', 0);
    rows([['POSTURE', cicPosture().slice(8), red ? QH : QT], ['RULES', 'RETURN FIRE ONLY'], ['SHIELDS', sim.shields.up > 0.5 ? 'RAISED' : 'DOWN', sim.shields.up > 0.5 ? QB : QT], ['TORPEDOES', torpsLeft() + ' OF ' + SIM.torp.perBay * 2]], A.x + 216, A.y + 6, A.w - 216, 27, 12);
    const bad = T.filter((q) => q.k === 'h' || q.k === 'u'); head('TRACK', A.x, A.y + 128, 56); head('HELD AS', A.x + 60, A.y + 128, 150); head('BEARING', A.x + 214, A.y + 128, 90); head('RANGE', A.x + 308, A.y + 128, 110); head('ACTION', A.x + 422, A.y + 128, A.w - 422);
    bad.forEach((q, i) => { const y = A.y + 150 + i * 30; tab(A.x, y + 2, 54, 22, CIC_KC[q.k], true, false); num(q.id, A.x + 49, y + 13, 13, QK, 'right'); tx(q.n, A.x + 64, y + 13, 14, CIC_KC[q.k], 'left', 700); num(String(Math.round(q.brg / 5) * 5).padStart(3, '0'), A.x + 300, y + 13, 14, QT, 'right'); tx(q.k === 'h' ? 'CLOSING' : 'BEYOND 500,000 KM', A.x + 312, y + 13, 11, QA);
      tab(A.x + 422, y + 3, A.w - 422, 20, q.k === 'h' ? QH : QT, false, true); tx(q.k === 'h' ? 'RETURN FIRE' : 'WATCH · HAIL', A.x + 428, y + 13, 11, QK, 'left', 700); if (q.k === 'h') mk(A.x, y + 2, 54, 22, 'blink', i / 3); });
    if (!bad.length) tx('NO UNKNOWN OR HOSTILE TRACKS HELD', A.x + A.w / 2, A.y + 196, 16, QA, 'center', 700);
    if (sim.drill.on) { tab(A.x, A.y + A.h - 30, A.w, 24, QH, true, true); tx('COMBAT DRILL IN PROGRESS · SIMULATED FIRE · ' + sim.drill.hits + ' HITS', A.x + 14, A.y + A.h - 17, 13, QK, 'left', 700); mk(A.x, A.y + A.h - 30, A.w, 24, 'blink', 0); } else tx('THREAT AXIS ' + (L ? '022, FINE ON THE STARBOARD BOW' : 'NOT SET'), A.x, A.y + A.h - 14, 12, QA); });

  // ---- the wall displays that are not live ----
  cell(C.W1, (w, h, mk) => { const A = frame(w, h, 'LONG-RANGE SENSORS', 'LRS', QR), cx = A.x + 100, cy = A.y + A.h - 14; g.strokeStyle = 'rgba(242,154,60,0.5)'; [40, 70, 100].forEach((r) => { g.beginPath(); g.arc(cx, cy, r, Math.PI, 2 * Math.PI); g.stroke(); }); for (let a = 0; a <= 6; a++) { g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(Math.PI + a * Math.PI / 6) * 100, cy + Math.sin(Math.PI + a * Math.PI / 6) * 100); g.stroke(); }
    T.forEach((q) => { const r = Math.min(100, 18 + 82 * Math.min(1, q.rng / 720)), a = (q.brg > 180 ? q.brg - 360 : q.brg) * Math.PI / 180; if (Math.abs(a) > Math.PI / 2) return; sym(q.k, cx + Math.sin(a) * r, cy - Math.cos(a) * r, 4); }); mk(cx - 100, cy - 100, 200, 100, 'pulse', 0); tx('FORWARD ARC · TO 720,000 KM', cx - 100, A.y + 10, 11, QA);
    rows([['MODE', state.scanning ? 'ACTIVE' : 'PASSIVE', state.scanning ? QB : QT], ['POWER', sim.alloc.sensors + '%'], ['ARRAYS', '4 OF 4'], ['HELD', n.all + ' TRACKS']], A.x + 218, A.y + 6, A.w - 218, 27, 12); for (let i = 0; i < 22; i++) { const f = 0.25 + 0.75 * Math.abs(Math.sin(i * 0.9) * Math.cos(i * 0.31)); g.fillStyle = i % 6 === 1 ? QT : [QR, QO, QA][i % 3]; g.fillRect(A.x + 218 + i * 8.6, A.y + A.h - 4 - 34 * f, 6, 34 * f); } mk(A.x + 218, A.y + A.h - 40, 190, 38, 'sweep'); });
  cell(C.W3, (w, h, mk) => { const A = frame(w, h, 'SIGNALS', 'COMMS', QR), M = state.comms.slice(-3); head('CHANNEL', A.x, A.y + 4, 130); head('LAST TRAFFIC', A.x + 134, A.y + 4, A.w - 134);
    M.forEach((m, i) => { const y = A.y + 26 + i * 34; tab(A.x, y, 130, 28, [QB, QA, QT][i % 3], true, false); let fs = 13; g.font = `700 ${fs}px ${DISP}`; while (fs > 9 && g.measureText(m.who.toUpperCase()).width > 114) { fs--; g.font = `700 ${fs}px ${DISP}`; } tx(m.who.toUpperCase(), A.x + 124, y + 15, fs, QK, 'right', 700);
      let s = m.text.toUpperCase(); g.font = `600 12px ${DISP}`; while (s.length > 8 && g.measureText(s).width > A.w - 146) s = s.slice(0, -4) + '…'; tx(s, A.x + 140, y + 15, 12, QT); if (i === M.length - 1) mk(A.x, y, 130, 28, 'pulse', 0); });
    [['BRIDGE', 1], ['ENGINEERING', 1], ['DAMAGE CONTROL', 1], ['CONVOY NET', warp ? 0.6 : 1]].forEach(([l, f], i) => { const x = A.x + i * (A.w / 4); tx(l, x, A.y + A.h - 22, 10, QA, 'left', 700); bar(x, A.y + A.h - 12, A.w / 4 - 8, 8, f, QG); }); });
  cell(C.W4, (w, h, mk) => { const A = frame(w, h, 'BEAM DIRECTORS', 'BM', QR), SA = { x: A.x, y: A.y + 2, w: 240, h: 96 }, S = side(SA, QA, 1.5); g.strokeStyle = red ? QH : QO; g.lineWidth = 2; [[-1, 'dorsal'], [1, 'ventral']].forEach(([s]) => { g.beginPath(); g.ellipse(S.X(96), S.Y(15), 112, 54, 0, s < 0 ? Math.PI * 1.08 : Math.PI * 0.08, s < 0 ? Math.PI * 1.92 : Math.PI * 0.92); g.stroke(); }); g.lineWidth = 1; if (red) mk(SA.x, SA.y, SA.w, SA.h, 'pulse', 0);
    [['DORSAL ARRAY', 'dorsal'], ['VENTRAL ARRAY', 'ventral']].forEach(([l, id], i) => { const y = A.y + 104 + i * 28, f = beamStrength(id); tx(l, A.x, y + 9, 12, QA); bar(A.x + 110, y + 2, 90, 14, f, f < 0.5 ? QH : QA); num(Math.round(f * 100) + '%', A.x + 240, y + 9, 13, QT, 'right'); });
    rows([['STATE', red ? 'FREE' : yel ? 'READY' : 'SAFE', red ? QH : QT], ['POWER', sim.alloc.weapons + '%'], ['DIRECTORS', '2 OF 2'], ['TARGET', n.h ? T.find((q) => q.k === 'h').id : 'NONE', n.h ? QH : QT]], A.x + 258, A.y + 6, A.w - 258, 27, 12); for (let i = 0; i < 9; i++) { g.fillStyle = [QR, QO, QA, QT][i % 4]; g.fillRect(A.x + 258 + i * 17, A.y + A.h - 16, 14, 12); } mk(A.x + 258, A.y + A.h - 16, 153, 12, 'sweep'); });
  cell(C.W6, (w, h, mk) => { const A = frame(w, h, 'DEFENCE', 'SHLD', QR), PA = { x: A.x, y: A.y + 14, w: 230, h: 120 }, Pp = plan(PA, QA, 1.5), up = sim.shields.up > 0.5; [['fwd', 0.75], ['port', 0.25], ['stbd', 1.25], ['aft', 1.75]].forEach(([id, a]) => { const q = sim.shields.arc[id] / 100; g.strokeStyle = q < 0.3 ? QH : up ? QB : QO; g.lineWidth = up ? 4 : 2; g.beginPath(); g.ellipse(Pp.X(100), Pp.Z(0), 112, 62, 0, a * Math.PI + 0.07, (a + 0.5) * Math.PI - 0.07); g.stroke(); }); g.lineWidth = 1; if (up) mk(PA.x, PA.y - 8, PA.w, PA.h + 16, 'pulse', 0);
    ARCS.forEach((a, i) => { const y = A.y + 6 + i * 27, q = sim.shields.arc[a]; tx(ARC_NAMES[a].toUpperCase(), A.x + 250, y + 9, 12, QA); bar(A.x + 330, y + 2, A.w - 380, 14, q / 100, q < 30 ? QH : up ? QB : QO); num(Math.round(q / 10) * 10 + '%', A.x + A.w, y + 9, 13, QT, 'right'); });
    tab(A.x + 250, A.y + A.h - 34, A.w - 250, 26, up ? QB : QO, true, true); tx(up ? 'SHIELDS RAISED' : 'SHIELDS DOWN · RAISED AT YELLOW', A.x + 264, A.y + A.h - 20, 13, QK, 'left', 700); });

  // ---- the ring's six consoles: a touch layout each, with what its officer watches ----
  CIC_RING.forEach(([name, id], i) => cell(C['R' + i], (w, h, mk) => { g.fillStyle = QK; g.fillRect(0, 0, w, h); const c0 = [QR, QA, QH, QT, QO, QA][i]; tab(6, 6, 190, 22, c0, true, false); tx(name, 188, 18, 14, QK, 'right', 700); g.fillStyle = QO; g.fillRect(200, 6, w - 206, 22); mk(200, 6, w - 206, 22, 'sweep');
    const keys = [['CONDITION', 'POSTURE', 'DRILL', 'BRIDGE', 'LOG', 'ALL NETS'], ['NEW', 'DROP', 'IDENT', 'MERGE', 'HOOK', 'HISTORY'], ['BAY 1', 'BAY 2', 'BEAMS', 'SAFE', 'TIGHT', 'FREE'], ['PASSIVE', 'ACTIVE', 'FOCUS', 'ARC', 'GAIN', 'RECORD'], ['LISTEN', 'JAM', 'DECOY', 'BAND', 'MASK', 'LOG'], ['HELM', 'SPEED', 'COURSE', 'CONVOY', 'LIFTS', 'BRIDGE']][i];
    const lit = [red ? 0 : -1, 2, red ? 5 : yel ? 4 : 3, state.scanning ? 1 : 0, 0, 5][i], lit2 = i === 0 && sim.drill.on ? 2 : -1;
    keys.forEach((t, k) => { const x = 8 + (k % 3) * 76, y = 38 + Math.floor(k / 3) * 36, on = k === lit || k === lit2; tab(x, y, 70, 30, on ? (i === 2 && k === 5 ? QH : QB) : [QR, QO, QA, QT][(k + i) % 4], k % 3 === 0, k % 3 === 2); tx(t, x + 64, y + 21, 11, QK, 'right', 700); if (on) mk(x, y, 70, 30, 'pulse', 0); });
    const rx = 244, rw = w - rx - 10, R = [[['CONDITION', cond, condC], ['POSTURE', cicPosture().slice(8), red ? QH : QT], ['TRACKS', String(n.all)], ['HOSTILE', String(n.h), n.h ? QH : QT]], [['FRIEND', String(n.f), QB], ['NEUTRAL', String(n.n), QA], ['UNKNOWN', String(n.u)], ['HOSTILE', String(n.h), n.h ? QH : QT]],
      [['TORPEDOES', String(torpsLeft())], ['BAYS READY', sim.bays.filter((q) => q.ready).length + ' OF 2'], ['BEAMS', red ? 'FREE' : 'SAFE', red ? QH : QT], ['TARGET', n.h ? T.find((q) => q.k === 'h').id : 'NONE']], [['MODE', state.scanning ? 'ACTIVE' : 'PASSIVE'], ['POWER', sim.alloc.sensors + '%'], ['HELD', String(n.all)], ['FAINT', L ? '0' : '2']],
      [['EMISSIONS', state.scanning ? 'RADIATING' : 'QUIET'], ['JAMMING', red ? 'READY' : 'OFF'], ['DECOYS', '4'], ['INTERCEPTS', L ? '3' : '0', L ? QT : QA]], [['SPEED', warp ? 'WARP 6' : imp ? 'IMPULSE' : 'ALL STOP'], ['HEADING', (warp ? sysDest() : sysCur()).heading.toUpperCase()], ['CONN', 'BRIDGE'], ['CONVOY', warp ? 'IN COMPANY' : 'ASTERN']]][i];
    rows(R, rx, 36, rw, 27, 11); for (let k = 0; k < 15; k++) { g.fillStyle = k % 4 === 1 ? QT : [QR, QO, QA][k % 3]; g.fillRect(8 + k * 15.2, 112, 12, 12); } mk(8, 112, 228, 12, 'sweep');
    g.strokeStyle = c0; g.lineWidth = 2; g.beginPath(); for (let x = 0; x <= 228; x += 4) { const y = 158 + Math.sin(x * 0.09 + i) * 12 * Math.cos(x * 0.021 + i * 2); if (x) g.lineTo(8 + x, y); else g.moveTo(8 + x, y); } g.stroke(); g.lineWidth = 1; mk(8, 140, 228, 40, 'sweep'); tx(['COMMAND', 'TRACKING', 'FIRE CONTROL', 'ARRAYS', 'EMISSIONS', 'SHIP'][i], rx, h - 22, 12, c0, 'left', 700); num('C' + (i + 1), w - 10, h - 22, 13, QA, 'right'); }));
  // the wall stations' desks, the name strips
  [0, 1, 2].forEach((i) => cell(C['D' + i], (w, h, mk) => { g.fillStyle = QK; g.fillRect(0, 0, w, h); for (let k = 0; k < 10; k++) { const x = 6 + (k % 5) * 62, y = 6 + Math.floor(k / 5) * 46; tab(x, y, 57, 40, (k + i) % 6 === 2 ? QB : [QR, QO, QA, QT][(k * 3 + i) % 4], k % 5 === 0, k % 5 === 4); num(String(10 + ((k * 7 + i * 3) % 89)), x + 51, y + 29, 12, QK, 'right'); }
    g.strokeStyle = [QH, QA, QT][i]; g.lineWidth = 2; g.beginPath(); for (let x = 0; x <= 130; x += 4) { const y = 50 + Math.sin(x * 0.12 + i * 2) * 26 * Math.cos(x * 0.03); if (x) g.lineTo(320 + x, y); else g.moveTo(320 + x, y); } g.stroke(); g.lineWidth = 1; mk(320, 8, 130, 84, 'sweep'); }));
  CIC_WALL.forEach(([name], i) => cell(C['H' + i], (w, h) => { g.fillStyle = QK; g.fillRect(0, 0, w, h); tab(4, 6, 66, h - 12, QR, true, false); num('W' + (i + 1), 62, h / 2 + 1, 16, QK, 'right'); let fs = 26; g.font = `700 ${fs}px ${DISP}`; while (fs > 12 && g.measureText(name).width > w - 110) { fs--; g.font = `700 ${fs}px ${DISP}`; } tx(name, 80, h / 2 + 1, fs, QT, 'left', 700); g.fillStyle = QA; g.fillRect(w - 22, 8, 7, h - 16); g.fillStyle = QR; g.fillRect(w - 11, 8, 7, h - 16); }));
  CIC_RING.forEach(([name], i) => cell(C['N' + i], (w, h) => { g.fillStyle = QK; g.fillRect(0, 0, w, h); tab(3, 4, 34, h - 8, QR, true, false); num('C' + (i + 1), 33, h / 2 + 1, 11, QK, 'right'); let fs = 16; g.font = `700 ${fs}px ${DISP}`; while (fs > 9 && g.measureText(name).width > w - 46) { fs--; g.font = `700 ${fs}px ${DISP}`; } tx(name, 42, h / 2 + 1, fs, QT, 'left', 700); }));

  // ---- aft: the watch, and the ship's own state ----
  cell(C.A1, (w, h, mk) => { const A = frame(w, h, 'CIC WATCH', 'MANNING', QR); mk(A.bx, 6, A.bw, 26, 'sweep'); CIC_RING.map((q) => q[0]).concat(CIC_WALL.map((q) => q[0])).forEach((nm, i) => { const x = A.x + (i % 2) * (A.w / 2), y = A.y + 4 + Math.floor(i / 2) * 27, on = i < 6 ? [0, 1, 3, 4].includes(i) || L > 0 : [1, 4].includes(i - 6) || L > 0;
      tab(x, y, 40, 21, on ? QG : QO, true, false); num((i < 6 ? 'C' : 'W') + (i % 6 + 1), x + 36, y + 11, 11, QK, 'right'); tx(nm, x + 46, y + 11, 12, on ? QT : QA); tx(on ? 'MANNED' : 'STOOD DOWN', x + A.w / 2 - 12, y + 11, 10, on ? QG : QO, 'right', 700); });
    tx(L === 2 ? 'ALL STATIONS CLOSED UP' : L ? 'ALL STATIONS MANNED FOR THE WATCH ON THE UNKNOWNS' : 'CRUISING WATCH: SIX OF TWELVE STATIONS MANNED', A.x, A.y + A.h - 34, 13, QT, 'left', 700); tx('WATCH ' + shipWatch().n + ' · ' + shipWatch().hrs.replace(' – ', ' TO ') + ' · NETS: BRIDGE, ENGINEERING, DAMAGE CONTROL', A.x, A.y + A.h - 14, 11, QA); });
  cell(C.A2, (w, h, mk) => { const A = frame(w, h, 'OWN SHIP', 'STATUS', QR), hull = Math.round(hullIntegrity()); mk(A.bx, 6, A.bw, 26, 'sweep'); head('HULL ZONES', A.x, A.y + 4, 262); ZONES.forEach((z, i) => { const q = sim.zones[z.id], y = A.y + 26 + i * 21, c = q < 50 ? QH : q < 90 ? QT : QA; tx(z.short, A.x, y + 8, 11, QA); bar(A.x + 78, y + 2, 140, 11, q / 100, c); num(Math.round(q / 5) * 5 + '%', A.x + 262, y + 8, 12, c, 'right'); if (q < 50) mk(A.x + 78, y + 2, 140, 11, 'blink', i / 8); });
    const rx = A.x + 286, rw = A.w - 286; head('POWER', rx, A.y + 4, rw, QO); [['WEAPONS', sim.alloc.weapons], ['SHIELDS', sim.alloc.shields], ['ENGINES', sim.alloc.engines], ['SENSORS', sim.alloc.sensors]].forEach(([l, q], i) => { const y = A.y + 26 + i * 23; tx(l, rx, y + 8, 11, QA); bar(rx + 70, y + 2, rw - 116, 12, q / 50, i === 1 ? QB : QA); num(q + '%', rx + rw, y + 8, 12, QT, 'right'); });
    rows([['HULL', Math.round(hull / 5) * 5 + '%', hull < 60 ? QH : QT], ['REACTOR', Math.round(reactorOut() / 5) * 5 + '%'], ['DAMAGE TEAMS OUT', String(sim.teams.filter((q) => q.at || q.to).length)]], rx, A.y + 124, rw, 26, 11); });

  // ---- the two glass boards: kept by hand, written from behind (drawn as light on black: the black is the glass) ----
  const hand = (t, x, y, sz, c, al) => { g.save(); g.translate(x, y); g.rotate(-0.035 + 0.02 * Math.sin(x * 0.7 + y)); g.transform(1, 0, -0.18, 1, 0, 0); g.fillStyle = c || '#ffe9a8'; g.font = `500 ${sz}px ${MONO}`; g.textAlign = al || 'left'; g.fillText(t, 0, 0); g.restore(); };
  cell(C.G1, (w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(255,233,168,0.55)'; g.lineWidth = 1.5; g.strokeRect(8, 8, w - 16, h - 16); [44, 76].forEach((y) => { g.beginPath(); g.moveTo(8, y); g.lineTo(w - 8, y); g.stroke(); }); [80, 250, 320, 410].forEach((x) => { g.beginPath(); g.moveTo(x, 44); g.lineTo(x, h - 8); g.stroke(); }); for (let y = 76 + 26; y < h - 12; y += 26) { g.strokeStyle = 'rgba(255,233,168,0.2)'; g.beginPath(); g.moveTo(8, y); g.lineTo(w - 8, y); g.stroke(); }
    tx('TRACK SUMMARY · KEPT BY HAND', 18, 27, 20, '#ffe9a8', 'left', 700); ['TRK', 'CONTACT', 'BRG', 'RANGE', 'HELD AS'].forEach((t, i) => tx(t, [18, 90, 258, 330, 420][i], 61, 13, '#ffe9a8', 'left', 700));
    T.slice(0, 8).forEach((q, i) => { const y = 95 + i * 26, c = q.k === 'h' ? '#ff7a66' : q.k === 'f' ? '#a8d4ff' : '#ffe9a8'; hand(q.id, 18, y, 16, c); hand(q.n.length > 15 ? q.n.slice(0, 14) + '.' : q.n, 90, y, 15, c); hand(String(Math.round(q.brg / 5) * 5).padStart(3, '0'), 258, y, 16, c); hand(q.rng >= 100 ? Math.round(q.rng / 10) * 10 + 'K' : Math.round(q.rng) + 'K', 330, y, 16, c); hand(CIC_KN[q.k], 420, y, 15, c); }); });
  cell(C.G2, (w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(255,233,168,0.55)'; g.lineWidth = 1.5; g.strokeRect(8, 8, w - 16, h - 16); g.beginPath(); g.moveTo(8, 44); g.lineTo(w - 8, 44); g.moveTo(w / 2, 44); g.lineTo(w / 2, h - 8); g.stroke(); tx('ENGAGEMENT TOTE', 18, 27, 20, '#ffe9a8', 'left', 700);
    const fired = SIM.torp.perBay * 2 - torpsLeft(); hand('TORPEDOES', 18, 74, 16); hand('BAY 1  ' + sim.bays[0].torps, 18, 104, 18); hand('BAY 2  ' + sim.bays[1].torps, 18, 132, 18); hand('FIRED  ' + fired, 18, 160, 18, fired ? '#ff7a66' : '#ffe9a8'); for (let i = 0; i < Math.min(15, fired); i++) { g.strokeStyle = '#ff7a66'; g.lineWidth = 2; g.beginPath(); g.moveTo(22 + i * 14 + Math.floor(i / 5) * 10, 176); g.lineTo(26 + i * 14 + Math.floor(i / 5) * 10, 200); g.stroke(); }
    hand('SHIELDS ' + (sim.shields.up > 0.5 ? 'UP' : 'DOWN'), 18, 236, 18, sim.shields.up > 0.5 ? '#a8d4ff' : '#ffe9a8'); hand('COND ' + cond, 18, 266, 18, red ? '#ff7a66' : '#ffe9a8'); hand('RULES', w / 2 + 12, 74, 16); hand('RETURN FIRE', w / 2 + 12, 104, 18); hand('ONLY', w / 2 + 12, 130, 18); hand('HITS TAKEN', w / 2 + 12, 176, 16); hand(String(sim.hitLog.length), w / 2 + 12, 212, 30, sim.hitLog.length ? '#ff7a66' : '#ffe9a8');
    hand(sim.drill.on ? 'DRILL RUNNING' : 'NO ACTION', w / 2 + 12, 266, 18, sim.drill.on ? '#ff7a66' : '#ffe9a8'); });

  // ---- the chart table's chart; rack fronts; plates; the gantry's band; the compass's figures ----
  cell(C.CHART, (w, h, mk) => { g.fillStyle = '#081320'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(150,200,255,0.16)'; for (let x = 0; x < w; x += 30) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } for (let y = 0; y < h; y += 30) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    const S = [[0.16, 0.3], [0.8, 0.22], [0.34, 0.8], [0.84, 0.74]].map(([a, b]) => [a * w, b * h]), r = mulberry(77); for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(200,225,255,${0.2 + r() * 0.5})`; g.fillRect(r() * w, r() * h, 1.5, 1.5); }
    g.strokeStyle = 'rgba(190,220,255,0.5)'; [[0, 1], [0, 2], [1, 3], [2, 3]].forEach(([a, b]) => { g.beginPath(); g.moveTo(S[a][0], S[a][1]); g.lineTo(S[b][0], S[b][1]); g.stroke(); }); g.strokeStyle = '#ffd98a'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(S[state.cur][0], S[state.cur][1]); g.lineTo(S[state.dest][0], S[state.dest][1]); g.stroke(); g.lineWidth = 1;
    SYSTEMS.forEach((s, i) => { g.fillStyle = i === state.cur ? '#ffd98a' : '#cfe4ff'; g.beginPath(); g.arc(S[i][0], S[i][1], i === state.cur ? 7 : 4.5, 0, 7); g.fill(); g.strokeStyle = 'rgba(190,220,255,0.4)'; g.beginPath(); g.arc(S[i][0], S[i][1], 22, 0, 7); g.stroke(); tx(s.star.toUpperCase(), S[i][0] + 12, S[i][1] - 14, 13, '#cfe4ff', 'left', 700); num(s.heading, S[i][0] + 12, S[i][1] + 16, 10, 'rgba(200,225,255,0.7)'); });
    mk(S[state.cur][0] - 24, S[state.cur][1] - 24, 48, 48, 'pulse', 0); tx('ASTROGATION PLOT · CONVOY ROUTE', 10, 14, 13, '#cfe4ff', 'left', 700); num('SHEET 4 OF 9', w - 10, h - 12, 10, 'rgba(200,225,255,0.7)', 'right'); });
  cell(C.RACK, (w, h, mk) => { g.fillStyle = '#0a0607'; g.fillRect(0, 0, w, h); const r = mulberry(19); for (let j = 0; j < 9; j++) { const y = 8 + j * 34; g.fillStyle = '#17100f'; g.fillRect(6, y, w - 12, 28); g.fillStyle = '#231816'; g.fillRect(10, y + 4, 34, 20); num(String(j + 1).padStart(2, '0'), 40, y + 15, 10, QA, 'right');
      for (let i = 0; i < 7; i++) { const q = r(), c = q < 0.14 ? QH : q < 0.5 ? QA : q < 0.8 ? QG : '#3a2a22'; g.fillStyle = c; g.fillRect(50 + i * 10, y + 6, 6, 6); if (q < 0.5) mk(50 + i * 10, y + 6, 6, 6, 'blink', r()); g.fillStyle = r() < 0.6 ? QB : '#22303c'; g.fillRect(50 + i * 10, y + 16, 6, 6); } } });
  const plate = (R, t, c) => cell(R, (w, h) => { g.fillStyle = QK; g.fillRect(0, 0, w, h); tab(4, 5, 30, h - 10, c || QR, true, false); let fs = Math.round(h * 0.5); g.font = `700 ${fs}px ${DISP}`; while (fs > 10 && g.measureText(t).width > w - 52) { fs--; g.font = `700 ${fs}px ${DISP}`; } tx(t, 42, h / 2 + 1, fs, QT, 'left', 700); });
  plate(C.DOOR, 'DECK 7 · LOBBY · LIFT 2', QB); plate(C.ARMS, 'SMALL ARMS · SEALED', QH);
  cell(C.GS, (w, h, mk) => { g.fillStyle = QK; g.fillRect(0, 0, w, h); let x = 4; [70, 30, 110, 22, 46].forEach((bw, i) => { g.fillStyle = [QR, QA, QO, QT, QR][i]; g.fillRect(x, 6, bw, h - 12); x += bw + 4; }); tx('COMBAT INFORMATION CENTER · U.S.S. SANTA FE · EV-0408', x + 8, h / 2 + 1, 22, QT, 'left', 700); for (let i = 0; i < 9; i++) { g.fillStyle = [QR, QO, QA][i % 3]; g.fillRect(w - 6 - (i + 1) * 20, 6, 16, h - 12); } mk(w - 190, 6, 186, h - 12, 'sweep'); });
  ['000', '090', '180', '270'].forEach((t, i) => cell(C['B' + i], (w, h) => { g.fillStyle = QK; g.fillRect(0, 0, w, h); num(t, w / 2, h / 2 + 2, 28, i ? QA : QT, 'center'); }));
  g.setTransform(1, 0, 0, 1, 0, 0); marks.forEach((m) => ckMark(g, ...m)); if (CIC.A.t) CIC.A.t.needsUpdate = true;
}
// what a repaint of the condition image depends on
const cicSig = () => [shipWatch().i, state.alert, state.speed, sim.drill.on ? Math.ceil(sim.drill.t / 12) + ':' + sim.drill.hits : 0, sim.shields.up > 0.5, torpsLeft(), sim.bays.map((b) => (b.ready ? 1 : 0)).join(''), state.cur, state.dest, state.comms.length, state.scanning ? 1 : 0, sim.preset, sim.hitLog.length,
  Object.values(sim.zones).map((q) => (q < 50 ? 0 : q < 90 ? 1 : 2)).join(''), ARCS.map((a) => Math.round(sim.shields.arc[a] / 10)).join(''), sim.teams.filter((q) => q.at || q.to).length].join('|');

// the live image: the plot (bow to the left, starboard up, so it lies true on the table), and every third time the track
// table, the torpedoes and beams, the ticker
function cicLive(t) {
  const L = CIC.L, g = L.g, T = cicTracks(t), sc = CIC_SCALES[CIC.scale], red = state.alert === 'red', warp = state.speed === 'warp', n = cicCount(T);
  { const w = 1024, h = 634, cx = 512, cy = 317, R0 = 285; g.save(); g.beginPath(); g.rect(0, 0, w, h); g.clip(); g.fillStyle = QK; g.fillRect(0, 0, w, h); g.textBaseline = 'middle';
    g.strokeStyle = 'rgba(224,72,58,0.15)'; g.lineWidth = 1; for (let x = 0; x < w; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } for (let y = 13; y < h; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    [1 / 3, 2 / 3, 1].forEach((k) => { g.strokeStyle = 'rgba(242,154,60,' + (k === 1 ? 0.7 : 0.4) + ')'; g.lineWidth = k === 1 ? 2.5 : 1.5; g.beginPath(); g.arc(cx, cy, R0 * k, 0, 7); g.stroke(); g.fillStyle = QA; g.font = `600 13px ${MONO}`; g.textAlign = 'left'; g.fillText(cicKm(sc * k), cx + 6, cy + R0 * k - 10); });
    for (let d = 0; d < 360; d += 10) { const a = d * Math.PI / 180, r1 = d % 30 ? R0 + 6 : R0 + 13; g.strokeStyle = QA; g.lineWidth = d % 30 ? 1 : 2; g.beginPath(); g.moveTo(cx - Math.cos(a) * R0, cy - Math.sin(a) * R0); g.lineTo(cx - Math.cos(a) * r1, cy - Math.sin(a) * r1); g.stroke(); if (d % 90 === 0) { g.fillStyle = QT; g.font = `700 17px ${MONO}`; g.textAlign = 'center'; g.fillText(String(d).padStart(3, '0'), cx - Math.cos(a) * (R0 + 34), cy - Math.sin(a) * (R0 + 22)); } }
    const a = (t * 0.8) % (Math.PI * 2), gr = g.createConicGradient ? g.createConicGradient(a - 0.6, cx, cy) : null; if (gr) { gr.addColorStop(0, 'rgba(224,72,58,0)'); gr.addColorStop(0.09, 'rgba(224,72,58,0.38)'); gr.addColorStop(0.1, 'rgba(224,72,58,0)'); gr.addColorStop(1, 'rgba(224,72,58,0)'); g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, R0, 0, 7); g.fill(); }
    g.strokeStyle = QT; g.lineWidth = 1.5; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * R0, cy + Math.sin(a) * R0); g.stroke();
    // own ship: her plan, bow to the left
    { const s = 0.3, P = shipPlan((m) => cx + (m - 100) * s, (z) => cy - z * s); g.strokeStyle = QT; g.fillStyle = 'rgba(242,200,143,0.25)'; g.lineWidth = 1.5; const hp = new Path2D(P.hull); g.fill(hp); g.stroke(hp); P.nacs.forEach((d) => g.stroke(new Path2D(d))); }
    T.forEach((q) => { const x = cx - q.ca * q.q * R0, y = cy - q.sa * q.q * R0, c = CIC_KC[q.k], s = q.k === 'h' ? 9 : 7; g.globalAlpha = q.off ? 0.55 : 1; g.strokeStyle = g.fillStyle = c; g.lineWidth = 2;
      if (q.k === 'f') { g.beginPath(); g.arc(x, y, s, 0, 7); g.stroke(); } else if (q.k === 'n') g.strokeRect(x - s, y - s, 2 * s, 2 * s); else if (q.k === 'h') { if (Math.floor(t * 3) % 2) { g.beginPath(); g.moveTo(x, y - s * 1.3); g.lineTo(x + s * 1.3, y); g.lineTo(x, y + s * 1.3); g.lineTo(x - s * 1.3, y); g.closePath(); g.fill(); } g.beginPath(); g.moveTo(x, y - s * 1.3); g.lineTo(x + s * 1.3, y); g.lineTo(x, y + s * 1.3); g.lineTo(x - s * 1.3, y); g.closePath(); g.stroke(); } else { g.beginPath(); g.moveTo(x - s, y + s); g.lineTo(x - s, y - s); g.lineTo(x + s, y - s); g.lineTo(x + s, y + s); g.stroke(); }
      const va = (q.k === 'h' ? 0 : Math.PI) + Math.atan2(-q.sa, -q.ca) + (q.k === 'f' ? Math.PI - Math.atan2(-q.sa, -q.ca) : 0); g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(va) * (q.k === 'h' ? -26 : 22), y + Math.sin(va) * (q.k === 'h' ? -26 : 22)); g.stroke();
      g.font = `600 13px ${MONO}`; g.textAlign = 'left'; g.fillText(q.id + (q.off ? ' ▸' : ''), x + s + 6, y - s - 4); g.globalAlpha = 1; });
    g.fillStyle = QR; g.beginPath(); g.roundRect(10, 10, 250, 26, [13, 0, 0, 13]); g.fill(); g.fillStyle = QK; g.font = `700 17px ${DISP}`; g.textAlign = 'left'; g.fillText(warp ? 'LOCAL PLOT · HELD AT WARP' : 'LOCAL PLOT · ' + cicKm(sc) + ' KM', 24, 24);
    g.fillStyle = n.h ? QH : QA; g.font = `700 17px ${DISP}`; g.textAlign = 'right'; g.fillText(n.all + ' TRACKS' + (n.h ? ' · ' + n.h + ' HOSTILE' : ''), w - 14, 24); g.textAlign = 'left'; g.fillStyle = QA; g.font = `600 13px ${DISP}`; g.fillText('BOW', 14, cy - 14); g.fillText(red ? 'CONDITION RED' : state.alert === 'yellow' ? 'CONDITION YELLOW' : 'CONDITION GREEN', 14, h - 16);
    [['f', 'FRIEND'], ['n', 'NEUTRAL'], ['u', 'UNKNOWN'], ['h', 'HOSTILE']].forEach(([k, l], i) => { g.fillStyle = CIC_KC[k]; g.fillRect(w - 110, h - 82 + i * 18, 10, 10); g.font = `600 12px ${DISP}`; g.fillText(l, w - 94, h - 76 + i * 18); }); g.restore(); }
  if (typeof reactBoard === 'function') reactBoard(g, 'cic', t); // the ship's news along the plot's foot (react.js)
  if ((L.n = (L.n || 0) + 1) % 3 !== 1) return;
  const P = (R, fn) => { const [x, y, w, h] = R; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); g.fillStyle = QK; g.fillRect(0, 0, w, h); g.textBaseline = 'middle'; g.textAlign = 'left'; fn(w, h); g.restore(); };
  const tx = (s, x, y, sz, c, al, wt) => { g.fillStyle = c; g.font = `${wt || 600} ${sz}px ${DISP}`; g.textAlign = al || 'left'; g.fillText(s, x, y); }, num = (s, x, y, sz, c, al) => { g.fillStyle = c; g.font = `600 ${sz}px ${MONO}`; g.textAlign = al || 'left'; g.fillText(s, x, y); };
  const bar = (x, y, w, h, f, c) => { g.fillStyle = QSL; g.fillRect(x, y, w, h); g.fillStyle = c; g.fillRect(x, y, Math.max(0, Math.min(1, f)) * w, h); }, cap = (t, c) => { g.fillStyle = c; g.beginPath(); g.roundRect(6, 6, 210, 24, [12, 0, 0, 12]); g.fill(); tx(t, 20, 19, 16, QK, 'left', 700); g.fillStyle = QO; g.fillRect(220, 6, 512 - 226, 24); };
  P(CIC_LV.LT, (w, h) => { cap('TRACK TABLE', QR); ['TRK', 'CONTACT', 'BRG', 'RANGE KM', ''].forEach((s, i) => tx(s, [10, 70, 262, 318, 420][i], 44, 12, QA, 'left', 700)); T.slice(0, 8).forEach((q, i) => { const y = 64 + i * 22, c = CIC_KC[q.k]; if (i % 2) { g.fillStyle = 'rgba(224,72,58,0.08)'; g.fillRect(6, y - 10, w - 12, 21); }
      num(q.id, 10, y, 14, c); tx(q.n, 70, y, 14, QT); num(String(Math.round(q.brg)).padStart(3, '0'), 262, y, 14, QT); num(cicKm(q.rng), 318, y, 14, QT); g.fillStyle = c; g.fillRect(420, y - 8, 84, 16); tx(CIC_KN[q.k], 426, y + 1, 11, QK, 'left', 700); }); if (T.length > 8) tx('+' + (T.length - 8) + ' MORE', w - 10, 44, 12, QA, 'right', 700); });
  P(CIC_LV.LW, (w, h) => { cap('TORPEDOES · BEAMS', red ? QH : QR); sim.bays.forEach((b, i) => { const y = 42 + i * 58; tx('BAY ' + (i + 1), 10, y + 10, 14, QA, 'left', 700); for (let k = 0; k < SIM.torp.perBay; k++) { g.fillStyle = k < b.torps ? QT : QSL; g.fillRect(70 + k * 21, y, 17, 20); }
        tx('RELOAD', 10, y + 36, 11, QA); bar(70, y + 30, 248, 10, red ? b.reload : 0, QA); g.fillStyle = b.ready ? QH : QSL; g.beginPath(); g.roundRect(336, y, 166, 40, 20); g.fill(); tx(b.ready ? 'READY' : red ? 'LOADING' : 'SAFE', 419, y + 21, 17, b.ready ? QK : QA, 'center', 700); });
      [['DORSAL', 'dorsal'], ['VENTRAL', 'ventral']].forEach(([l, id], i) => { const y = 164 + i * 30, f = Math.max(0, Math.min(1, sim.beams[id] || 0)); tx(l + ' BEAM', 10, y + 10, 13, QA, 'left', 700); bar(120, y + 2, 300, 16, f, f >= 1 ? QH : QA); num(Math.round(f * 100) + '%', w - 10, y + 10, 14, QT, 'right'); });
      tx(cicPosture(), 10, h - 12, 13, red ? QH : QT, 'left', 700); });
  P(CIC_LV.T1, (w, h) => { num(String(n.all).padStart(2, '0'), 20, h / 2 + 2, 74, QT); tx('TRACKS', 132, h / 2 - 22, 22, QA, 'left', 700); tx('HELD', 132, h / 2 + 12, 22, QA, 'left', 700); num(String(n.h).padStart(2, '0'), 300, h / 2 + 2, 74, n.h ? QH : QO); tx('HOSTILE', 412, h / 2 + 2, 22, n.h ? QH : QO, 'left', 700); });
  P(CIC_LV.T2, (w, h) => { const d = shipDate(), p2 = (q) => String(q).padStart(2, '0'); num(p2(d.getHours()) + ':' + p2(d.getMinutes()) + ':' + p2(d.getSeconds()), 20, h / 2 + 2, 62, QT); tx(cicPosture(), w - 14, h / 2 - 22, 22, red ? QH : QA, 'right', 700); tx(sim.drill.on ? 'DRILL ' + Math.ceil(sim.drill.t) + ' S' : 'CONDITION ' + state.alert.toUpperCase(), w - 14, h / 2 + 14, 22, sim.drill.on || red ? QH : QA, 'right', 700); });
}
function cicInit() {
  if (CIC.A) return; const k2 = TEX_HALF ? 1 : 1.5, A = cnv(Math.round(2048 * k2), Math.round(CIC_H * k2)), L = cnv(1024, 1024), ct = (c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso; return t; };
  CIC.k2 = k2; CIC.A = { c: A, g: A.getContext('2d', { willReadFrequently: true }) }; cicPaint(); CIC.A.t = ct(A); CIC.L = { c: L, g: L.getContext('2d'), k: -1, n: 0, kind: 'live' }; cicLive(0); CIC.L.n = 0; cicLive(0); CIC.L.t = ct(L); CIC.faces = [CIC.L]; CIC.sig = cicSig();
}

// ---------- the room ----------
function cicBuild() {
  if (CIC.built) return; CIC.built = true; cicInit();
  const had = new Set(ENGROOT.children.concat(ENG.dg[7].children)); // what's new after the build is this room's (engSideRooms hides it off its deck)
  const L = shipCICLayout(7), F = shipFloorPlan(7), room = F.spaces.find((s) => s.n === 'Combat information center'), DG = ENG.dg[7], K = { root: DG, segs: ENG.segs[7], obs: ENG.obs[7], labels: [] }, Y = deckY(7);
  const RP = engP(room.poly), RH = STD.room.h, xs = RP.map((p) => p[0]), zs = RP.map((p) => p[1]), [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)], dz = ewz(...L.door);
  ENG.cicBox = [x0, x1, z0, z1]; ENG.rooms[7].splice(ENG.rooms[7].length - 1, 0, { label: 'Combat information center', x0, x1, z0, z1 });
  // the shell: floor, a dark ceiling, walls (the 'cic' kind: darker panels, a red line), the door from the lobby
  engFlat(DG, RP, null, 0.002, CICM.floor); engFlat(DG, RP, null, RH, CICM.ceil, true);
  engWalls(K, RP, roomWallMat(RH, 'cic'), RH, [{ x: dz[0], z: dz[1], w: 1.2 }]);
  doorAt(dz[0], dz[1], 0, 'CIC', 'eng:cic', true, true, DG, 7);
  cicStations();
  // light (the room's probes, space 'C'): the table, each display, dim downlights with a warm red cast, the coves
  const lit = (x, y, z, k, c, r) => ENG.lights.push([x, Y + y, z, k, 'C', 'o', c || [1.0, 0.35, 0.25], r || 6]), [tcx, tcz] = ewz(...L.table.c);
  lit(tcx, 1.35, tcz, 0.9, [1.0, 0.3, 0.22]); L.displays.forEach((d) => { const A = ewz(...d.a), Bp = ewz(...d.b), n = engIn2(RP, A, Bp); lit((A[0] + Bp[0]) / 2 + n[0] * 0.6, (d.y0 + d.y1) / 2, (A[1] + Bp[1]) / 2 + n[1] * 0.6, d.main ? 0.6 : 0.18); });
  [[-6.15, 49.0], [6.15, 49.0], [-4.9, 59.2], [2.3, 59.2]].forEach(([x, z]) => lit(x, 1.5, z, 0.3)); lit(5.25, 1.3, 59.0, 0.25, [0.5, 0.7, 1.0], 4);
  for (let x = x0 + 2.2; x < x1 - 1; x += 4.4) for (let z = z0 + 2.0; z < z1 - 1; z += 3.9) { kitDown(K, x, z, RH); ENG.lights.push([x, Y + RH - 0.01, z, 0.5, 'C', 'd', [1.0, 0.62, 0.55]]); }
  RP.forEach((A, i) => { const Bq = RP[(i + 1) % RP.length], Ln = Math.hypot(Bq[0] - A[0], Bq[1] - A[1]), n2 = engIn2(RP, A, Bq); for (let s = 0.5; s < Ln; s += 1.0) { const t = s / Ln; ENG.coves.push([A[0] + (Bq[0] - A[0]) * t + n2[0] * 0.2, Y + RH - 0.22, A[1] + (Bq[1] - A[1]) * t + n2[1] * 0.2, 'C']); } });
  RP.forEach((A, i) => { const Bq = RP[(i + 1) % RP.length], Ln = Math.hypot(Bq[0] - A[0], Bq[1] - A[1]), n2 = engIn2(RP, A, Bq), m = mesh(BOX(0.03, 0.03, Ln - 0.3), CICM.redDim, (A[0] + Bq[0]) / 2 + n2[0] * 0.12, RH - 0.25, (A[1] + Bq[1]) / 2 + n2[1] * 0.12, DG); m.rotation.y = Math.atan2(Bq[0] - A[0], Bq[1] - A[1]); });

  // ---- the fit-out: one mesh per material ----
  const b = CIC.b = loungeBuilder(), { M, add, grid } = b, P = { dark: [0.02, 0.02, 0.024], cab: [0.05, 0.05, 0.058], mid: [0.1, 0.1, 0.112], steel: [0.26, 0.26, 0.28], hide: [0.09, 0.03, 0.025] }, one = [1, 1, 1], uv = CIC_UV, luv = CIC_LUV;
  const GR = (k) => [1.0 * k, 0.2 * k, 0.14 * k], GA = (k) => [1.0 * k, 0.52 * k, 0.16 * k], GB = (k) => [0.4 * k, 0.72 * k, 1.15 * k], GW = (k) => [1.0 * k, 0.86 * k, 0.74 * k];
  const FA = (x, z, ry) => engFrameAt({ x, z, y: Y, ry }, b), W = FA(0, 0, 0), box = (k, xa, xb, ya, yb, za, zb, c) => W.bx(k, Math.min(xa, xb), Math.max(xa, xb), ya, yb, Math.min(za, zb), Math.max(za, zb), c);
  const hit = (id, x, y, z, w, h, d, ry) => { const m = addHit(BOX(w, h, d), { station: id }, DG, x, y, z); if (ry) m.rotation.y = ry; FUNC[id] = 'tac'; return m; };
  const seg = (k, A, Bq, y, r, c) => add(k, new THREE.BoxGeometry(Math.hypot(Bq[0] - A[0], Bq[1] - A[1]), 2 * r, 2 * r), M((A[0] + Bq[0]) / 2, Y + y, (A[1] + Bq[1]) / 2, Math.atan2(-(Bq[1] - A[1]), Bq[0] - A[0])), c);
  const place = (it) => { const [x, z] = ewz(...it.c); return { x, z, y: Y, ry: Math.atan2(it.f[1], it.f[0]) }; }, ring = L.items.filter((i) => i.k === 'station'), walls = L.items.filter((i) => i.k === 'wallcon');
  L.items.forEach((it) => { const Wp = engP(it.poly); Wp.forEach((A, i) => { const Bq = Wp[(i + 1) % Wp.length]; kitSeg(K, A[0], A[1], Bq[0], Bq[1], 0.3); }); });
  // the consoles' bodies stay instanced (one draw each kind); everything on them is in the merged meshes
  CIC.props = { station: kitProps({ root: ENGROOT }, [engPart(BOX(1.16, 0.8, 0.44), ENGM.cab, 0, 0.46, -0.06)], ring.map(place), 'cic stations'), wall: kitProps({ root: ENGROOT }, [engPart(BOX(2.16, 0.8, 0.66), ENGM.cab, 0, 0.46, -0.02)], walls.map(place), 'cic wall stations') };

  // the tactical table: a pedestal, a slab with a red line round it, the live plot let into its top
  { const T = L.table, TP = engP(T.poly), ctr = (Pq, d) => Pq.map(([x, z]) => { const L2 = Math.hypot(x - tcx, z - tcz); return [x - (x - tcx) / L2 * d, z - (z - tcz) / L2 * d]; }), ext = (Pq, h) => { const g = new THREE.ExtrudeGeometry(new THREE.Shape(Pq.map(([x, z]) => new THREE.Vector2(x, -z))), { depth: h, bevelEnabled: false }); g.rotateX(-Math.PI / 2); return g; };
    add('metal', ext(TP, 0.09), M(0, Y + 0.86, 0), P.dark); add('metal', ext(ctr(TP, 0.55), 0.8), M(0, Y + 0.06, 0), P.cab); add('metal', ext(ctr(TP, 0.48), 0.06), M(0, Y, 0), P.dark);
    const tg = new THREE.ShapeGeometry(new THREE.Shape(ctr(TP, 0.1).map(([x, z]) => new THREE.Vector2(x, -z)))); tg.rotateX(-Math.PI / 2); { const U = tg.attributes.uv, Pp = tg.attributes.position; for (let i = 0; i < U.count; i++) U.setXY(i, (Pp.getZ(i) - (tcz - T.w / 2 + 0.1)) / (T.w - 0.2), (Pp.getX(i) - (tcx - T.d / 2 + 0.1)) / (T.d - 0.2)); }
    add('live', tg, M(0, Y + 0.953, 0), one, luv('PLOT')); TP.forEach((A, i) => { const Bq = TP[(i + 1) % TP.length]; seg('glow', A, Bq, 0.958, 0.012, GR(1)); seg('glow', ctr([A], 0.5)[0], ctr([Bq], 0.5)[0], 0.07, 0.01, GR(0.7)); kitSeg(K, A[0], A[1], Bq[0], Bq[1], 0.32); });
    add('add', new THREE.RingGeometry(1.2, 3.2, 40, 1), M(tcx, Y + 0.011, tcz, 0, -Math.PI / 2), (x, y, z) => { const k = Math.max(0, 1 - (Math.hypot(x - tcx, z - tcz) - 1.2) / 1.9); return GR(0.06 * k * k); });
    add('ao', new THREE.RingGeometry(0.2, 2.9, 40, 1), M(tcx, Y + 0.005, tcz, 0, -Math.PI / 2), (x, y, z) => { const d = Math.hypot((x - tcx) / 1.5, (z - tcz) / 2.3), k = d < 0.8 ? 0.45 : Math.min(1, 0.45 + (d - 0.8) * 1.6); return [k, k, k]; });
    hit('cictable', tcx, 1.0, tcz, T.d, 0.3, T.w); }

  // the ring's consoles: a tilted head toward the officer (who stands on the table's side), a name and vents on the back
  ring.map(place).forEach((p, i) => { const Fc = FA(p.x, p.z, p.ry), th = 0.3; Fc.bx('metal', -0.6, 0.6, 0, 0.06, -0.29, 0.17, P.dark); Fc.bx('glow', -0.56, 0.56, 0.015, 0.035, 0.17, 0.174, GR(0.9)); Fc.bx('glow', -0.56, 0.56, 0.015, 0.035, -0.294, -0.29, GR(0.9));
    Fc.geo('metal', new THREE.BoxGeometry(1.3, 0.06, 0.62), 0, 0.93, 0, P.dark, 0, th); Fc.slope('art', 1.14, 0.48, 0, 0.93 + 0.032 * Math.cos(th), 0.032 * Math.sin(th), th, uv('R' + i)); Fc.geo('glow', new THREE.BoxGeometry(1.24, 0.012, 0.012), 0, 0.93 - 0.31 * Math.sin(th) - 0.028, 0.31 * Math.cos(th), GR(1), 0, th);
    Fc.bx('metal', -0.5, 0.5, 0.16, 0.78, 0.16, 0.168, (x, y) => { const q = Math.max(0, (y - Y - 0.16) / 0.62), k = q * q; return [P.dark[0] + 0.22 * k, P.dark[1] + 0.045 * k, P.dark[2] + 0.03 * k]; });
    Fc.bx('metal', -0.52, 0.52, 0.5, 0.74, -0.288, -0.28, P.dark); Fc.scr('art', -0.38, 0.38, 0.57, 0.67, -0.29, uv('N' + i), Math.PI); for (let k = 0; k < 5; k++) Fc.bx('metal', -0.4, 0.4, 0.2 + k * 0.05, 0.225 + k * 0.05, -0.288, -0.28, P.mid); [-0.46, 0.46].forEach((x) => Fc.bx('glow', x - 0.012, x + 0.012, 0.2, 0.74, -0.29, -0.286, GA(0.7)));
    [-1, 1].forEach((s) => Fc.geo('metal', new THREE.CylinderGeometry(0.014, 0.014, 0.62, 6), s * 0.67, 0.94, 0, P.steel, 0, Math.PI / 2 + th)); Fc.pool(-0.6, 0.6, 0.2, 1.3, GR(0.12)); Fc.pool(-0.6, 0.6, -0.3, -1.2, GA(0.05)); Fc.shade(-0.6, 0.6, -0.29, 0.17, 0.5, 0.3);
    const q = Fc.f.W(0, 0); hit('cic:' + CIC_RING[i][1], q[0], 1.0, q[1], 1.3, 0.9, 0.7, p.ry); });

  // the wall stations: a sloped desk, a riser up the wall to the display over it, cheeks, a hood with the station's name
  const wo = [0, 2, 4, 1, 3, 5].map((i) => walls[i]), wz = 0.39; // (port forward to aft, then starboard; the wall is 0.39 behind each)
  wo.map(place).forEach((p, i) => { const Fw = FA(p.x, p.z, p.ry), th = 0.3, src = CIC_WALL[i][2], live = src[0] === 'L'; Fw.bx('metal', -1.02, 1.02, 0, 0.06, -0.3, 0.3, P.dark); Fw.bx('glow', -1.0, 1.0, 0.015, 0.035, 0.3, 0.304, GR(0.9));
    Fw.bx('metal', -1.0, 1.0, 0.16, 0.78, 0.31, 0.318, (x, y) => { const q = Math.max(0, (y - Y - 0.16) / 0.62), k = q * q; return [P.dark[0] + 0.22 * k, P.dark[1] + 0.045 * k, P.dark[2] + 0.03 * k]; }); for (let k = 0; k < 4; k++) Fw.bx('metal', 0.3, 0.9, 0.26 + k * 0.05, 0.285 + k * 0.05, 0.318, 0.324, P.mid);
    Fw.bx('metal', -1.12, 1.12, 0.86, 0.9, -wz, 0.36, P.dark); Fw.bx('glow', -1.06, 1.06, 0.866, 0.88, 0.36, 0.364, GR(1)); Fw.geo('metal', new THREE.BoxGeometry(2.12, 0.03, 0.5), 0, 0.985, 0.1, P.dark, 0, th); Fw.slope('art', 1.9, 0.42, 0, 0.985 + 0.017 * Math.cos(th), 0.1 + 0.017 * Math.sin(th), th, uv('D' + (i % 3)));
    Fw.bx('metal', -1.1, 1.1, 0.9, 2.42, -wz, -0.335, P.dark); Fw.scr(live ? 'live' : 'art', -1.0, 1.0, 1.4, 2.35, -0.33, live ? luv(src) : uv(src)); [-0.9, -0.76, -0.62, 0.62, 0.76, 0.9].forEach((x, k) => Fw.bx('glow', x - 0.05, x + 0.05, 1.2, 1.28, -0.335, -0.331, k % 3 === 1 ? GB(0.7) : GR(0.8))); Fw.bx('metal', -0.5, 0.5, 1.18, 1.3, -0.335, -0.328, P.mid);
    [-1, 1].forEach((s) => { Fw.bx('metal', Math.min(s * 1.1, s * 1.16), Math.max(s * 1.1, s * 1.16), 0, 1.0, -wz, 0.34, P.dark); Fw.bx('metal', Math.min(s * 1.1, s * 1.16), Math.max(s * 1.1, s * 1.16), 1.0, 2.68, -wz, -0.16, P.dark); Fw.bx('glow', s * 1.13 - 0.012, s * 1.13 + 0.012, 1.05, 2.4, -0.16, -0.156, GR(0.9)); });
    Fw.bx('metal', -1.16, 1.16, 2.42, 2.68, -wz, -0.08, P.dark); Fw.scr('art', -0.93, 0.93, 2.43, 2.67, -0.076, uv('H' + i)); Fw.bx('glow', -0.95, 0.95, 2.412, 2.42, -0.3, -0.14, GW(0.6));
    Fw.pool(-1.0, 1.0, 0.38, 2.0, GR(0.16)); Fw.shade(-1.16, 1.16, -wz, 0.36, 0.5, 0.35); const q = Fw.f.W(0, 0.1); hit('cic:' + CIC_WALL[i][1], q[0], 1.3, q[1], 2.2, 1.9, 0.9, p.ry); });

  // the forward wall: the summary with the live plot and track table laid in it, the force and threat boards, racks in the corners
  { const Ff = FA(0, z0 + 0.06, 0), brd = (k, xa, xb, ya, yb) => { Ff.bx('metal', xa - 0.07, xb + 0.07, ya - 0.07, yb + 0.07, 0, 0.08, P.dark); Ff.scr('art', xa, xb, ya, yb, 0.084, uv(k)); Ff.bx('glow', xa - 0.07, xb + 0.07, ya - 0.1, ya - 0.07, 0.03, 0.085, GR(1)); Ff.bx('glow', xa - 0.07, xb + 0.07, yb + 0.07, yb + 0.085, 0.03, 0.085, GR(0.7)); Ff.bx('metal', xa, xb, 0, ya - 0.14, 0, 0.16, P.cab); Ff.pool(xa, xb, 0.17, 3.0, GR(0.14)); };
    brd('MAIN', -3.6, 3.6, 0.55, 2.45); const mx = (px) => -3.6 + px / 1440 * 7.2, my = (py) => 2.45 - py / 380 * 1.9; Ff.scr('live', mx(344), mx(828), my(348), my(48), 0.088, luv('PLOT')); Ff.scr('live', mx(840), mx(1130), my(186), my(48), 0.088, luv('LT'));
    brd('F1', -7.85, -4.45, 0.55, 2.45); brd('F2', 4.45, 7.85, 0.55, 2.45); hit('cic:main', 0, 1.5, z0 + 0.4, 7.2, 2.0, 0.5); hit('cic:force', -6.15, 1.5, z0 + 0.4, 3.4, 2.0, 0.5); hit('cic:threat', 6.15, 1.5, z0 + 0.4, 3.4, 2.0, 0.5);
    const sh = new THREE.Shape(); [[0, 0], [0.42, 0], [0.42, 0.22], [0.2, 0.95], [0.2, 2.05], [0.6, 2.5], [0.6, 2.75], [0, 2.75]].forEach(([d, y], i) => (i ? sh.lineTo(d, y) : sh.moveTo(d, y))); sh.closePath(); const fg = new THREE.ExtrudeGeometry(sh, { depth: 0.2, bevelEnabled: false });
    [-3.93, 4.13].forEach((x) => { add('metal', fg, M(x, Y, z0 + 0.06, -Math.PI / 2), P.dark); box('glow', x - 0.12, x - 0.08, 1.0, 2.0, z0 + 0.26, z0 + 0.264, GR(1)); });
    [-8.42, 8.42].forEach((x, i) => { Ff.bx('metal', x - 0.46, x + 0.46, 0, 2.3, 0, 0.6, P.cab); Ff.scr('art', x - 0.36, x + 0.36, 0.3, 2.1, 0.604, uv('RACK')); Ff.bx('metal', x - 0.48, x + 0.48, 2.3, 2.36, 0, 0.62, P.dark); Ff.bx('glow', x - 0.44, x + 0.44, 0.1, 0.12, 0.6, 0.604, GR(0.8)); kitSeg(K, x - 0.46, z0 + 0.66, x + 0.46, z0 + 0.66, 0.15); Ff.shade(x - 0.46, x + 0.46, 0, 0.6, 0.5, 0.3); }); hit('cic:racks', 8.42, 1.2, z0 + 0.8, 0.9, 2.2, 0.5); hit('cic:racks', -8.42, 1.2, z0 + 0.8, 0.9, 2.2, 0.5); }

  // the aft wall: the watch board and own ship's status either side of the door, racks, the chart table, the arms locker
  { const Fa = FA(0, z1 - 0.06, Math.PI), brd = (k, xa, xb, ya, yb) => { Fa.bx('metal', xa - 0.07, xb + 0.07, ya - 0.07, yb + 0.07, 0, 0.08, P.dark); Fa.scr('art', xa, xb, ya, yb, 0.084, uv(k)); Fa.bx('glow', xa - 0.07, xb + 0.07, ya - 0.1, ya - 0.07, 0.03, 0.085, GR(1)); Fa.bx('metal', xa, xb, 0, ya - 0.14, 0, 0.16, P.cab); Fa.pool(xa, xb, 0.17, 2.4, GR(0.12)); };
    // (this frame's +x is the room's port side: world x = -local x)
    brd('A1', 3.2, 6.6, 0.75, 2.36); brd('A2', -4.0, -0.6, 0.75, 2.36); hit('cic:watch', -4.9, 1.5, z1 - 0.4, 3.4, 1.7, 0.5); hit('cic:status', 2.3, 1.5, z1 - 0.4, 3.4, 1.7, 0.5); engPortal(FA(dz[0], z1 - 0.06, Math.PI), 'art', uv('DOOR'));
    [7.4, 8.32, -8.05].forEach((x) => { Fa.bx('metal', x - 0.44, x + 0.44, 0, 2.3, 0, 0.55, P.cab); Fa.scr('art', x - 0.36, x + 0.36, 0.3, 2.1, 0.554, uv('RACK')); Fa.bx('metal', x - 0.46, x + 0.46, 2.3, 2.36, 0, 0.57, P.dark); Fa.bx('glow', x - 0.42, x + 0.42, 0.1, 0.12, 0.55, 0.554, GR(0.8)); const q = Fa.f.W(x, 0.6); kitSeg(K, q[0] - 0.46, q[1], q[0] + 0.46, q[1], 0.15); Fa.shade(x - 0.44, x + 0.44, 0, 0.55, 0.5, 0.3); }); hit('cic:racks', -7.86, 1.2, z1 - 0.8, 1.8, 2.2, 0.5);
    // the chart table: a lit chart under glass on a slope, drawers under it, a lamp on an arm
    { const x = -5.25, th = 0.2; Fa.bx('metal', x - 0.8, x + 0.8, 0, 0.84, 0, 1.0, P.cab); for (let k = 0; k < 4; k++) { Fa.bx('metal', x - 0.74, x + 0.74, 0.1 + k * 0.18, 0.25 + k * 0.18, 1.0, 1.008, P.dark); Fa.bx('metal', x - 0.12, x + 0.12, 0.165 + k * 0.18, 0.185 + k * 0.18, 1.008, 1.02, P.steel); }
      Fa.geo('metal', new THREE.BoxGeometry(1.66, 0.05, 1.12), x, 0.95, 0.5, P.dark, 0, th); Fa.slope('art', 1.5, 1.0, x, 0.95 + 0.027 * Math.cos(th), 0.5 + 0.027 * Math.sin(th), th, uv('CHART')); Fa.geo('glow', new THREE.BoxGeometry(1.6, 0.012, 0.012), x, 0.95 - 0.56 * Math.sin(th) - 0.02, 0.5 + 0.56 * Math.cos(th), GB(0.8), 0, th);
      Fa.bx('metal', x + 0.7, x + 0.74, 1.0, 1.7, 0.06, 0.1, P.steel); Fa.geo('metal', new THREE.BoxGeometry(0.03, 0.03, 0.5), x + 0.72, 1.7, 0.32, P.steel); Fa.geo('metal', new THREE.CylinderGeometry(0.05, 0.1, 0.1, 12), x + 0.72, 1.66, 0.56, P.dark); Fa.geo('glow', new THREE.CylinderGeometry(0.085, 0.085, 0.01, 12), x + 0.72, 1.606, 0.56, GB(1));
      const q = Fa.f.W(x, 1.05); kitSeg(K, q[0] - 0.8, q[1], q[0] + 0.8, q[1], 0.15); Fa.shade(x - 0.8, x + 0.8, 0, 1.0, 0.5, 0.35); Fa.pool(x - 0.8, x + 0.8, 1.02, 2.2, GB(0.1)); hit('cic:chart', q[0], 1.1, q[1] + 0.3, 1.6, 0.8, 1.0); }
    // the arms locker: sealed, a red lamp, a keypad
    { const x = -6.85; Fa.bx('metal', x - 0.45, x + 0.45, 0, 2.1, 0, 0.5, P.cab); Fa.bx('metal', x - 0.4, x + 0.4, 0.1, 2.02, 0.5, 0.512, P.dark); Fa.bx('metal', x - 0.006, x + 0.006, 0.1, 2.02, 0.512, 0.516, P.mid); Fa.scr('art', x - 0.37, x + 0.37, 1.82, 1.93, 0.514, uv('ARMS')); Fa.bx('glow', x + 0.24, x + 0.34, 1.2, 1.36, 0.512, 0.516, GR(1)); Fa.bx('metal', x + 0.22, x + 0.36, 0.98, 1.16, 0.512, 0.53, P.steel);
      [-0.3, 0.3].forEach((o) => Fa.bx('metal', x + o - 0.015, x + o + 0.015, 0.7, 1.1, 0.512, 0.54, P.steel)); Fa.bx('metal', x - 0.47, x + 0.47, 2.1, 2.16, 0, 0.52, P.dark); const q = Fa.f.W(x, 0.55); kitSeg(K, q[0] - 0.45, q[1], q[0] + 0.45, q[1], 0.15); Fa.shade(x - 0.45, x + 0.45, 0, 0.5, 0.5, 0.3); hit('cic:arms', q[0], 1.2, q[1] + 0.2, 0.9, 2.0, 0.5); } }

  // two glass boards between the ring and the wall stations: edge-lit, written on from behind
  [[-5.7, Math.PI / 2, 'G1', 'cic:glassP'], [5.7, -Math.PI / 2, 'G2', 'cic:glassS']].forEach(([x, ry, k, id]) => { const Fg = FA(x, tcz, ry); [-1.16, 1.16].forEach((lx) => { Fg.bx('metal', lx - 0.035, lx + 0.035, 0, 2.3, -0.035, 0.035, P.cab); Fg.bx('metal', lx - 0.14, lx + 0.14, 0, 0.04, -0.3, 0.3, P.dark); });
    Fg.bx('metal', -1.16, 1.16, 0.8, 0.86, -0.03, 0.03, P.dark); Fg.bx('metal', -1.16, 1.16, 2.24, 2.3, -0.03, 0.03, P.dark); Fg.bx('glass', -1.12, 1.12, 0.86, 2.24, -0.006, 0.006, one); Fg.scr('artAdd', -1.1, 1.1, 0.88, 2.217, 0.008, uv(k)); Fg.bx('glow', -1.1, 1.1, 0.86, 0.868, -0.012, 0.012, GW(0.9)); Fg.bx('glow', -1.1, 1.1, 2.232, 2.24, -0.012, 0.012, GW(0.5));
    kitSeg(K, x, tcz - 1.2, x, tcz + 1.2, 0.14); Fg.pool(-1.1, 1.1, 0.05, 1.3, GW(0.05)); Fg.pool(-1.1, 1.1, -0.05, -1.3, GW(0.05)); hit(id, x, 1.5, tcz, 0.3, 1.5, 2.3); });

  // the gantry over the table: a band of displays, light under it, the emitters that stand the picture up
  { const G = [[-0.9, -2.3], [0.9, -2.3], [1.5, -1.7], [1.5, 1.7], [0.9, 2.3], [-0.9, 2.3], [-1.5, 1.7], [-1.5, -1.7]].map(([x, z]) => [tcx + x, tcz + z]), yg = 2.37;
    G.forEach((A, i) => { const Bq = G[(i + 1) % 8], len = Math.hypot(Bq[0] - A[0], Bq[1] - A[1]), mx = (A[0] + Bq[0]) / 2, mz = (A[1] + Bq[1]) / 2, ry = Math.atan2(mx - tcx, mz - tcz), Fg = FA(mx, mz, i % 2 ? ry : Math.round(ry / (Math.PI / 2)) * Math.PI / 2);
      Fg.bx('metal', -len / 2 - 0.04, len / 2 + 0.04, yg - 0.09, yg + 0.09, -0.07, 0.07, P.dark); Fg.bx('glow', -len / 2 + 0.05, len / 2 - 0.05, yg - 0.096, yg - 0.09, -0.03, 0.03, GR(0.8));
      if (len > 3) Fg.scr('art', -1.7, 1.7, yg - 0.066, yg + 0.066, 0.072, uv('GS')); else if (len > 1.5) Fg.scr('art', -0.85, 0.85, yg - 0.066, yg + 0.066, 0.072, uv('GS', 0, 0.5)); else Fg.scr('live', -0.25, 0.25, yg - 0.066, yg + 0.066, 0.072, luv(i % 4 === 1 ? 'T1' : 'T2'));
      add('metal', new THREE.CylinderGeometry(0.07, 0.05, 0.1, 10), M(A[0], Y + yg - 0.13, A[1]), P.cab); add('glow', new THREE.CylinderGeometry(0.04, 0.04, 0.01, 10), M(A[0], Y + yg - 0.184, A[1]), GB(1)); if (i % 2 === 0) add('metal', new THREE.CylinderGeometry(0.014, 0.014, RH - yg - 0.09, 6), M(A[0], Y + (RH + yg + 0.09) / 2, A[1]), P.steel); }); }

  // the compass let into the deck round the ring: the ship's own bearings, 000 at the bow
  { const rc = 4.6; add('glow', new THREE.RingGeometry(rc - 0.015, rc + 0.015, 96), M(tcx, Y + 0.008, tcz, 0, -Math.PI / 2), GR(0.55)); for (let d = 0; d < 360; d += 10) { const a = d * Math.PI / 180, big = d % 30 === 0, FcT = FA(tcx + Math.sin(a) * rc, tcz - Math.cos(a) * rc, -a); FcT.geo('glow', new THREE.BoxGeometry(big ? 0.03 : 0.016, 0.002, big ? 0.32 : 0.16), 0, 0.008, big ? 0.1 : 0.06, big ? GA(0.6) : GR(0.5)); }
    ['B0', 'B1', 'B2', 'B3'].forEach((k, i) => { const a = i * Math.PI / 2, d = [Math.sin(a), -Math.cos(a)], r = [Math.cos(a), Math.sin(a)], x = tcx + d[0] * (rc + 0.42), z = tcz + d[1] * (rc + 0.42); // (read from the table, looking out along the bearing)
      grid('art', [x - r[0] * 0.25 - d[0] * 0.125, Y + 0.009, z - r[1] * 0.25 - d[1] * 0.125], [r[0] * 0.5, 0, r[1] * 0.5], [d[0] * 0.25, 0, d[1] * 0.25], 1, 1, one, uv(k)); });
    [[7.28, 7.32], [-7.32, -7.28]].forEach(([xa, xb]) => { grid('metal', [xa - 0.02, Y + 0.0065, z0 + 0.9], [0, 0, z1 - z0 - 1.6], [xb - xa + 0.04, 0, 0], 1, 1, P.dark); grid('glow', [xa, Y + 0.0085, z0 + 0.9], [0, 0, z1 - z0 - 1.6], [xb - xa, 0, 0], 1, 1, GR(0.5)); }); }

  // ribs on the side walls between the stations, a beam from each pair across the ceiling
  { const sh = new THREE.Shape(); [[0, 0], [0.45, 0], [0.45, 0.22], [0.24, 0.95], [0.24, 2.05], [0.7, 2.5], [0.7, 2.75], [0, 2.75]].forEach(([d, y], i) => (i ? sh.lineTo(d, y) : sh.moveTo(d, y))); sh.closePath(); const rg = new THREE.ExtrudeGeometry(sh, { depth: 0.22, bevelEnabled: false }), XS = x1 - 0.06;
    [tcz - 1.75, tcz + 1.75].forEach((rz) => { [1, -1].forEach((sd) => { add('metal', rg, sd > 0 ? M(XS, Y, rz + 0.11, Math.PI) : M(-XS, Y, rz - 0.11), P.dark); const xf = sd * (XS - 0.24); box('glow', xf, xf - sd * 0.004, 1.0, 2.0, rz - 0.02, rz + 0.02, GR(1)); W.shade(Math.min(sd * XS, sd * (XS - 0.45)), Math.max(sd * XS, sd * (XS - 0.45)), rz - 0.11, rz + 0.11, 0.55, 0.3); });
      box('metal', -XS + 0.7, XS - 0.7, 2.52, RH, rz - 0.09, rz + 0.09, P.dark); box('metal', -XS + 0.7, XS - 0.7, 2.48, 2.52, rz - 0.13, rz + 0.13, P.cab); [-6.2, -3.4, 3.4, 6.2].forEach((x) => box('glow', x - 0.3, x + 0.3, 2.474, 2.48, rz - 0.04, rz + 0.04, GR(0.7))); }); }

  // the meshes
  const g0 = group(0, 0, 0, 0, DG); g0.name = 'cic fit-out'; g0.userData.noBatch = true; g0.position.y = -Y; // (the builder's heights are the world's; the deck's group is at its floor)
  const metal = triSurface(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.6, envMapIntensity: 0.5 }), { set: 'paint', metres: 0.7, ns: 0.7, rv: 0.8, low: 0.6 }), disp = (t) => ckAnim(new THREE.MeshBasicMaterial({ map: t, toneMapped: false }));
  CIC.mats = { metal, glow: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), art: disp(CIC.A.t), live: new THREE.MeshBasicMaterial({ map: CIC.L.t, toneMapped: false }),
    artAdd: new THREE.MeshBasicMaterial({ map: CIC.A.t, toneMapped: false, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide }),
    glass: new THREE.MeshStandardMaterial({ color: 0x0c1016, transparent: true, opacity: 0.55, roughness: 0.06, metalness: 0.6, envMapIntensity: 0.9, depthWrite: false, side: THREE.DoubleSide }), // smoked, so the writing on it reads
    add: new THREE.MeshBasicMaterial({ vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }),
    ao: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, depthWrite: false, fog: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }) };
  ['metal', 'ao', 'add', 'glow', 'art', 'live', 'glass', 'artAdd'].forEach((k) => { const g = b.geo(k); if (!g) return; const m = mesh(g, CIC.mats[k], 0, 0, 0, g0); m.name = 'cic fit ' + k; m.renderOrder = k === 'ao' ? 1 : k === 'add' ? 2 : k === 'artAdd' ? 3 : 0; });
  cicHolo(g0, tcx, Y + 0.975, tcz);
  if (typeof crewPlace === 'function') crewPlace(K, [crewAt(ring[0], 'command'), crewAt(ring[1], 'ops'), crewAt(ring[3], 'ops'), crewAt(ring[4], 'sci'), crewAt(walls[1], 'ops'), crewAt(walls[4], 'ops')], 'cic crew', 21, '7-cic'); // (crew.js)
  if (typeof crewHeroSpots === 'function') { const used = new Set([ring[0], ring[1], ring[3], ring[4], walls[1], walls[4]]); crewHeroSpots('7-cic', K.root, ring.concat(walls).filter((it) => !used.has(it)).map((it) => crewAt(it, 'ops')).concat([0.6, 2.2, 3.8, 5.4].map((a) => ({ x: tcx + Math.sin(a) * 1.25, z: tcz + Math.cos(a) * 1.25, ry: a + Math.PI, pose: 'stand' })))); } // the rest of the consoles, for the battle watch (crew stage 5)
  CIC.objs = ENGROOT.children.concat(ENG.dg[7].children).filter((o) => !had.has(o) && o.visible); // (hit boxes stay hidden)
}

// the picture standing over the table in light: range rings under a dome, the ship at their centre, every track at its
// bearing and range with a line down to the plot (cicHoloFrame moves them)
function cicHolo(parent, x, y, z) {
  const R = 1.13, st = [], sc = [], seg = (A, B, c) => { st.push(A[0], A[1], A[2], B[0], B[1], B[2]); sc.push(c[0], c[1], c[2], c[0], c[1], c[2]); }, amb = [0.5, 0.2, 0.06], dim = [0.3, 0.07, 0.05], N = 48;
  [1 / 3, 2 / 3, 1].forEach((k) => { for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2, a2 = (i + 1) / N * Math.PI * 2; seg([Math.sin(a) * R * k, 0, Math.cos(a) * R * k], [Math.sin(a2) * R * k, 0, Math.cos(a2) * R * k], k === 1 ? amb : dim); } });
  for (let d = 0; d < 360; d += 30) { const a = d * Math.PI / 180; seg([Math.sin(a) * R, 0, -Math.cos(a) * R], [Math.sin(a) * R * 1.06, 0, -Math.cos(a) * R * 1.06], amb); }
  [0, Math.PI / 2, Math.PI / 4, -Math.PI / 4].forEach((ry, j) => { for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI, a2 = (i + 1) / 24 * Math.PI, p = (q) => [Math.cos(q) * R * Math.cos(ry), Math.sin(q) * R * 0.72, Math.cos(q) * R * Math.sin(ry)]; if (j < 2 || i % 2) seg(p(a), p(a2), dim); } });
  // own ship: her hull in rings, bow forward
  { const s = 0.62 / 202, P3 = (m, d, a) => [a * s, 0.2 - (d - 14) * s, (m - 100) * s], NA = 10, rings = []; for (let m = 4; m <= 200; m += 14) { const H = shipHull(m), ring = []; for (let j = 0; j < NA; j++) { const a = j / NA * Math.PI * 2, r = H.r(a); ring.push(P3(m, H.dc + r * Math.sin(a), r * Math.cos(a))); } rings.push(ring); }
    rings.forEach((ring, i) => ring.forEach((p, j) => { seg(p, ring[(j + 1) % NA], [0.75, 0.6, 0.4]); if (i + 1 < rings.length && j % 5 === 0) seg(p, rings[i + 1][j], [0.75, 0.6, 0.4]); }));
    [-1, 1].forEach((sd) => { const Nc = SHIPGEO.nacelle; seg(P3(Nc.m0, Nc.d, sd * Nc.z), P3(Nc.m0 + Nc.prof[Nc.prof.length - 1][0], Nc.d, sd * Nc.z), [0.75, 0.6, 0.4]); }); }
  const NS = st.length / 6, ND = CIC_TRK.length * 16, pos = new Float32Array((NS + ND) * 6), col = new Float32Array((NS + ND) * 6); pos.set(st); col.set(sc);
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); lg.setAttribute('color', new THREE.BufferAttribute(col, 3)); lg.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.4, 0), 1.6);
  const grp = new THREE.Group(); grp.position.set(x, y, z); grp.name = 'cic picture'; parent.add(grp); const lm = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }); grp.add(new THREE.LineSegments(lg, lm));
  const dome = new THREE.SphereGeometry(R, 32, 10, 0, Math.PI * 2, 0, Math.PI / 2); dome.scale(1, 0.72, 1);
  const sm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide, uniforms: { k: { value: 1 }, c: { value: new THREE.Color(0xe0483a) } },
    vertexShader: 'varying vec3 vN; varying vec3 vV; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: 'uniform float k; uniform vec3 c; varying vec3 vN; varying vec3 vV; void main() { float f = 1.0 - abs(dot(normalize(vN), normalize(vV))); gl_FragColor = vec4(c * (0.02 + 0.3 * pow(f, 3.0)) * k, 1.0); }' });
  grp.add(new THREE.Mesh(dome, sm)); CIC.holo = { grp, lg, lm, sm, NS, R };
}
const CIC_HC = { f: [0.4, 0.72, 1.15], n: [1.0, 0.55, 0.16], u: [1.0, 0.86, 0.5], h: [1.3, 0.2, 0.14] };
function cicHoloFrame(t) {
  const H = CIC.holo, P = H.lg.attributes.position.array, Cc = H.lg.attributes.color.array, T = cicTracks(t), by = {}; T.forEach((q) => { by[q.i] = q; }); let o = H.NS * 6;
  const seg = (A, B, c, k) => { P[o] = A[0]; P[o + 1] = A[1]; P[o + 2] = A[2]; P[o + 3] = B[0]; P[o + 4] = B[1]; P[o + 5] = B[2]; for (let j = 0; j < 6; j++) Cc[o + j] = c[j % 3] * k; o += 6; };
  for (let i = 0; i < CIC_TRK.length; i++) { const q = by[i]; if (!q) { for (let j = 0; j < 96; j++) P[o + j] = 0; o += 96; continue; }
    const x = q.sa * q.q * H.R, z = -q.ca * q.q * H.R, y = 0.2 + 0.06 * ((i * 3) % 5) + (q.k === 'h' ? 0.12 : 0), c = CIC_HC[q.k], s = q.k === 'h' ? 0.05 : 0.036, k = (q.off ? 0.4 : 1) * (q.k === 'h' ? 0.6 + 0.4 * Math.abs(Math.sin(t * 4)) : 1);
    const V = [[x, y + s * 1.3, z], [x, y - s * 1.3, z], [x + s, y, z], [x - s, y, z], [x, y, z + s], [x, y, z - s]]; [[0, 2], [0, 3], [0, 4], [0, 5], [1, 2], [1, 3], [1, 4], [1, 5], [2, 4], [4, 3], [3, 5], [5, 2]].forEach(([a, b2]) => seg(V[a], V[b2], c, k));
    seg([x, y - s * 1.3, z], [x, 0, z], c, 0.45 * k); seg([x - 0.03, 0, z], [x + 0.03, 0, z], c, k); seg([x, 0, z - 0.03], [x, 0, z + 0.03], c, k); const d = q.k === 'h' ? -0.16 : 0.1, L2 = Math.hypot(x, z) || 1; seg([x, y, z], q.k === 'f' ? [x, y, z - 0.1] : [x + x / L2 * d, y, z + z / L2 * d], c, 0.7 * k); }
  H.lg.attributes.position.needsUpdate = true; H.lg.attributes.color.needsUpdate = true;
}

// ---------- each frame the room can be seen (eng.js engFrame) ----------
function cicScreens(t) {
  if (!CIC.A) return; const L = CIC.L, k = Math.floor(t * 6); if (k !== L.k) { L.k = k; cicLive(t); L.t.needsUpdate = true; }
  if (t - CIC.last > 3 || t < CIC.last) { CIC.last = t; const s = cicSig(); if (s !== CIC.sig) { CIC.sig = s; cicPaint(); } }
  const red = state.alert === 'red', pk = red ? 0.65 + 0.35 * Math.abs(Math.sin(t * 2.6)) : 1; CICM.red.color.setHex(red ? 0xff3a2a : 0xd8463a).multiplyScalar(pk);
  if (CIC.mats) { CIC.mats.glow.color.setRGB(red ? 1.25 * pk : 1, pk, pk); CIC.mats.add.color.setRGB(red ? 1.3 * pk : 1, pk, pk); }
  if (CIC.holo) { cicHoloFrame(t); const hp = 0.85 + 0.15 * Math.sin(t * 1.7); CIC.holo.lm.opacity = 0.9 * hp; CIC.holo.sm.uniforms.k.value = hp * (red ? 1.5 : 1); }
}

// ---------- the stations ----------
function cicStations() {
  const nice = (s) => s[0] + s.slice(1).toLowerCase(), cnt = () => cicCount(cicTracks(elapsed)), cond = () => nice(state.alert), S = (id, title, role, panel) => { STATIONS[id] = { title, role, panel }; FUNC[id] = 'tac'; };
  S('eng:cic', 'Combat information center', 'Deck 7', () => ({ read: [['Inside', 'The tactical table, six consoles round it, wall stations'], ['Condition', cond()]], note: 'Where every contact is tracked and the fight is planned. Walk up to the door to go in.', acts: [] }));
  S('cictable', 'Tactical table', 'Combat information center', () => { const n = cnt(); return { read: [['Contacts', n.all + ' tracked, ' + (n.h ? n.h + ' hostile' : 'none hostile')], ['Range scale', cicKm(CIC_SCALES[CIC.scale]) + ' km to the outer ring'], ['Condition', state.alert === 'red' ? 'Red: weapons free' : state.alert === 'yellow' ? 'Yellow: weapons tight' : 'Green']],
    note: 'The ship’s whole tactical picture: own ship at the centre, range rings, every contact at its bearing and range, on the plot and standing over it in light. Bow to the bow.', acts: [{ label: 'Range scale: ' + cicKm(CIC_SCALES[(CIC.scale + 1) % 3]) + ' km', fn: () => { CIC.scale = (CIC.scale + 1) % 3; beep([700], 0.05, 0.03); renderPanel(); } }] }; });
  S('cic:tao', 'Tactical officer', 'Combat information center · C1', () => { const n = cnt(); return { read: [['Condition', cond()], ['Posture', nice(cicPosture())], ['Tracks', n.all + ' held, ' + n.h + ' hostile'], ['Drill', sim.drill.on ? Math.ceil(sim.drill.t) + ' s to run, ' + sim.drill.hits + ' hits' : 'None running']], note: 'The officer who fights the ship from here when the captain says so. The combat drill is the ship’s own: simulated fire for a minute, with the raiders on the plot.',
    acts: [sim.drill.on ? { label: 'Stop drill', on: true, fn: () => { stopDrill(); renderPanel(); } } : { label: 'Combat drill', disabled: sim.lost, fn: () => { startDrill(); renderPanel(); } }] }; });
  S('cic:tracks', 'Track supervisor', 'Combat information center · C2', () => { const n = cnt(); return { read: [['Friend', String(n.f)], ['Neutral', String(n.n)], ['Unknown', String(n.u)], ['Hostile', String(n.h)]], note: 'Every contact gets a track number here and keeps it until it is dropped.', acts: [] }; });
  S('cic:weapons', 'Weapons', 'Combat information center · C3', () => ({ read: [['Torpedoes', torpsLeft() + ' of ' + SIM.torp.perBay * 2], ['Bays ready', sim.bays.filter((q) => q.ready).length + ' of 2'], ['Beams', Math.round(beamStrength('dorsal') * 100) + '% dorsal, ' + Math.round(beamStrength('ventral') * 100) + '% ventral'], ['Posture', nice(cicPosture())]], note: 'Fire control’s seat at the table. The bays load only at red alert.', acts: [] }));
  S('cic:sensors', 'Sensors', 'Combat information center · C4', () => ({ read: [['Mode', state.scanning ? 'Active sweep' : 'Passive'], ['Power', sim.alloc.sensors + '%'], ['Held', cnt().all + ' tracks']], note: 'What the arrays hear, sorted into tracks for the supervisor.', acts: [] }));
  S('cic:ew', 'Electronic warfare', 'Combat information center · C5', () => ({ read: [['Emissions', state.scanning ? 'Radiating' : 'Quiet'], ['Jamming', state.alert === 'red' ? 'Ready' : 'Off'], ['Decoys', '4']], note: 'Listens for anyone else’s sensors and keeps the ship’s own quiet.', acts: [] }));
  S('cic:shipctl', 'Ship control', 'Combat information center · C6', () => ({ read: [['Speed', state.speed === 'warp' ? 'Warp 6' : state.speed === 'impulse' ? 'Impulse' : 'All stop'], ['Conn', 'The bridge'], ['Convoy', state.speed === 'warp' ? 'In company at warp' : 'Formed up astern']], note: 'Passes the bridge’s helm orders into the plot, and the plot’s advice back.', acts: [] }));
  S('cic:lrs', 'Long-range sensors', 'Combat information center · W1', () => ({ read: [['Arc', 'Forward, to 720,000 km'], ['Mode', state.scanning ? 'Active' : 'Passive'], ['Arrays', '4 of 4']], note: 'The unknowns were first held here, fine on the starboard bow.', acts: [] }));
  S('cic:ident', 'Track table', 'Combat information center · W2', () => { const T = cicTracks(elapsed); return { read: T.slice(0, 5).map((q) => [q.id + ' ' + nice(q.n), nice(CIC_KN[q.k]) + ', ' + String(Math.round(q.brg)).padStart(3, '0') + ', ' + cicKm(q.rng) + ' km']), note: 'Every track held, with its bearing from the bow and its range.', acts: [] }; });
  S('cic:signals', 'Signals', 'Combat information center · W3', () => ({ read: state.comms.slice(-3).map((m) => [m.who, m.text]), note: 'The convoy’s net, the station’s traffic and the ship’s own circuits.', acts: [] }));
  S('cic:beams', 'Beam directors', 'Combat information center · W4', () => ({ read: [['Dorsal array', Math.round(beamStrength('dorsal') * 100) + '%'], ['Ventral array', Math.round(beamStrength('ventral') * 100) + '%'], ['State', state.alert === 'red' ? 'Free' : state.alert === 'yellow' ? 'Ready' : 'Safe']], note: 'Two directors, one for the arc over the hull and one for the arc under it.', acts: [] }));
  S('cic:torps', 'Torpedo control', 'Combat information center · W5', () => ({ read: sim.bays.map((b, i) => ['Bay ' + (i + 1), b.torps + ' torpedoes, ' + (b.ready ? 'ready' : state.alert === 'red' ? 'loading' : 'safe')]), note: 'Both bays, round by round.', acts: [] }));
  S('cic:shields', 'Defence', 'Combat information center · W6', () => ({ read: ARCS.map((a) => [ARC_NAMES[a], Math.round(shieldNow(a)) + '%']), note: 'The four shield arcs. Raised at yellow alert.', acts: [] }));
  S('cic:main', 'Tactical summary', 'Combat information center', () => { const n = cnt(); return { read: [['Tracked', String(n.all)], ['Hostile', String(n.h)], ['Posture', nice(cicPosture())], ['System', sysCur().star]], note: 'The sector, the live plot and the count, where the whole room can see them.', acts: [] }; });
  S('cic:force', 'Force status', 'Combat information center', () => ({ read: [['Convoy', '4 ships, ' + (state.speed === 'warp' ? 'in company at warp' : 'formed up astern')], ['Orders', 'Escort through the sector']], note: 'Halden Reach, Tallow Star, Ostrander and the tanker Pell’s Promise.', acts: [] }));
  S('cic:threat', 'Threat board', 'Combat information center', () => ({ read: [['Threat', ['Low', 'Guarded', 'High'][cicLevel()]], ['Rules', 'Return fire only'], ['Axis', cicLevel() ? '022' : 'Not set']], note: 'What is out there that has not said who it is.', acts: [] }));
  S('cic:watch', 'Watch board', 'Combat information center', () => ({ read: [['Watch', nice(shipWatch().n) + ', ' + shipWatch().hrs.replace(' – ', ' to ')], ['Manned', cicLevel() === 2 ? '12 of 12 stations' : cicLevel() === 1 ? '8 of 12 stations' : '3 of 12 stations']], note: 'Who is at which station. At cruising watch three stand the watch; yellow alert brings it to eight, red to all twelve.', acts: [] }));
  S('cic:status', 'Own ship', 'Combat information center', () => ({ read: [['Hull', Math.round(hullIntegrity()) + '%'], ['Reactor', Math.round(reactorOut()) + '%'], ['Shields', sim.shields.up > 0.5 ? 'Raised' : 'Down']], note: 'A repeater of the ship’s own state, so nobody here has to ask engineering.', acts: [] }));
  S('cic:glassP', 'Track summary board', 'Combat information center', () => ({ read: [['Kept', 'By hand, in grease pencil'], ['Written', 'From behind, in mirror']], note: 'If every screen in the room went dark the picture would still be on this glass. The plotter stands behind it and writes backwards.', acts: [] }));
  S('cic:glassS', 'Engagement tote', 'Combat information center', () => ({ read: [['Torpedoes fired', String(SIM.torp.perBay * 2 - torpsLeft())], ['Hits taken', String(sim.hitLog.length)]], note: 'The running tally of an action, kept by hand.', acts: [] }));
  S('cic:racks', 'Track processors', 'Combat information center', () => ({ read: [['Racks', '5'], ['Load', cicLevel() === 2 ? 'High' : 'Light']], note: 'The machines that turn what the arrays hear into tracks.', acts: [] }));
  S('cic:chart', 'Chart table', 'Combat information center', () => ({ read: [['Sheet', '4 of 9: the convoy’s route'], ['From', sysCur().star], ['To', sysDest().star]], note: 'A lit chart under glass, for when someone wants to see the whole route at once.', acts: [] }));
  S('cic:arms', 'Arms locker', 'Combat information center', () => ({ read: [['State', 'Sealed'], ['Opens for', 'The tactical officer']], note: 'Small arms for the watch, under seal.', acts: [] }));
}
// paint the displays while the ship loads, not when Deck 7 is first built
(window.requestIdleCallback || ((f) => setTimeout(f, 3500)))(() => { try { if (typeof sim !== 'undefined' && sim && typeof engPen === 'function') cicInit(); } catch (e) { console.warn('cic displays', e); } });
