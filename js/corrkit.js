// USS Santa Fe · corrkit.js
// The corridor module kit (ship-build-plan stage K, part 1, Nov 29). Replaces a planned deck's flat walls, trim, ribs,
// light panels and flat fittings (deckshell.js) with wall modules placed automatically down every wall run:
//   - one shared detail image (CK.atlas: a 2048 px texture atlas, its normal map worked out from a height image painted
//     alongside it) that every module's faces sample: panel bays, the dark lower band, frames, vents, hatches, lockers,
//     the LCARS-style wall displays (peach and lilac). Painted from a palette, so the engineering look (part 2) is the
//     same painter with another palette;
//   - each wall run split at its corners into spans, each span into bays of about 2.4 m (slim frames between them);
//     every bay a module: the lower band, a thin accent rail, the upper panels (six variants), a cornice with a glowing
//     cove under it, the base with its lit kick strip; and maybe a feature: a wall display, a status panel, a vent, a
//     low return vent, an access hatch, a conduit bay, a fire point (extinguisher niche and alarm), a sidearms locker or
//     a Jefferies tube hatch. Which one comes from seeded rules: the deck (busier on the living and working decks
//     2-7, calmer below), the room behind the wall (machinery gets conduit and hatches, cabins stay calm, offices and
//     labs get displays), nearness to junctions and lifts (displays), fire points every 15 m or so, sidearms lockers
//     near security; shipCorridorGraph's wall slots are honoured first. A door's flank gets its control panel; a run
//     that ends at an opening gets an end-cap frame.
//   - the ceiling: one continuous light strip down every corridor's centreline in a dark channel, coffer ribs from
//     every wall frame in to the channel.
// The modules are built in the wall's own frame (u along the wall, y up, d out into the corridor) and bent onto the
// wall's line, so they follow the rings' curves exactly. Everything is merged per material (the kit: detail image, lit;
// the displays and small lights: detail image, unlit; the coves; the kick strips; the light strip), so a sector costs
// five draws for all of its corridor; deckShellSectors cuts them up afterwards.
'use strict';

const CK = { atlas: null };
const CK_DENSITY = { 2: 0.31, 3: 0.31, 4: 0.31, 5: 0.31, 6: 0.3, 7: 0.26, 8: 0.19, 9: 0.17, 10: 0.14 }; // features per bay
// the two looks (Designer, Nov 29): the saucer's crew look, warm and bright; the engineering hull's (plan m >= 100), dark
// gunmetal with amber lines and amber-on-black displays, as main engineering
const CK_PAL = {
  crew: { up: '#8d8371', lo: '#37342f', met: '#56534e', metD: '#2f2d2a', met2: '#7d7a74', frame: '#4b4844', grime: 'rgba(40,30,20,', plate: '#9d9588', band: '#8e877b', ink: 'rgba(40,34,28,0.75)',
    rail: ['#f2b88a', '#b8743f'], corn: '#56534e', bezel: ['#1d1c1a', '#2c2a27'] },
  eng: { up: '#42464c', lo: '#1c1e21', met: '#3a3d41', metD: '#1c1e21', met2: '#5d6166', frame: '#2c2f33', grime: 'rgba(0,0,0,', plate: '#6c7076', band: '#3b3e43', ink: 'rgba(242,154,60,0.85)',
    rail: ['#ffcf8a', '#d2802c'], corn: '#33363a', bezel: ['#141518', '#22252a'], eng: true },
};
// the cells painted once per look (the engineering ones carry an 'e' in front: eUP0, eRAIL, ...)
const CK_LOOKED = ['CEILD', 'UP0', 'UP1', 'UP2', 'UP3', 'UP4', 'UP5', 'LO0', 'LO1', 'LO2', 'RAIL', 'BASE', 'CORN', 'MET', 'MET2', 'FRAME', 'STATUS', 'KEYPAD', 'BEZEL', 'ALCB'];
const CK_LOOKSET = new Set(CK_LOOKED);

// ---------- moving parts, at no cost per frame (part 3, Nov 29; Designer: "gently live, nearby only") ----------
// A drawn image's alpha channel marks the pixels that move: 230-253 blink (the code sets the phase), 205-229 pulse
// softly (phase), 160-204 sweep (the code is the pixel's place across the element, so a light runs along it). The
// materials' shader (CK_ANIM_PATCH) does it from one time uniform (CK_T, set each frame in render.js): nothing is
// redrawn or sent to the graphics chip again, and only the screens drawn (your sector and those it sees) cost anything.
const CK_T = { value: 0 };
const CK_ANIM_PATCH = { uniforms: { uCkT: CK_T }, decl: 'uniform float uCkT;\n', at: { map_fragment: `#ifdef USE_MAP
  { float ka = sampledDiffuseColor.a * 255.0, kf = 1.0;
    if (ka < 253.5) {
      if (ka >= 229.5) kf = 0.28 + 0.72 * step(0.38, fract(uCkT * 0.55 + (ka - 230.0) / 24.0));
      else if (ka >= 204.5) kf = 0.66 + 0.34 * sin(uCkT * 1.85 + (ka - 205.0) / 24.0 * 6.2832);
      else if (ka >= 159.5) { float kx = (ka - 160.0) / 44.0, kp = fract(uCkT * 0.22) * 1.4 - 0.2; kf = 0.72 + 0.9 * exp(-pow((kx - kp) * 7.5, 2.0)); }
    }
    diffuseColor.rgb *= kf; diffuseColor.a = 1.0; }
#endif` } };
// subtle close-up LCD micro-pixel grid (atlas-safe: no whole-texture vignette, matching Bridge glass up close)
const CK_PIXEL_PATCH = { at: { map_fragment: `#ifdef USE_MAP
  { vec2 ktp = vMapUv * vec2(textureSize(map, 0)); vec2 kfw = fwidth(ktp);
    float kfade = 1.0 - smoothstep(0.16, 0.52, max(kfw.x, kfw.y));
    if (kfade > 0.01) {
      vec2 kf2 = fract(ktp);
      float kcell = smoothstep(0.0, 0.16, kf2.x) * smoothstep(1.0, 0.84, kf2.x) * smoothstep(0.0, 0.2, kf2.y) * smoothstep(1.0, 0.8, kf2.y);
      vec3 ksub = vec3(step(kf2.x, 0.333), step(0.333, kf2.x) * step(kf2.x, 0.667), step(0.667, kf2.x));
      diffuseColor.rgb *= mix(vec3(1.0), (0.38 + 0.84 * kcell) * mix(vec3(1.0), 0.55 + 1.35 * ksub, 0.32), kfade * 0.72);
    } }
#endif` } };
const ckAnim = (m) => patchMat(m, 'ckanim', CK_ANIM_PATCH);
const ckScreenMat = (m) => patchMat(ckAnim(m), 'ckpix', CK_PIXEL_PATCH);
// mark a rectangle of a drawn image as moving (kind 'blink', 'pulse' or 'sweep'; ph 0-1 the phase)
function ckMark(g, x, y, w, h, kind, ph) {
  x = Math.max(0, Math.round(x)); y = Math.max(0, Math.round(y)); w = Math.round(w); h = Math.round(h); if (w < 1 || h < 1) return;
  const d = g.getImageData(x, y, w, h), D = d.data, base = kind === 'blink' ? 230 : 205, p = Math.min(23, Math.round(23 * ((ph || 0) % 1)));
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) D[(j * w + i) * 4 + 3] = kind === 'sweep' ? 160 + Math.round(44 * i / Math.max(1, w - 1)) : base + p;
  g.putImageData(d, x, y);
}

// ---------- the corridor screens (part 3, Nov 29; Designer: a high-quality LCARS makeover showing real ship information) ----------
// Every wall display shows something true about where it hangs, drawn once when the deck is built into one image for
// the deck (cells 512 x 288, drawn at full size on phones too):
//   map: by a junction or a lift, the corridors round you from the plan, turned so the way you face is up, the lifts
//        with their numbers, and a blinking "you are here"; beside it the nearest lifts along the corridors;
//   dir: elsewhere, the section's directory: the rooms whose doors are in this section, like rooms grouped, and the
//        nearest lifts with their distance along the corridors;
//   sys: one in three, the section's life support or power (shared, a few per look).
// At most CK_SCR_MAX cells a deck; past that a display shows a systems screen.
const CK_SCR_MAX = 32;
const CK_SCR_PAL = {
  crew: { a: '#E8A06A', b: '#D9B07E', c: '#B693C4', d: '#7E5C8E', e: '#F2C88F', f: '#8ECFD0', t: '#F5E6CF', dim: '#9A8678', ok: '#8DBF84', map: '#5d4a66', mapE: '#B693C4', map2: '#8a7598' },
  eng: { a: '#F29A3C', b: '#E8A06A', c: '#6FB4FF', d: '#C9683A', e: '#F2C88F', f: '#8FC8FF', t: '#F2E0C8', dim: '#9c7a58', ok: '#8DBF84', map: '#5a3e26', mapE: '#F29A3C', map2: '#9a6a3c' },
};
// Bridge/CIC-grade LCARS frame: top elbow, segmented micro-bars, 4 coded sidebar blocks with live tick, bottom elbow & telemetry tag
function ckScrFrame(g, x, y, w, h, P, title, code, seed) {
  const r = mulberry(seed), pad = 8, colW = 72, barH = 18, ext = 24;
  g.fillStyle = '#000'; g.fillRect(x, y, w, h);
  g.font = `600 21px ${DISP}`; const tw = Math.min(w * 0.52, g.measureText(title).width), tEnd = x + w - pad - 16, barEnd = tEnd - tw - 10;
  const seg = Math.max(colW + 34, (barEnd - x - pad) * 0.48); elbow(g, x + pad, y + pad, colW, barH, seg, ext, true, P.a);
  let bx = x + pad + seg + 4; const rem = barEnd - bx;
  [[P.b, 0.34], [P.c, 0.32], [P.e, 0.16], [P.d, 0.18]].forEach(([c, f]) => { const bw = rem * f - 4; if (bw > 5) { g.fillStyle = c; g.fillRect(bx, y + pad, bw, barH); bx += bw + 4; } });
  g.fillStyle = P.a; g.textAlign = 'right'; g.textBaseline = 'top'; g.fillText(title, tEnd, y + pad - 3, w * 0.52);
  g.fillStyle = P.e; g.beginPath(); g.roundRect(x + w - pad - 11, y + pad, 11, barH, [0, 8, 8, 0]); g.fill();
  // sidebar: 4 coded LCARS blocks with tiny serial codes and one gently pulsing indicator
  const c0 = y + pad + barH + ext + 4, c1 = y + h - pad - barH - ext - 4; let cy = c0;
  [[P.b, 0.28], [P.d, 0.25], [P.c, 0.24], [P.e, 0.23]].forEach(([c, f], idx) => { const bh = (c1 - c0) * f - 4;
    g.fillStyle = c; g.fillRect(x + pad, cy, colW, bh);
    g.fillStyle = '#000'; g.font = `700 11px ${DISP}`; g.textAlign = 'right'; g.textBaseline = 'bottom';
    g.fillText(String(10 + Math.floor(r() * 89)) + '-' + String(1000 + Math.floor(r() * 8999)), x + pad + colW - 5, cy + bh - 3);
    if (idx === 1) { g.fillStyle = P.a; g.fillRect(x + pad + 4, cy + 4, 14, 4); ckMark(g, x + pad + 4, cy + 4, 14, 4, 'pulse', (seed % 11) / 11); }
    cy += bh + 4; });
  elbow(g, x + pad, y + h - pad, colW, barH, (w - pad * 2) * 0.32, ext, false, P.c);
  const b2 = x + pad + (w - pad * 2) * 0.32 + 4, bRem = x + w - pad - b2;
  g.fillStyle = P.d; g.fillRect(b2, y + h - pad - barH, bRem * 0.34, barH);
  g.fillStyle = P.a; g.fillRect(b2 + bRem * 0.34 + 4, y + h - pad - barH, bRem * 0.22, barH);
  const endX = b2 + bRem * 0.56 + 8, endW = x + w - pad - endX;
  g.fillStyle = P.b; g.beginPath(); g.roundRect(endX, y + h - pad - barH, endW, barH, [0, 8, 8, 0]); g.fill();
  g.fillStyle = '#000'; g.font = `700 13px ${DISP}`; g.textAlign = 'right'; g.textBaseline = 'middle'; g.fillText(code, x + w - pad - 8, y + h - pad - barH / 2 + 1);
  return { x0: x + pad + colW + 12, y0: y + pad + barH + 8, x1: x + w - pad - 4, y1: y + h - pad - barH - 8 };
}
// helper: segmented LCARS LED meter bar (looks crisp and unmistakably Starfleet)
function ckSegBar(g, x, y, w, h, frac, col, bg) {
  const segs = Math.max(6, Math.min(14, Math.floor(w / 9))), gap = 2, sw = (w - (segs - 1) * gap) / segs, lit = Math.round(segs * frac);
  for (let i = 0; i < segs; i++) { g.fillStyle = i < lit ? col : (bg || '#19141f'); g.fillRect(x + i * (sw + gap), y, sw, h); }
}
function ckFit(g, t, wt, sz, maxW) { let s = sz; g.font = `${wt} ${s}px ${DISP}`; while (s > 9 && g.measureText(t).width > maxW) { s--; g.font = `${wt} ${s}px ${DISP}`; } }
// lift rows: "LIFT 3  ·  45 M" (shared by the map and the directory)
function ckLiftRows(g, x, y, w, P, lifts, rh) {
  lifts.forEach((l, i) => { const yy = y + i * rh; g.fillStyle = P.c; g.beginPath(); g.roundRect(x, yy, 58, rh - 6, (rh - 6) / 2); g.fill();
    g.fillStyle = '#000'; g.font = `700 14px ${DISP}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('LIFT ' + l.no, x + 29, yy + (rh - 6) / 2 + 1);
    g.fillStyle = P.t; g.font = `600 16px ${DISP}`; g.textAlign = 'right'; g.fillText(l.d + ' M', x + w, yy + (rh - 6) / 2 + 1); });
}
function ckScrMap(g, x, y, w, h, P, M) {
  const R = ckScrFrame(g, x, y, w, h, P, 'DECK ' + M.n + ' · YOU ARE HERE', M.n + '-' + M.sec, M.seed), mw = (R.x1 - R.x0) * 0.66, mx = R.x0, my = R.y0, mh = R.y1 - R.y0;
  const s = mh / 40, cx = mx + mw / 2, cy = my + mh * 0.64, f = M.f, rt = [-f[1], f[0]];
  const T = (p) => { const dx = p[0] - M.c[0], dz = p[1] - M.c[1]; return [cx + (dx * rt[0] + dz * rt[1]) * s, cy - (dx * f[0] + dz * f[1]) * s]; };
  g.save(); g.beginPath(); g.rect(mx, my, mw, mh); g.clip(); g.fillStyle = '#0b0a0d'; g.fillRect(mx, my, mw, mh);
  g.strokeStyle = 'rgba(182,147,196,0.10)'; g.lineWidth = 1; for (let i = -4; i <= 4; i++) { g.beginPath(); g.moveTo(cx + i * 10 * s, my); g.lineTo(cx + i * 10 * s, my + mh); g.stroke(); g.beginPath(); g.moveTo(mx, cy + i * 10 * s); g.lineTo(mx + mw, cy + i * 10 * s); g.stroke(); }
  g.fillStyle = P.map; g.strokeStyle = P.mapE; g.lineWidth = 1.5;
  M.pcs.forEach((q) => { g.beginPath();
    if (q.ring) { const c = T(M.ringC); g.arc(c[0], c[1], q.ring[1] * s, 0, Math.PI * 2); g.moveTo(c[0] + q.ring[0] * s, c[1]); g.arc(c[0], c[1], q.ring[0] * s, 0, Math.PI * 2, true); }
    else if (q.poly) q.poly.forEach((p, i) => { const t = T([p[1], p[0] - 64]); i ? g.lineTo(t[0], t[1]) : g.moveTo(t[0], t[1]); });
    g.closePath(); g.fill('evenodd'); });
  M.hand.forEach(([a, b, c, d]) => { g.beginPath(); [[a, c], [b, c], [b, d], [a, d]].forEach((p, i) => { const t = T([p[1], p[0] - 64]); i ? g.lineTo(t[0], t[1]) : g.moveTo(t[0], t[1]); }); g.closePath(); g.fill(); });
  M.lifts.forEach((l) => { const t = T(l.p); g.fillStyle = P.c; g.fillRect(t[0] - 8, t[1] - 8, 16, 16); g.fillStyle = '#000'; g.font = `700 13px ${DISP}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(l.no), t[0], t[1] + 1); });
  // you are here: a dot, a facing wedge (up) and a ring, the dot blinking
  g.fillStyle = P.e; g.beginPath(); g.moveTo(cx, cy - 16); g.lineTo(cx - 7, cy - 5); g.lineTo(cx + 7, cy - 5); g.fill();
  g.strokeStyle = P.e; g.lineWidth = 2; g.beginPath(); g.arc(cx, cy, 11, 0, 7); g.stroke(); g.fillStyle = P.a; g.beginPath(); g.arc(cx, cy, 6, 0, 7); g.fill();
  g.restore(); ckMark(g, cx - 13, cy - 13, 26, 26, 'blink', M.seed % 7 / 7);
  // beside it: the label and the nearest lifts
  const lx = R.x0 + mw + 12, lw = R.x1 - lx; g.fillStyle = P.e; g.font = `600 15px ${DISP}`; g.textAlign = 'left'; g.textBaseline = 'top'; g.fillText('SECTION ' + M.sec, lx, R.y0);
  ckFit(g, M.place, 600, 15, lw); g.fillStyle = P.t; g.fillText(M.place, lx, R.y0 + 20); g.fillStyle = P.dim; g.font = `600 12px ${DISP}`; g.fillText('NEAREST LIFTS', lx, R.y0 + 48);
  ckLiftRows(g, lx, R.y0 + 66, lw, P, M.liftD.slice(0, 3), 28);
  g.fillStyle = P.dim; g.font = `600 11px ${DISP}`; g.textBaseline = 'bottom'; g.fillText('10 M GRID · FACING UP', lx, R.y1);
}
function ckScrDir(g, x, y, w, h, P, D) {
  const R = ckScrFrame(g, x, y, w, h, P, 'SECTION ' + D.sec + ' · DIRECTORY', D.n + '-' + D.sec, D.seed), cw = (R.x1 - R.x0 - 12) / 2, rh = 22;
  g.fillStyle = '#120e16'; g.fillRect(R.x0, R.y0, R.x1 - R.x0, 20);
  g.fillStyle = P.e; g.font = `600 14px ${DISP}`; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText('DECK ' + D.n + ' · ' + D.place, R.x0 + 6, R.y0 + 11);
  g.fillStyle = P.ok; g.beginPath(); g.arc(R.x1 - 10, R.y0 + 10, 4, 0, 7); g.fill(); ckMark(g, R.x1 - 15, R.y0 + 5, 10, 10, 'pulse', (D.seed % 9) / 9);
  const maxR = Math.floor((R.y1 - R.y0 - 26 - 62) / rh) * 2, list = D.rooms.slice(0, maxR);
  list.forEach((rm, i) => { const col = i % 2, row = Math.floor(i / 2), xx = R.x0 + col * (cw + 12), yy = R.y0 + 26 + row * rh;
    if (row % 2 === 1) { g.fillStyle = 'rgba(255,255,255,0.03)'; g.fillRect(xx, yy - 1, cw, rh - 2); }
    g.fillStyle = [P.b, P.c, P.a, P.e][(i + row) % 4]; g.beginPath(); g.roundRect(xx, yy, 64, rh - 5, (rh - 5) / 2); g.fill();
    g.fillStyle = '#000'; ckFit(g, rm.code, 700, 12, 56); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(rm.code, xx + 32, yy + (rh - 5) / 2 + 1);
    g.fillStyle = P.t; ckFit(g, rm.name, 600, 14, cw - 72); g.textAlign = 'left'; g.fillText(rm.name, xx + 70, yy + (rh - 5) / 2 + 1); });
  if (D.rooms.length > maxR) { g.fillStyle = P.dim; g.font = `600 11px ${DISP}`; g.textAlign = 'right'; g.textBaseline = 'middle'; g.fillText('+ ' + (D.rooms.length - maxR) + ' MORE', R.x1 - 22, R.y0 + 11); }
  if (!D.rooms.length) { g.fillStyle = P.dim; g.font = `600 15px ${DISP}`; g.textAlign = 'left'; g.textBaseline = 'top'; g.fillText('TRANSIT CORRIDOR · NO COMPARTMENTS', R.x0, R.y0 + 30); }
  const ly = R.y1 - 54; g.fillStyle = P.d; g.fillRect(R.x0, ly - 5, R.x1 - R.x0, 1);
  g.fillStyle = P.dim; g.font = `600 12px ${DISP}`; g.textAlign = 'left'; g.textBaseline = 'top'; g.fillText('NEAREST LIFTS', R.x0, ly + 2);
  D.liftD.slice(0, 2).forEach((l, i) => ckLiftRows(g, R.x0 + 106 + i * (cw - 36), ly, cw - 54, P, [l], 28));
  g.fillStyle = '#18121f'; g.fillRect(R.x0, R.y1 - 14, R.x1 - R.x0, 10); g.fillStyle = P.e; g.fillRect(R.x0 + 2, R.y1 - 12, R.x1 - R.x0 - 4, 6); ckMark(g, R.x0 + 2, R.y1 - 12, R.x1 - R.x0 - 4, 6, 'sweep');
}
// 4 Bridge/CIC-grade systems displays: 0 Life Support, 1 EPS Power Grid, 2 Ship Systems MSD, 3 Sensor & Tactical Sweep
function ckScrSys(g, x, y, w, h, P, S) {
  const k = S.k % 4, r = mulberry(S.seed);
  if (k === 2) {
    // Ship Systems MSD Cross-Section (miniature Bridge Master Systems Display)
    const R = ckScrFrame(g, x, y, w, h, P, 'MASTER SYSTEMS · DECK ' + S.n, S.n + '-MSD', S.seed);
    const mw = (R.x1 - R.x0) * 0.64, mx = R.x0, my = R.y0, mh = R.y1 - R.y0;
    g.fillStyle = '#09080c'; g.fillRect(mx, my, mw, mh - 14);
    g.strokeStyle = 'rgba(182,147,196,0.12)'; g.lineWidth = 1;
    for (let i = 1; i < 6; i++) { g.beginPath(); g.moveTo(mx + mw * i / 6, my); g.lineTo(mx + mw * i / 6, my + mh - 14); g.stroke(); }
    for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(mx, my + (mh - 14) * i / 4); g.lineTo(mx + mw, my + (mh - 14) * i / 4); g.stroke(); }
    // authentic Bastion-class USS Santa Fe (EV-0408) cutaway + dorsal plan from SHIPGEO / shipSide / shipPlan
    const boxH = mh - 14;
    g.fillStyle = P.e; g.font = `700 10px ${DISP}`; g.textAlign = 'left'; g.textBaseline = 'top'; g.fillText('USS SANTA FE · EV-0408', mx + 6, my + 4);
    g.fillStyle = P.dim; g.font = `600 9px ${DISP}`; g.textAlign = 'right'; g.fillText('BASTION CLASS', mx + mw - 6, my + 5);
    if (typeof shipSide === 'function' && typeof SHIPGEO !== 'undefined') {
      const sc = Math.min((mw - 20) / 206, (boxH * 0.44) / 44);
      const X = (m) => mx + (mw - 202 * sc) * 0.5 + m * sc;
      const Y = (d) => my + 24 + (d + 7) * sc;
      const Sside = shipSide(X, Y);
      const pHull = new Path2D(Sside.hull), pSpine = new Path2D(Sside.spine), pArch = new Path2D(Sside.arch);
      const pTur = new Path2D(Sside.pod); pTur.addPath(new Path2D(Sside.launchers));
      const pSpar = new Path2D(Sside.spar), pNac = new Path2D(Sside.nacelle);
      const union = [pNac, pHull, pSpine, pArch, pTur];
      g.save();
      g.lineJoin = 'round'; g.strokeStyle = P.t; g.lineWidth = 2.4; union.forEach((p) => g.stroke(p));
      g.fillStyle = '#120d12'; union.forEach((p) => g.fill(p));
      const kc = { w: P.a, l: P.f || P.c, s: P.c, x: P.b, e: P.e };
      const paintDecks = () => {
        g.fillStyle = '#1b141c'; g.fillRect(X(-2), Y(-8), 206 * sc, 52 * sc);
        SHIPGEO.rooms.forEach((rs, di) => {
          const y0 = Y(di * 3.5) + 0.6, y1 = Y((di + 1) * 3.5) - 0.5, mid = (y0 + y1) * 0.5;
          rs.forEach(([a, b, , st, kind, side]) => {
            const ry0 = side === 'p' ? mid + 0.3 : y0, ry1 = side === 's' ? mid - 0.3 : y1;
            g.fillStyle = st === 'w' ? P.a : (kc[kind] || P.c);
            g.globalAlpha = st === 'w' ? 0.9 : 0.62;
            g.fillRect(X(a) + 0.3, ry0, Math.max(1, (b - a) * sc - 0.6), Math.max(1, ry1 - ry0));
          });
        });
        g.globalAlpha = 1;
        // active deck highlight band across hull
        const ay0 = Y((S.n - 1) * 3.5), ay1 = Y(S.n * 3.5);
        g.fillStyle = 'rgba(247,209,138,0.44)'; g.fillRect(X(-2), ay0, 206 * sc, Math.max(2, ay1 - ay0));
        // crisp deck separators + bulkheads
        g.fillStyle = '#060508';
        for (let d = 0; d <= 10; d++) g.fillRect(X(-2), Y(d * 3.5) - 0.45, 206 * sc, 0.9);
        g.fillStyle = 'rgba(0,0,0,0.45)';
        for (let m = 20; m < 200; m += 20) g.fillRect(X(m), Y(-6), 0.7, 46 * sc);
        // turbolift shafts, computer core, EPS trunk, torpedo tubes, warp core
        g.fillStyle = P.t; g.fillRect(X(70.3), Y(0.4), 2.1 * sc, Y(21) - Y(0.4)); g.fillRect(X(125.4), Y(7), 2.2 * sc, Y(35) - Y(7));
        g.fillStyle = P.f || '#8ECFD0'; g.fillRect(X(108), Y(8.2), 14 * sc, 9 * sc);
        g.fillStyle = P.e; g.fillRect(X(20), Y(19.2), 123 * sc, 0.65 * sc);
        g.fillStyle = P.b; g.fillRect(X(6), Y(15.4), 16 * sc, 0.8 * sc); g.fillRect(X(6), Y(16.8), 16 * sc, 0.8 * sc);
        g.fillStyle = P.f || '#8ECFD0'; g.fillRect(X(144.2), Y(14.5), 3.6 * sc, Y(34.2) - Y(14.5));
      };
      [pHull, pSpine].forEach((p) => { g.save(); g.clip(p); paintDecks(); g.restore(); });
      // ghosted swept nacelle pylon
      g.save(); g.globalAlpha = 0.3; g.fillStyle = P.c; g.fill(pSpar); g.restore();
      g.save(); g.setLineDash([3, 2]); g.strokeStyle = P.f || P.c; g.lineWidth = 0.9; g.stroke(pSpar); g.restore();
      // rollbar arch, weapons pod & launchers, nacelle coils & Bussard cap
      g.save(); g.clip(pArch); g.fillStyle = P.c; g.fillRect(X(102), Y(-4), 34 * sc, 22 * sc); g.restore();
      g.save(); g.clip(pTur); const WP = SHIPGEO.wpod;
      g.fillStyle = P.f || P.c; g.fillRect(X(WP.m[0]), Y(WP.d - WP.h), (WP.m[1] - WP.m[0]) * sc, 2 * WP.h * sc);
      g.fillStyle = P.b; SHIPGEO.launchers.forEach(([a, b, , d, , lh]) => g.fillRect(X(a), Y(d - lh), (b - a) * sc, 2 * lh * sc));
      g.restore();
      g.save(); g.clip(pNac); const N = SHIPGEO.nacelle;
      g.fillStyle = P.f || '#8ECFD0'; g.fillRect(X(N.m0 - 2), Y(N.d - 4.5), 94 * sc, 9 * sc);
      g.fillStyle = P.c; g.fillRect(X(N.m0 - 2), Y(N.d + 1.4), 94 * sc, 3.2 * sc);
      g.fillStyle = P.e; for (let i = 0; i < 12; i++) g.fillRect(X(N.m0 + 11 + i * 6.0), Y(N.d - 2.2), 2.8 * sc, 3.2 * sc);
      g.fillStyle = P.a; g.fillRect(X(N.m0 - 2), Y(N.d - 4.5), 6.5 * sc, 9 * sc);
      g.restore();
      // impulse tail + forward deflector + active deck pointer
      g.fillStyle = P.a; g.fillRect(X(196.4), Y(17), 3.0 * sc, Y(21) - Y(17));
      g.fillStyle = P.e; g.beginPath(); g.ellipse(X(9), Y(21.4), 4.2 * sc, 1.3 * sc, -0.25, 0, Math.PI * 2); g.fill();
      const dyMid = Y((S.n - 0.5) * 3.5);
      g.fillStyle = P.e; g.beginPath(); g.moveTo(mx + 3, dyMid - 3); g.lineTo(mx + 8, dyMid); g.lineTo(mx + 3, dyMid + 3); g.closePath(); g.fill();
      g.restore();
      // live pulse/blink overlays on warp core, Bussard collector, and forward deflector
      ckMark(g, X(143.5), Y(14), 5.0 * sc, Y(34.5) - Y(14), 'pulse', 0.25);
      ckMark(g, X(N.m0 - 1), Y(N.d - 4), 8 * sc, 8 * sc, 'pulse', 0.6);
      ckMark(g, X(5), Y(19.5), 8 * sc, 4 * sc, 'blink', 0.15);
      // lower dorsal plan view with shield envelope
      const divY = my + boxH * 0.53;
      g.fillStyle = 'rgba(182,147,196,0.25)'; g.fillRect(mx + 6, divY, mw - 12, 1);
      if (typeof shipPlan === 'function') {
        const ps = Math.min((mw - 42) / 214, (boxH * 0.34) / 108);
        const PX = (m) => mx + (mw - 200 * ps) * 0.5 + m * ps;
        const PZ = (z) => divY + (boxH - (divY - my) - 16) * 0.52 + z * ps;
        const Sp = shipPlan(PX, PZ);
        const plH = new Path2D(Sp.hull), plN = Sp.nacs.map((d) => new Path2D(d)), plS = Sp.spars.map((d) => new Path2D(d));
        g.save();
        // shield arcs & warp field rings
        g.strokeStyle = 'rgba(142,207,208,0.34)'; g.lineWidth = 1.4;
        [[-0.2, 0.2], [0.3, 0.7], [0.8, 1.2], [1.3, 1.7]].forEach(([a0, a1]) => {
          g.beginPath(); g.ellipse(PX(100), PZ(0), 107 * ps, 62 * ps, 0, a0 * Math.PI, a1 * Math.PI); g.stroke();
        });
        g.strokeStyle = 'rgba(182,147,196,0.22)'; g.lineWidth = 0.9;
        [-1, 1].forEach((sd) => { g.beginPath(); g.ellipse(PX(156), PZ(sd * 40), 46 * ps, 9 * ps, 0, 0, Math.PI * 2); g.stroke(); });
        const pUnion = [...plS, ...plN, plH];
        g.lineJoin = 'round'; g.strokeStyle = P.t; g.lineWidth = 1.8; pUnion.forEach((p) => g.stroke(p));
        g.fillStyle = '#151019'; pUnion.forEach((p) => g.fill(p));
        // saucer ring accents, spine, rollbar & weapons pod
        g.save(); g.clip(plH);
        g.strokeStyle = 'rgba(232,160,106,0.38)'; g.lineWidth = 0.8;
        [18, 30, 42].forEach((rr) => { g.beginPath(); g.ellipse(PX(58), PZ(0), rr * ps, rr * 0.88 * ps, 0, 0, Math.PI * 2); g.stroke(); });
        g.fillStyle = 'rgba(182,147,196,0.32)'; g.fill(new Path2D(Sp.spine));
        g.restore();
        g.strokeStyle = P.a; g.lineWidth = 1.4; Sp.rails.forEach((d) => g.stroke(new Path2D(d)));
        g.fillStyle = P.f || P.c; g.fill(new Path2D(Sp.wpod));
        g.restore();
      }
    }
    g.fillStyle = P.e; g.font = `600 9px ${DISP}`; g.textAlign = 'left'; g.textBaseline = 'top'; g.fillText('DECK ' + S.n + ' ACTIVE SECTOR', mx + 6, my + boxH - 12);
    g.fillStyle = P.dim; g.textAlign = 'right'; g.fillText('10 DECKS · 200 M', mx + mw - 6, my + boxH - 12);
    // right telemetry column
    const rx = mx + mw + 10, rw = R.x1 - rx;
    [['WARP CORE', '98.4 %', 0.88, P.f || P.c], ['IMPULSE', 'STBY', 0.42, P.b], ['SIF FIELD', '100 %', 0.96, P.a], ['IDF FIELD', '100 %', 0.92, P.c], ['EPS GRID', 'NOM', 0.78, P.e]].forEach(([lbl, val, fr, col], i) => {
      const yy = my + i * 32;
      g.fillStyle = col; g.beginPath(); g.roundRect(rx, yy, rw * 0.58, 16, 8); g.fill();
      g.fillStyle = '#000'; ckFit(g, lbl, 700, 11, rw * 0.52); g.textAlign = 'right'; g.textBaseline = 'middle'; g.fillText(lbl, rx + rw * 0.54, yy + 9);
      g.fillStyle = P.t; g.font = `600 12px ${DISP}`; g.textAlign = 'right'; g.fillText(val, R.x1, yy + 9);
      ckSegBar(g, rx, yy + 19, rw, 6, fr, col);
    });
    g.fillStyle = '#18121f'; g.fillRect(R.x0, R.y1 - 10, R.x1 - R.x0, 7); g.fillStyle = P.a; g.fillRect(R.x0 + 2, R.y1 - 9, R.x1 - R.x0 - 4, 5); ckMark(g, R.x0 + 2, R.y1 - 9, R.x1 - R.x0 - 4, 5, 'sweep');
    return;
  }
  if (k === 3) {
    // Sensor & Tactical Sweep Scope
    const R = ckScrFrame(g, x, y, w, h, P, 'SENSOR ARRAY · DECK ' + S.n, S.n + '-SR', S.seed);
    const mw = (R.x1 - R.x0) * 0.52, mx = R.x0, my = R.y0, mh = R.y1 - R.y0;
    const cx = mx + mw * 0.5, cy = my + (mh - 12) * 0.5, rad = Math.min(mw * 0.44, (mh - 18) * 0.46);
    g.fillStyle = '#08070c'; g.fillRect(mx, my, mw, mh - 12);
    [1, 0.68, 0.36].forEach((f, i) => { g.strokeStyle = i === 0 ? P.c : 'rgba(182,147,196,0.28)'; g.lineWidth = i === 0 ? 1.5 : 1; g.beginPath(); g.arc(cx, cy, rad * f, 0, Math.PI * 2); g.stroke(); });
    for (let a = 0; a < 8; a++) { const ang = a * Math.PI / 4; g.strokeStyle = 'rgba(182,147,196,0.18)'; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(ang) * rad, cy + Math.sin(ang) * rad); g.stroke(); }
    // sweeping wedge & blinking sensor contacts
    g.fillStyle = 'rgba(232,160,106,0.22)'; g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, rad, -1.1, -0.55); g.closePath(); g.fill();
    for (let i = 0; i < 4; i++) { const ang = r() * Math.PI * 2, d = (0.25 + r() * 0.62) * rad, px = cx + Math.cos(ang) * d, py = cy + Math.sin(ang) * d;
      g.fillStyle = i === 0 ? P.a : P.e; g.beginPath(); g.arc(px, py, i === 0 ? 4 : 3, 0, 7); g.fill(); ckMark(g, px - 5, py - 5, 10, 10, 'blink', i * 0.25); }
    g.fillStyle = P.ok; g.beginPath(); g.arc(cx, cy, 3.5, 0, 7); g.fill();
    g.fillStyle = P.dim; g.font = `600 10px ${DISP}`; g.textAlign = 'left'; g.textBaseline = 'top'; g.fillText('LONG RANGE · 12 LY', mx + 5, my + 4);
    // right bands
    const rx = mx + mw + 12, rw = R.x1 - rx;
    [['SUBSPACE', '0.94', 0.84, P.c], ['OPTICAL', '1.00', 0.92, P.b], ['GRAVIMET', '0.71', 0.65, P.a], ['NAV DEFL', 'NOM', 0.88, P.f || P.c], ['COMM NET', 'LOCK', 0.76, P.e]].forEach(([lbl, val, fr, col], i) => {
      const yy = my + i * 32;
      g.fillStyle = col; g.beginPath(); g.roundRect(rx, yy, 74, 17, 8.5); g.fill();
      g.fillStyle = '#000'; ckFit(g, lbl, 700, 11, 64); g.textAlign = 'right'; g.textBaseline = 'middle'; g.fillText(lbl, rx + 68, yy + 9);
      g.fillStyle = P.t; g.font = `600 13px ${DISP}`; g.textAlign = 'right'; g.fillText(val, R.x1, yy + 9);
      ckSegBar(g, rx, yy + 20, rw, 6, fr, col);
    });
    g.fillStyle = '#18121f'; g.fillRect(R.x0, R.y1 - 9, R.x1 - R.x0, 7); g.fillStyle = P.c; g.fillRect(R.x0 + 2, R.y1 - 8, R.x1 - R.x0 - 4, 5); ckMark(g, R.x0 + 2, R.y1 - 8, R.x1 - R.x0 - 4, 5, 'sweep');
    return;
  }
  const pw = k === 0, R = ckScrFrame(g, x, y, w, h, P, pw ? 'LIFE SUPPORT · DECK ' + S.n : 'EPS POWER GRID · DECK ' + S.n, S.n + (pw ? '-LS' : '-PD'), S.seed);
  const rows = pw ? [['O2 LEVEL', '21.0 %'], ['PRESSURE', '101.3 KPA'], ['TEMP', '21.4 C'], ['HUMIDITY', '41 %'], ['CO2 SCRB', '0.04 %'], ['GRAVITY', '1.00 G']] : [['EPS MAIN', '62 %'], ['EPS AUX', '18 %'], ['LIGHTING', '31 %'], ['LIFE SUPP', '44 %'], ['REPLICAT', '12 %'], ['SHIELD', '07 %']];
  const lw = (R.x1 - R.x0) * 0.58, rh = (R.y1 - R.y0) / rows.length;
  rows.forEach(([lbl, v], i) => { const yy = R.y0 + i * rh; const col = [P.a, P.c, P.b, P.e, P.c, P.a][i];
    g.fillStyle = col; g.beginPath(); g.roundRect(R.x0, yy + 2, 92, rh - 7, (rh - 7) / 2); g.fill();
    g.fillStyle = '#000'; ckFit(g, lbl, 700, 12, 80); g.textAlign = 'right'; g.textBaseline = 'middle'; g.fillText(lbl, R.x0 + 86, yy + rh / 2 - 1);
    const bx = R.x0 + 98, bw = lw - 98 - 64, f = 0.35 + r() * 0.58;
    ckSegBar(g, bx, yy + rh / 2 - 5, bw, 10, f, i === 2 ? P.c : col);
    if (i === 0) ckMark(g, bx, yy + rh / 2 - 5, bw * f, 10, 'sweep');
    g.fillStyle = P.t; g.font = `600 14px ${DISP}`; g.textAlign = 'right'; g.fillText(v, R.x0 + lw, yy + rh / 2); });
  // right monitor: dual trace waveform + telemetry status pills
  const tx = R.x0 + lw + 12, tw = R.x1 - tx, ty = R.y0, th = R.y1 - R.y0;
  g.fillStyle = '#09070d'; g.fillRect(tx, ty, tw, th - 14);
  g.strokeStyle = 'rgba(182,147,196,0.16)'; g.lineWidth = 1;
  for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(tx, ty + (th - 14) * i / 4); g.lineTo(tx + tw, ty + (th - 14) * i / 4); g.stroke(); }
  for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(tx + tw * i / 4, ty); g.lineTo(tx + tw * i / 4, ty + th - 14); g.stroke(); }
  g.strokeStyle = pw ? P.c : P.a; g.lineWidth = 2.2; g.beginPath(); for (let i = 0; i <= 48; i++) { const px = tx + tw * i / 48, py = ty + (th - 20) * (0.48 - 0.26 * Math.sin(i * 0.37 + S.seed) * (0.6 + 0.4 * Math.sin(i * 0.11))); i ? g.lineTo(px, py) : g.moveTo(px, py); } g.stroke();
  g.strokeStyle = pw ? P.e : P.c; g.lineWidth = 1.4; g.beginPath(); for (let i = 0; i <= 48; i++) { const px = tx + tw * i / 48, py = ty + (th - 20) * (0.62 - 0.16 * Math.cos(i * 0.25 + S.seed * 1.7)); i ? g.lineTo(px, py) : g.moveTo(px, py); } g.stroke();
  g.fillStyle = P.ok; g.beginPath(); g.roundRect(tx + 6, ty + 6, 56, 14, 7); g.fill();
  g.fillStyle = '#000'; g.font = `700 10px ${DISP}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('NOMINAL', tx + 34, ty + 14);
  ckMark(g, tx + 6, ty + 6, 56, 14, 'pulse', 0.3);
  g.fillStyle = P.a; g.beginPath(); g.arc(tx + tw - 10, ty + 13, 4.5, 0, 7); g.fill(); ckMark(g, tx + tw - 16, ty + 7, 12, 12, 'blink', 0.5);
  g.fillStyle = '#18121f'; g.fillRect(tx, ty + th - 9, tw, 7); g.fillStyle = P.e; g.fillRect(tx + 2, ty + th - 8, tw - 4, 5); ckMark(g, tx + 2, ty + th - 8, tw - 4, 5, 'sweep');
}
// the whole deck, bow up (Designer, Nov 29): the hull's outline, every room dim, the main rooms brighter and named, the
// corridors, the lifts numbered, and (o.you: { x, z, f }) a you-are-here with an arrow for the way you face; o.route:
// world points of a route to draw. Plan [m, x] is world (x, z = m - 64); bow (small m) up, starboard (+x) right.
// Shared by the wall map panels (corrkit) and the navigator (nav.js). Returns the transform, for callers to draw over it.
function ckDeckMap(g, x, y, w, h, n, P, o) {
  o = o || {}; const F = shipFloorPlan(n), O = shipDeckOutline(n), pcs = F.corr.pieces, [cm, cx0] = F.P.c;
  let b = [1e9, -1e9, 1e9, -1e9]; O.poly.floor.forEach((pl) => pl.forEach(([m, xx]) => { b = [Math.min(b[0], m), Math.max(b[1], m), Math.min(b[2], xx), Math.max(b[3], xx)]; }));
  const s = Math.min(w / (b[3] - b[2] + 4), h / (b[1] - b[0] + 4)), mx = (b[0] + b[1]) / 2, xx0 = (b[2] + b[3]) / 2, ox = x + w / 2, oy = y + h / 2;
  const T = (m, xx) => [ox + (xx - xx0) * s, oy + (m - mx) * s], Tw = (p) => T(p[1] + 64, p[0]);
  const path = (pl) => { g.beginPath(); pl.forEach(([m, xx], i) => { const t = T(m, xx); i ? g.lineTo(t[0], t[1]) : g.moveTo(t[0], t[1]); }); g.closePath(); };
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  O.poly.floor.forEach((pl) => { path(pl); g.fillStyle = '#141018'; g.fill(); g.strokeStyle = P.d; g.lineWidth = 1.5; g.stroke(); });
  F.spaces.forEach((sp) => { if (!sp.poly || sp.poly.length < 3 || sp.t === 'c' || sp.t === 'v') return; path(sp.poly); g.fillStyle = sp.type === 'hero' ? '#3a2d45' : sp.t === 'lift' ? '#2a2333' : '#241d2b'; g.fill();
    g.strokeStyle = '#0b090d'; g.lineWidth = 1; g.stroke(); });
  g.fillStyle = P.map2 || '#8a7598';
  pcs.forEach((q) => { g.beginPath();
    if (q.ring) { const c = T(cm, cx0); g.arc(c[0], c[1], q.ring[1] * s, 0, Math.PI * 2); g.moveTo(c[0] + q.ring[0] * s, c[1]); g.arc(c[0], c[1], q.ring[0] * s, 0, Math.PI * 2, true); g.fill('evenodd'); }
    else if (q.poly) { path(q.poly); g.fill(); } });
  (o.hand || []).forEach(([a, c, d, e]) => { path([[a, d], [c, d], [c, e], [a, e]]); g.fill(); });
  // the main rooms named, where the name fits without crossing another
  const taken = []; g.font = `600 ${o.small ? 9 : 11}px ${DISP}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  F.spaces.filter((sp) => sp.type === 'hero' && sp.poly && sp.poly.length > 2).forEach((sp) => { let c = [0, 0]; sp.poly.forEach((p) => { c[0] += p[0]; c[1] += p[1]; }); c = [c[0] / sp.poly.length, c[1] / sp.poly.length];
    const t = T(c[0], c[1]), nm = ckShort(sp.n), tw = g.measureText(nm).width + 4, r = [t[0] - tw / 2, t[1] - 7, t[0] + tw / 2, t[1] + 7];
    if (r[0] < x || r[2] > x + w || taken.some((q) => !(r[2] < q[0] || r[0] > q[2] || r[3] < q[1] || r[1] > q[3]))) return; taken.push(r); g.fillStyle = P.t; g.fillText(nm, t[0], t[1] + 1); });
  // lifts
  F.spaces.filter((sp) => sp.t === 'lift' && sp.door).forEach((sp) => { const no = +(String(sp.id || '').match(/L(\d)$/) || [0, 0])[1]; if (!no) return; const t = T(sp.door[0], sp.door[1]), r = o.small ? 6 : 8;
    g.fillStyle = P.c; g.fillRect(t[0] - r, t[1] - r, 2 * r, 2 * r); g.fillStyle = '#000'; g.font = `700 ${o.small ? 10 : 12}px ${DISP}`; g.fillText(String(no), t[0], t[1] + 1); });
  if (o.route && o.route.length > 1) { g.strokeStyle = P.e; g.lineWidth = o.small ? 3 : 4; g.lineJoin = 'round'; g.lineCap = 'round'; g.beginPath(); o.route.forEach((p, i) => { const t = Tw(p); i ? g.lineTo(t[0], t[1]) : g.moveTo(t[0], t[1]); }); g.stroke();
    const e = Tw(o.route[o.route.length - 1]); g.fillStyle = P.e; g.beginPath(); g.arc(e[0], e[1], 6, 0, 7); g.fill(); }
  if (o.you) { const t = Tw([o.you.x, o.you.z]), f = o.you.f, a = Math.atan2(f[0], -f[1]), r = o.small ? 9 : 11;
    g.save(); g.translate(t[0], t[1]); g.rotate(a); g.fillStyle = P.e; g.beginPath(); g.moveTo(0, -r * 2.1); g.lineTo(-r * 0.75, -r * 0.6); g.lineTo(r * 0.75, -r * 0.6); g.fill(); g.restore();
    g.strokeStyle = P.e; g.lineWidth = 2.5; g.beginPath(); g.arc(t[0], t[1], r, 0, 7); g.stroke(); g.fillStyle = P.a; g.beginPath(); g.arc(t[0], t[1], r * 0.55, 0, 7); g.fill(); }
  g.restore();
  return { T, Tw, s };
}
// the wall map panel: tall, the deck bow up, you here, the way you face, and the bow marked
function ckScrDeck(g, x, y, w, h, P, D) {
  g.fillStyle = '#000'; g.fillRect(x, y, w, h); const pad = 8;
  elbow(g, x + pad, y + pad, 40, 18, w - 2 * pad - 30, 22, true, P.a); g.fillStyle = P.c; g.fillRect(x + w - pad - 24, y + pad, 24, 18);
  g.fillStyle = '#000'; g.font = `700 15px ${DISP}`; g.textAlign = 'right'; g.textBaseline = 'middle'; g.fillText('DECK ' + D.n + ' · ' + D.name, x + w - pad - 32, y + pad + 10);
  const mx = x + pad + 48, my = y + pad + 44, mw = w - 2 * pad - 52, mh = h - 2 * pad - 44 - 70;
  g.fillStyle = P.b; g.fillRect(x + pad, y + pad + 44, 40, mh * 0.45); g.fillStyle = P.d; g.fillRect(x + pad, y + pad + 48 + mh * 0.45, 40, mh * 0.3); g.fillStyle = P.c; g.fillRect(x + pad, y + pad + 52 + mh * 0.75, 40, mh * 0.25 - 4);
  g.fillStyle = '#000'; g.font = `700 12px ${DISP}`; g.textAlign = 'center'; g.fillText('BOW', x + pad + 20, y + pad + 58); g.beginPath(); g.moveTo(x + pad + 20, y + pad + 70); g.lineTo(x + pad + 12, y + pad + 82); g.lineTo(x + pad + 28, y + pad + 82); g.fill();
  const M = ckDeckMap(g, mx, my, mw, mh, D.n, P, { you: D.you, hand: D.hand });
  const t = M.Tw([D.you.x, D.you.z]); ckMark(g, t[0] - 13, t[1] - 13, 26, 26, 'blink', 0.1);
  // the legend: you are here, the section, the nearest lifts, and how to use it
  const ly = y + h - pad - 62; elbow(g, x + pad, y + h - pad, 40, 14, w - 2 * pad, 50, false, P.d);
  g.fillStyle = P.e; g.font = `700 16px ${DISP}`; g.textAlign = 'left'; g.textBaseline = 'top'; g.fillText('YOU ARE HERE', x + pad + 50, ly); g.fillStyle = P.t; g.font = `600 13px ${DISP}`; g.fillText('SECTION ' + D.sec + ' · ' + D.place, x + pad + 50, ly + 20);
  g.fillStyle = P.dim; g.font = `600 12px ${DISP}`; g.fillText(D.liftD.slice(0, 2).map((l) => 'LIFT ' + l.no + ' ' + l.d + ' M').join('  ·  '), x + pad + 50, ly + 37);
  g.fillStyle = P.a; g.beginPath(); g.roundRect(x + w - pad - 92, ly, 88, 30, 15); g.fill(); g.fillStyle = '#000'; g.font = `700 12px ${DISP}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('TOUCH: ROUTE', x + w - pad - 48, ly + 16);
  ckMark(g, x + w - pad - 92, ly, 88, 30, 'pulse', 0.4);
}
// one image for a deck's screens; cells: [{ kind, look, ... }]; returns { mat, uv(i, fx, fy), n }
function ckScreens(cells) {
  // cells of two sizes (the wall displays 512 x 288, the map panels 384 x 608), shelf-packed, tallest first
  const AW = 2048, rect = []; let x = 0, y = 0, rowH = 0;
  cells.map((c, i) => [i, c.kind === 'deck' ? 384 : 512, c.kind === 'deck' ? 608 : 288]).sort((a, b) => b[2] - a[2]).forEach(([i, w, h]) => { if (x + w > AW) { x = 0; y += rowH; rowH = 0; } rect[i] = [x, y, w, h]; x += w; rowH = Math.max(rowH, h); });
  const AH = Math.max(288, y + rowH), cv = cnv(AW, AH), g = cv.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, AW, AH);
  cells.forEach((c, i) => { const [x0, y0, w, h] = rect[i], P = CK_SCR_PAL[c.look]; g.save(); g.beginPath(); g.rect(x0, y0, w, h); g.clip();
    if (c.kind === 'deck') ckScrDeck(g, x0, y0, w, h, P, c); else if (c.kind === 'dir') ckScrDir(g, x0, y0, w, h, P, c); else ckScrSys(g, x0, y0, w, h, P, c); g.restore(); });
  // drawn at full size on every device (the rest of the drawn images go to phones at half size: core.js tex)
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso;
  const mat = ckScreenMat(new THREE.MeshBasicMaterial({ map: t, toneMapped: false, color: 0xe6dfd6 }));
  const uv = (i, fx, fy) => { const [x0, y0, w, h] = rect[i], p = 2; return [(x0 + p + fx * (w - 2 * p)) / AW, 1 - (y0 + p + (1 - fy) * (h - 2 * p)) / AH]; };
  { const S = { cv, rect, cells, t, mat, alt: null }; CK_SCRS.push(S); if (RA.mats.size) raPatch(mat); if (state.alert === 'red') ckAlertScreen(S, true); } // (red alert, below)
  return { mat, uv, n: cells.length, h: AH };
}


// ---------- red alert (Nov 30; Designer: "good red alert stuff: animations, display panels, a better klaxon"; corridors dim
// with a slow red pulse) ----------
// Every corridor display shows a blinking RED ALERT banner over its own picture, dimmed (a second image per deck, painted
// the first time the ship goes to red, swapped back at green); the rooms' screens do the same (roomkit.js rkAlertScreens).
// Floor guide lines along both sides of every corridor run toward the nearest lift (one mesh a deck, drawn only at red).
// The ceiling strips breathe slowly (deckShellCull, each frame). setAlert (ui.js) calls ckAlertApply.
const CK_SCRS = [];
// the banner over a screen of w x h at (x0, y0) on g: dims what's under it, a red frame, RED ALERT, ALL HANDS ...;
// keepAlpha: leave the image's alpha (its movement codes) as it is; returns the banner's own box
function ckAlertPaint(g, x0, y0, w, h, keepAlpha) {
  g.save(); g.beginPath(); g.rect(x0, y0, w, h); g.clip(); if (keepAlpha) g.globalCompositeOperation = 'source-atop';
  g.fillStyle = 'rgba(26,0,0,0.66)'; g.fillRect(x0, y0, w, h);
  const tall = h > w * 1.2, bh = Math.round(Math.min(w * 0.2, (tall ? h * 0.11 : h * 0.26))), by = Math.round(y0 + h * (tall ? 0.42 : 0.5) - bh * 0.75), cx = x0 + w / 2, sub = Math.round(bh * 0.3);
  g.fillStyle = '#050000'; g.fillRect(x0, by - 8, w, bh + sub + 26);
  g.fillStyle = '#E0524A'; g.beginPath(); g.roundRect(x0 + 12, by, w - 24, bh, bh / 2); g.fill();
  g.fillStyle = '#160202'; g.font = `700 ${Math.round(bh * 0.56)}px ${DISP}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('RED ALERT', cx, by + bh * 0.54);
  g.fillStyle = '#FF9C8A'; g.font = `600 ${sub}px ${DISP}`; g.fillText('ALL HANDS TO BATTLE STATIONS', cx, by + bh + 8 + sub * 0.6, w - 30);
  g.strokeStyle = '#E0524A'; g.lineWidth = Math.max(3, Math.round(w / 100)); g.strokeRect(x0 + 4, y0 + 4, w - 8, h - 8);
  g.restore(); return [x0 + 12, by, w - 24, bh];
}
function ckAlertScreen(S, red) {
  if (red && !S.alt) { const cv = ckScreensRed(S);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso; S.alt = t; }
  S.mat.map = red ? S.alt : S.t;
}
function ckAlertApply(a) {
  const red = a === 'red'; if (red && RA.last !== 'red') raStart(1); else if (!red && RA.last === 'red') raStart(2); RA.last = a;
  CK_SCRS.forEach((S) => ckAlertScreen(S, red));
  if (typeof rkAlertScreens === 'function') rkAlertScreens(red);
}
// floor guide lines toward the nearest lift: along each corridor centreline, a line 0.3 m in from each wall, every
// vertex carrying its distance to the nearest lift along the corridors (Dijkstra on the corridor graph from the lift
// doors); dashes run toward the smaller distance
const CK_GUIDE = new THREE.ShaderMaterial({ uniforms: { T: { value: 0 }, K: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  vertexShader: 'attribute float dd; varying float vd; void main() { vd = dd; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: 'uniform float T; uniform float K; varying float vd; void main() { float f = fract(vd * 0.55 + T * 0.8); float a = smoothstep(0.0, 0.12, f) * (1.0 - smoothstep(0.3, 0.45, f)); gl_FragColor = vec4(vec3(1.0, 0.2, 0.1) * (0.18 + 1.3 * a) * K, 1.0); }' });
function ckAlertFloor(n, K) {
  const N = typeof navGraph === 'function' ? navGraph(n) : null; if (!N) return null;
  const { G, pcs, on, adj, W } = N, D = new Float64Array(G.nodes.length).fill(1e9), done = new Uint8Array(G.nodes.length);
  G.nodes.forEach((nd, i) => { if (nd.lift) D[i] = 0; });
  for (;;) { let u = -1, bd = 1e9; for (let i = 0; i < D.length; i++) if (!done[i] && D[i] < bd) { bd = D[i]; u = i; } if (u < 0) break; done[u] = 1;
    adj[u].forEach(([v, L]) => { if (G.nodes[v].k === 'door' && !G.nodes[v].lift) return; if (D[u] + L < D[v]) D[v] = D[u] + L; }); }
  const P = [], A = [], I = [], y = 0.012, hw = 0.035;
  pcs.forEach((q, j) => { if (!q.line || q.len < 1 || !on[j].length || !q.w) return; const L = on[j].filter(([, i]) => D[i] < 1e8); if (!L.length) return;
    const gap = (t, tn) => { let d = Math.abs(t - tn); if (q.closed) d = Math.min(d, q.len - d); return d; }, dist = (t) => Math.min(...L.map(([tn, i]) => D[i] + gap(t, tn)));
    const pts = navSub(q, 0, q.closed ? q.len - 0.01 : q.len), step = q.len / Math.max(1, pts.length - 1), off = Math.max(0.35, q.w / 2 - 0.3);
    [-1, 1].forEach((sd) => { for (let k = 0; k + 1 < pts.length; k++) { const a = pts[k], b = pts[k + 1], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz); if (l < 1e-4) continue;
      const nr = [-dz / l * sd, dx / l * sd], da = dist(k * step), db = dist((k + 1) * step), base = P.length / 3;
      [[a, off - hw, da], [a, off + hw, da], [b, off + hw, db], [b, off - hw, db]].forEach(([p, o, d]) => { const w = W([p[0] + nr[0] * o, p[1] + nr[1] * o]); P.push(w[0], y, w[1]); A.push(d); });
      I.push(base, base + 1, base + 2, base, base + 2, base + 3); } }); }); // (the material is double-sided)
  if (!P.length) return null;
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('dd', new THREE.Float32BufferAttribute(A, 1)); geo.setIndex(I); geo.computeBoundingSphere();
  const m = new THREE.Mesh(geo, CK_GUIDE); m.name = 'corridor red alert guides'; m.visible = state.alert === 'red'; m.renderOrder = 2; m.userData.noBatch = true; m.frustumCulled = false; K.root.add(m); return m;
}
// each frame (deckShellCull): the guide lines shown and moving at red, the ceiling strips breathing slowly
function ckAlertFrame() {
  raFrame();
  const red = state.alert === 'red', S = SHELL[LIFT.deck];
  if (red && S && S.sec && S.alertFloor === undefined) S.alertFloor = ckAlertFloor(LIFT.deck, S.K); // (made the first time this deck goes to red)
  Object.values(SHELL).forEach((s) => { if (s && s.alertFloor) s.alertFloor.visible = red && s === S; });
  if (!red) return; CK_GUIDE.uniforms.T.value = elapsed; CK_GUIDE.uniforms.K.value = raAmb(); // (dark through the change-over's blackout)
  const b = 0.5 + 0.5 * Math.sin(elapsed * 2.0); downlightMat.color.setHex(0xff3a28).multiplyScalar(0.22 + 0.4 * b);
}

// ---------- the change-over (Nov 30, Designer: "a transition animation of the lights switching over to red"; his pick: clunk,
// then a red wave) ----------
// Going to red: the lights stutter and drop out (0.45 s), then red emergency lighting comes up in a wave that runs in
// from about 45 m away toward where you stand, each section flickering as it catches (1.4 s), then the slow breath.
// Back to green: a short dip, then a warm wave out from you (1 s). The wave is a factor on every glowing material (ceiling
// strips, coves, wall lines, the corridor screens; raPatch: world position from surfaces.js's patch system); the room
// light (bake levels and the fallback lights) follows raAmb() through the same timeline.
const RA = { t0: -1e3, mode: 0, last: 'green', done: true, mats: new Set() };
const RA_U = { raT: { value: 1e3 }, raMode: { value: 0 }, raP: { value: new THREE.Vector2() } };
const RA_GLSL = `uniform float raT; uniform float raMode; uniform vec2 raP;
float raF() {
  if (raMode < 0.5 || raT > 3.0) return 1.0;
  float d = distance(vWP.xz, raP), h = fract(sin(dot(floor(vWP.xz * 0.5), vec2(12.9898, 78.233)) + floor(raT * 24.0) * 7.31) * 43758.5453);
  if (raMode < 1.5) {
    if (raT < 0.15) return h > 0.5 ? 0.6 : 0.12;
    if (raT < 0.45) return 0.03;
    float r = 45.0 * (1.0 - clamp((raT - 0.45) / 1.4, 0.0, 1.0)), s = smoothstep(r - 0.6, r + 0.6, d), band = (1.0 - smoothstep(0.0, 4.0, d - r)) * step(r, d);
    return max(0.03, s * mix(1.0, step(0.35, h), band));
  }
  if (raT < 0.2) return 0.25;
  float r2 = 50.0 * clamp((raT - 0.2) / 1.0, 0.0, 1.0);
  return max(0.25, 1.0 - smoothstep(r2 - 0.8, r2 + 0.8, d));
}
`;
function raPatch(m) { if (!m || RA.mats.has(m) || typeof patchMat !== 'function') return; RA.mats.add(m); patchMat(m, 'ra', { world: true, uniforms: RA_U, decl: RA_GLSL, at: { opaque_fragment: 'gl_FragColor.rgb *= raF();' } }); }
function raPatchAll() { [downlightMat].concat(stripMats, slotMats, CK.atlas ? [CK.atlas.glow] : [], CK_SCRS.map((S) => S.mat)).forEach(raPatch); }
function raStart(mode) { raPatchAll(); RA.t0 = elapsed; RA.mode = mode; RA.done = false; RA_U.raMode.value = mode; RA_U.raP.value.set(player.x, player.z); RA_U.raT.value = 0; }
// the room light through the change-over: 1 = as set
function raAmb() {
  const t = elapsed - RA.t0; if (RA.done) return 1;
  if (RA.mode === 1) { if (t < 0.15) return Math.floor(t * 24) % 2 ? 0.7 : 0.2; if (t < 0.45) return 0.06; if (t < 1.85) return 0.06 + 0.94 * (t - 0.45) / 1.4; return 1; }
  if (t < 0.2) return 0.2; if (t < 1.3) return 0.2 + 0.8 * (t - 0.2) / 1.1; return 1;
}
function raFrame() {
  if (RA.done) return; const t = elapsed - RA.t0; RA_U.raT.value = t;
  const A = ALERTS[state.alert], base = LIGHT_LEVELS[state.light] * (state.alert === 'red' ? 0.6 : 1);
  if (t > (RA.mode === 1 ? 1.9 : 1.35)) { RA.done = true; RA_U.raT.value = 1e3; applyLights(); return; }
  fallbackApply(base * raAmb(), A); if (state.alert !== 'red') bakeLevels(LIGHT_LEVELS[state.light] * raAmb(), state.alert, A.strip, 1);
}

// ---------- the screens at red alert (Designer's picks: a red-alert LCARS look; what each screen shows changes by kind) ----------
CK_SCR_PAL.red = { a: '#E0524A', b: '#B8433A', c: '#F08A6A', d: '#7A231E', e: '#FF9C8A', t: '#FFE4DA', dim: '#B87A70', ok: '#E0524A', map: '#4a1c1a', mapE: '#E0524A', map2: '#8a3a32' };
// a board: the LCARS frame, a blinking RED ALERT bar, rows of label and value, a sweeping alert bar along the foot
function ckScrBoard(g, x, y, w, h, P, title, code, seed, rows, foot) {
  const R = ckScrFrame(g, x, y, w, h, P, title, code, seed), bw = R.x1 - R.x0, bh = Math.min(40, (R.y1 - R.y0) * 0.22);
  g.fillStyle = P.a; g.beginPath(); g.roundRect(R.x0, R.y0, bw, bh, bh / 2); g.fill();
  g.fillStyle = '#140202'; g.font = `700 ${Math.round(bh * 0.64)}px ${DISP}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('RED ALERT', R.x0 + bw / 2, R.y0 + bh / 2 + 1);
  ckMark(g, R.x0, R.y0, bw, bh, 'blink', 0);
  const y0 = R.y0 + bh + 8, y1 = R.y1 - (foot ? 40 : 16), rh = Math.min(30, (y1 - y0) / Math.max(1, rows.length));
  rows.forEach(([k, v], i) => { const yy = y0 + i * rh; g.fillStyle = [P.b, P.c, P.d, P.c][i % 4]; g.beginPath(); g.roundRect(R.x0, yy + 2, 118, rh - 7, (rh - 7) / 2); g.fill();
    g.fillStyle = '#000'; ckFit(g, k, 700, 13, 106); g.textAlign = 'right'; g.textBaseline = 'middle'; g.fillText(k, R.x0 + 112, yy + rh / 2 - 1);
    g.fillStyle = P.t; ckFit(g, v, 600, 16, bw - 132); g.textAlign = 'left'; g.fillText(v, R.x0 + 128, yy + rh / 2); });
  if (foot) foot(R.x0, R.y1 - 34, bw);
  g.fillStyle = P.d; g.fillRect(R.x0, R.y1 - 12, bw, 9); g.fillStyle = P.a; g.fillRect(R.x0 + 2, R.y1 - 10, bw - 4, 5); ckMark(g, R.x0 + 2, R.y1 - 10, bw - 4, 5, 'sweep');
}
function ckScrDirRed(g, x, y, w, h, P, D) {
  ckScrBoard(g, x, y, w, h, P, 'CONDITION RED', D.n + '-' + D.sec, D.seed, [['DECK', 'DECK ' + D.n + ' · SECTION ' + D.sec + ' · ' + D.place], ['ORDERS', 'ALL HANDS TO BATTLE STATIONS'], ['DAMAGE CONTROL', 'REPAIR PARTIES TO STATIONS'], ['BULKHEADS', 'STANDING BY TO SEAL']],
    (fx, fy, fw) => { g.fillStyle = P.dim; g.font = `600 12px ${DISP}`; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText('NEAREST LIFT', fx, fy + 11); ckLiftRows(g, fx + 96, fy, Math.min(220, fw - 100), P, D.liftD.slice(0, 1), 28); });
}
function ckScrSysRed(g, x, y, w, h, P, S) {
  ckScrBoard(g, x, y, w, h, P, 'TACTICAL STATUS · DECK ' + S.n, S.n + '-TS', S.seed, [['SHIELDS', 'RAISED · ALL ARCS'], ['WEAPONS', 'ARMED · PHASERS AND TORPEDOES'], ['STRUCTURE', 'INTEGRITY FIELD REINFORCED'], ['POWER', 'EPS ROUTED TO COMBAT SYSTEMS'], ['LIFE SUPPORT', 'NOMINAL · EMERGENCY RESERVE READY']]);
}
function ckScrDeckRed(g, x, y, w, h, P, D) {
  ckScrDeck(g, x, y, w, h, P, D); const pad = 8;
  // the map toward red (its fixed dark fills were drawn violet)
  g.save(); g.globalCompositeOperation = 'multiply'; g.fillStyle = '#ff8c80'; g.fillRect(x + pad + 48, y + pad + 40, w - 2 * pad - 52, h - 2 * pad - 110); g.restore();
  // the header: RED ALERT, the way to the nearest lift
  const L = D.liftD[0]; g.fillStyle = P.a; g.fillRect(x + pad + 46, y + pad, w - 2 * pad - 76, 18); g.fillStyle = '#140202'; g.font = `700 14px ${DISP}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('RED ALERT · BATTLE STATIONS' + (L ? ' · LIFT ' + L.no + ' ' + L.d + ' M' : ''), x + w / 2, y + pad + 10, w - 2 * pad - 90); ckMark(g, x + pad + 46, y + pad, w - 2 * pad - 76, 18, 'blink', 0.5);
  // the route to that lift, along the corridors
  if (L && typeof navGraph === 'function' && typeof navPath === 'function') { const N = navGraph(D.n);
    if (N) { let best = null; N.G.nodes.forEach((nd, i) => { if (!nd.lift) return; const r = navPath(D.n, [D.you.x, D.you.z], i); if (r && r.pts && r.pts.length > 1 && (!best || r.len < best.len)) best = r; });
      if (best) { const O = shipDeckOutline(D.n);
        // (the transform again for this panel's map box: same sums as ckScrDeck's)
        const mx = x + pad + 48, my = y + pad + 44, mw = w - 2 * pad - 52, mh = h - 2 * pad - 44 - 70; let b = [1e9, -1e9, 1e9, -1e9]; O.poly.floor.forEach((pl) => pl.forEach(([m, xx]) => { b = [Math.min(b[0], m), Math.max(b[1], m), Math.min(b[2], xx), Math.max(b[3], xx)]; }));
        const s = Math.min(mw / (b[3] - b[2] + 4), mh / (b[1] - b[0] + 4)), T = (p) => [mx + mw / 2 + (p[0] - (b[2] + b[3]) / 2) * s, my + mh / 2 + (p[1] + 64 - (b[0] + b[1]) / 2) * s];
        g.save(); g.beginPath(); g.rect(mx, my, mw, mh); g.clip(); g.strokeStyle = P.e; g.lineWidth = 4; g.lineCap = g.lineJoin = 'round'; g.setLineDash([9, 6]); g.beginPath();
        best.pts.forEach((p, i) => { const t = T(p); i ? g.lineTo(t[0], t[1]) : g.moveTo(t[0], t[1]); }); g.stroke(); g.restore(); } } }
}
// a deck's red-alert screen image: every cell redrawn red, by kind
function ckScreensRed(S) {
  const [cw, ch] = deckCanvasSize(S.cv), cv = cnv(cw, ch), g = cv.getContext('2d'), P = CK_SCR_PAL.red; // (its deck's image may be packed away: decks.js) g.fillStyle = '#000'; g.fillRect(0, 0, cv.width, cv.height);
  S.cells.forEach((c, i) => { const [x0, y0, w, h] = S.rect[i]; g.save(); g.beginPath(); g.rect(x0, y0, w, h); g.clip();
    try { if (c.kind === 'deck') ckScrDeckRed(g, x0, y0, w, h, P, c); else if (c.kind === 'dir') ckScrDirRed(g, x0, y0, w, h, P, c); else ckScrSysRed(g, x0, y0, w, h, P, c); } catch (e) { const b = ckAlertPaint(g, x0, y0, w, h, false); ckMark(g, b[0], b[1], b[2], b[3], 'blink', 0); }
    g.restore(); });
  return cv;
}


// ---------- the detail image ----------
// 2048 x 4096: the crew look's cells in the top half, the engineering look's and the shared extras (stars for the
// viewports, the alcoves' cushions, plants, replicator and water niches) in the bottom half
function corrKitAtlas() {
  if (CK.atlas) return CK.atlas;
  const AW = 2048, AH = 4096, cv = cnv(AW, AH), g = cv.getContext('2d'), hv = cnv(AW / 2, AH / 2), h = hv.getContext('2d');
  h.setTransform(0.5, 0, 0, 0.5, 0, 0); h.fillStyle = 'rgb(128,128,128)'; h.fillRect(0, 0, AW, AH);
  g.fillStyle = '#000'; g.fillRect(0, 0, AW, AH);
  // the cells, shelf-packed (tallest first): one look's set from y0
  const looked = [['UP0', 512, 272], ['UP1', 512, 272], ['UP2', 512, 272], ['UP3', 512, 272], ['UP4', 512, 272], ['UP5', 512, 272],
    ['LO0', 512, 192], ['LO1', 512, 192], ['LO2', 512, 192],
    ['RAIL', 512, 16], ['BASE', 512, 40], ['CORN', 512, 56], ['MET', 128, 128], ['MET2', 128, 128], ['FRAME', 64, 512], ['STATUS', 256, 384], ['KEYPAD', 96, 192], ['BEZEL', 128, 128], ['ALCB', 256, 256], ['CEILD', 128, 128]];
  const shared = [['RED', 64, 64], ['VENT', 256, 112], ['VENTLOW', 256, 80], ['HATCH', 256, 256], ['JEFF', 256, 288], ['HAZ', 256, 24], ['LOCKER', 256, 352], ['FIREBACK', 160, 288],
    ['ALARM', 96, 96], ['COND', 192, 512], ['PIPE', 64, 128], ['PIPE2', 64, 128], ['PIPE3', 64, 128], ['LAMPR', 32, 32], ['LAMPG', 32, 32]];
  const extra = [['STARS', 1024, 256], ['CUSH', 256, 64], ['PLANT', 512, 256], ['PLANTB', 128, 128], ['SOIL', 128, 64], ['REPL', 256, 256], ['RMENU', 128, 256], ['WATER', 128, 96],
    ['CUP', 32, 64], ['LAMPW', 64, 16], ['AMB', 256, 16], ['SIGNB', 128, 128], ['SHADE', 256, 512]];
  const R = {}, pack = (list, y0) => { let x = 0, y = y0, rowH = 0; list.slice().sort((a, b) => b[2] - a[2]).forEach(([k, w, hh]) => { if (x + w > AW) { x = 0; y += rowH; rowH = 0; } R[k] = [x, y, w, hh]; x += w; rowH = Math.max(rowH, hh); }); return y + rowH; };
  const top = pack(looked.concat(shared), 0), bot = pack(looked.map(([k, w, hh]) => ['e' + k, w, hh]).concat(extra), 2048);
  if (top > 2048 || bot > AH) console.warn('corridor kit image overfull', top, bot);
  const rnd = mulberry(4711), H = (v) => `rgb(${v},${v},${v})`;
  // painting helpers: colour on g, height (0-255, 128 flat) on h
  const rect = (x, y, w, hh, c, ht) => { if (c) { g.fillStyle = c; g.fillRect(x, y, w, hh); } if (ht !== undefined && ht !== null) { h.fillStyle = H(ht); h.fillRect(x, y, w, hh); } };
  const seamV = (x, y0, y1) => { rect(x - 1, y0, 3, y1 - y0, 'rgba(14,12,10,0.75)', 40); rect(x + 2, y0, 1, y1 - y0, 'rgba(255,245,225,0.22)'); };
  const seamH = (y, x0, x1) => { rect(x0, y - 1, x1 - x0, 3, 'rgba(14,12,10,0.75)', 40); rect(x0, y + 2, x1 - x0, 1, 'rgba(255,245,225,0.22)'); };
  const bolt = (x, y, r) => { r = r || 3; g.fillStyle = 'rgba(0,0,0,0.5)'; g.beginPath(); g.arc(x, y + 1, r + 0.8, 0, 7); g.fill(); g.fillStyle = 'rgba(225,215,195,0.6)'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    h.fillStyle = H(205); h.beginPath(); h.arc(x, y, r, 0, 7); h.fill(); };
  const speck = (x, y, w, hh, n, a) => { for (let i = 0; i < n; i++) { g.fillStyle = rnd() < 0.5 ? `rgba(255,245,230,${a})` : `rgba(0,0,0,${a * 1.4})`; g.fillRect(x + rnd() * w, y + rnd() * hh, 1.3, 1.3); } };
  const brush = (x, y, w, hh, n) => { for (let i = 0; i < n; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.06)'; g.fillRect(x + rnd() * w, y + rnd() * hh, 3 + rnd() * 14, 1); } };
  const grad = (x, y, w, hh, dir, c0, c1) => { const gr = dir === 'v' ? g.createLinearGradient(0, y, 0, y + hh) : g.createLinearGradient(x, 0, x + w, 0); gr.addColorStop(0, c0); gr.addColorStop(1, c1); g.fillStyle = gr; g.fillRect(x, y, w, hh); };
  const txt = (t, x, y, sz, c, al, wt) => { g.fillStyle = c; g.font = `${wt || 600} ${sz}px ${DISP}`; g.textAlign = al || 'left'; g.textBaseline = 'middle'; g.fillText(t, x, y); };
  const hazard = (x, y, w, hh, a, b) => { rect(x, y, w, hh, b || '#16140f'); g.save(); g.beginPath(); g.rect(x, y, w, hh); g.clip(); g.fillStyle = a || '#d8a32a';
    for (let k = -hh * 2; k < w + hh; k += hh * 1.6) { g.beginPath(); g.moveTo(x + k, y + hh); g.lineTo(x + k + hh * 0.8, y + hh); g.lineTo(x + k + hh * 1.6, y); g.lineTo(x + k + hh * 0.8, y); g.fill(); } g.restore(); };
  const inset = (x, y, w, hh, d) => { rect(x, y, w, 2, 'rgba(0,0,0,0.58)', 60); rect(x, y, 2, hh, 'rgba(0,0,0,0.58)', 60); rect(x, y + hh - 2, w, 2, 'rgba(255,245,225,0.3)', 180); rect(x + w - 2, y, 2, hh, 'rgba(255,245,225,0.3)', 180);
    if (d !== undefined) rect(x + 2, y + 2, w - 4, hh - 4, null, d); };
  const ao = (x, y, w, hh, side, n, a) => { const c0 = `rgba(10,8,6,${a})`, c1 = 'rgba(10,8,6,0)';
    if (side === 't') grad(x, y, w, n, 'v', c0, c1); if (side === 'b') grad(x, y + hh - n, w, n, 'v', c1, c0); if (side === 'l') grad(x, y, n, hh, 'h', c0, c1); if (side === 'r') grad(x + w - n, y, n, hh, 'h', c1, c0); };
  const PE = '#E8A06A', LI = '#B693C4', PA = '#F0D7B0', BL = '#8ECFD0', DIM = '#7d6a8a', AM = ['#F29A3C', '#E8A06A', '#F2C88F', '#C9683A'], CB = '#6FB4FF';
  const pill = (x, y, w, hh, c) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, hh, hh / 2); g.fill(); };

  // one look's cells: P its palette, e its prefix ('' or 'e')
  const paintLook = (P, e) => {
    // upper panel bays (the bay's width across, 1.02-2.36 m up): panels, seams, bolts, wear; shade by the frames and under the cornice
    const upper = (k) => { const [x, y, w, hh] = R[e + 'UP' + k];
      rect(x, y, w, hh, P.up, 150); speck(x, y, w, hh, 2600, 0.045); if (P.eng) brush(x, y, w, hh, 1400);
      for (let i = 0; i < 40; i++) { const sx = x + rnd() * w, sy = y + hh * (0.55 + rnd() * 0.45); g.fillStyle = P.grime + (0.03 + rnd() * 0.04) + ')'; g.fillRect(sx, sy, 2 + rnd() * 30, 1 + rnd() * 3); } // scuffs low down
      const cols = [[2], [3], [1], [2], [2], [2]][k][0], pw = w / cols;
      for (let c = 1; c < cols; c++) seamV(x + Math.round(c * pw), y, y + hh);
      for (let c = 0; c < cols; c++) { const px = x + c * pw; rect(px, y, pw, hh, `rgba(${rnd() < 0.5 ? '255,250,240' : '60,50,40'},${0.03 + rnd() * 0.07})`); grad(px, y, pw, hh * 0.5, 'v', 'rgba(255,250,240,0.06)', 'rgba(255,250,240,0)');
        inset(px + 10, y + 10, pw - 20, hh - 20, 156);
        grad(px + 12, y + 12, pw - 24, 12, 'v', 'rgba(0,0,0,0.2)', 'rgba(0,0,0,0)'); grad(px + 12, y + 12, 10, hh - 24, 'h', 'rgba(0,0,0,0.14)', 'rgba(0,0,0,0)'); grad(px + 12, y + hh - 22, pw - 24, 10, 'v', 'rgba(255,248,232,0)', 'rgba(255,248,232,0.1)'); // the panel sits in: shade under its head and left edge, a catch of light on its sill
        [[px + 18, y + 18], [px + pw - 18, y + 18], [px + 18, y + hh - 18], [px + pw - 18, y + hh - 18]].forEach(([bx, by]) => bolt(bx, by, 2.6)); }
      // detail on every panel (part 3: the plain bays were blank up close): a second, finer bevel inside the first, a row of
      // fasteners along its head, now and then a small ID plate, a louvre strip, or a slightly different paint patch
      for (let c = 0; c < cols; c++) { const px = x + c * pw, q = mulberry(97 + k * 31 + c * 7 + (P.eng ? 500 : 0));
        rect(px + 22, y + 22, pw - 44, 1, 'rgba(0,0,0,0.22)', 120); rect(px + 22, y + 22, 1, hh - 44, 'rgba(0,0,0,0.22)', 120); rect(px + 22, y + hh - 23, pw - 44, 1, 'rgba(255,245,225,0.12)', 165); rect(px + pw - 23, y + 22, 1, hh - 44, 'rgba(255,245,225,0.12)', 165);
        for (let bx = px + 40; bx < px + pw - 34; bx += 30) bolt(bx, y + 30, 1.4);
        if (q() < 0.3) rect(px + 26, y + 26, pw - 52, hh - 52, P.eng ? 'rgba(90,100,110,0.10)' : 'rgba(120,105,85,0.07)');
        if (k !== 3 && k !== 4 && q() < 0.55) { const lx = px + (q() < 0.5 ? 30 : pw - 30 - 58), ly = y + hh - 52; rect(lx, ly, 58, 18, P.eng ? '#2a2c30' : '#8d8579', 168); inset(lx, ly, 58, 18);
          txt((P.eng ? 'E' : 'C') + '-' + String(1000 + Math.floor(q() * 8999)), lx + 29, ly + 10, 10, P.eng ? 'rgba(242,154,60,0.85)' : 'rgba(40,34,28,0.7)', 'center', 700); }
        if (q() < 0.3) { const lw = Math.min(150, pw - 60), lx = px + pw / 2 - lw / 2, ly = y + hh * 0.42; for (let i = 0; i < 6; i++) { rect(lx, ly + i * 7, lw, 3, 'rgba(0,0,0,0.35)', 80); rect(lx, ly + i * 7 + 3, lw, 1, 'rgba(255,245,225,0.15)', 170); } }
        if (q() < 0.25) { rect(px + 26, y + hh * 0.5, pw - 52, 2, 'rgba(0,0,0,0.3)', 90); rect(px + 26, y + hh * 0.5 + 2, pw - 52, 1, 'rgba(255,245,225,0.18)', 170); } }
      if (k === 2) { seamH(y + Math.round(hh * 0.6), x, x + w); rect(x + 28, y + hh * 0.6 + 14, 150, 22, 'rgba(20,18,16,0.6)'); txt(P.eng ? 'PLASMA RELAY 7-03 · 4.6 MJ' : 'EPS CONDUIT 4-17 · 1.2 MJ', x + 34, y + hh * 0.6 + 25, 15, P.eng ? 'rgba(242,154,60,0.9)' : 'rgba(240,228,205,0.85)'); }
      if (k === 3) { const by = y + 28; rect(x + 40, by, w - 80, 34, '#1e1f21', 90); for (let s = 0; s < 7; s++) { rect(x + 44, by + 3 + s * 4.4, w - 88, 2.2, 'rgba(160,150,135,0.55)', 120); } inset(x + 40, by, w - 80, 34); }
      if (k === 4) { const sx = x + pw * 1.5 - 34, sy = y + hh * 0.3; rect(sx, sy, 68, 40, P.plate, 166); inset(sx, sy, 68, 40); [[sx + 6, sy + 6], [sx + 62, sy + 6], [sx + 6, sy + 34], [sx + 62, sy + 34]].forEach(([bx, by]) => bolt(bx, by, 1.8));
        txt(P.eng ? 'SVC 7-118' : 'SVC 4-220', sx + 34, sy + 20, 12, P.eng ? 'rgba(20,20,22,0.85)' : P.ink, 'center'); }
      if (k === 5) { const by = y + Math.round(hh * 0.5) - 14; rect(x, by, w, 28, P.band, 172); seamH(by, x, x + w); seamH(by + 28, x, x + w); for (let s = 24; s < w; s += 48) rect(x + s, by + 4, 3, 20, P.eng ? 'rgba(242,154,60,0.55)' : 'rgba(0,0,0,0.25)', 150); }
      if (P.eng && k === 1) { rect(x + pw * 2 + 22, y + 26, 10, hh - 52, '#c9852e', 160); txt('COOLANT', x + pw * 2 + 44, y + 40, 13, 'rgba(242,154,60,0.8)'); }
      // (visual pass part 1) the wall is lit from the cove under the cornice: its light washes down the top of the bay and
      // falls off toward the rail, where the wall is a shade deeper; a thin shadow line right under the cornice
      grad(x, y, w, hh * 0.5, 'v', P.eng ? 'rgba(255,226,180,0.13)' : 'rgba(255,240,214,0.22)', 'rgba(255,240,214,0)'); grad(x, y + hh * 0.4, w, hh * 0.6, 'v', 'rgba(24,18,12,0)', P.eng ? 'rgba(0,0,0,0.22)' : 'rgba(24,18,12,0.16)');
      ao(x, y, w, hh, 't', 7, 0.5); ao(x, y, w, hh, 'l', 16, 0.3); ao(x, y, w, hh, 'r', 16, 0.3); ao(x, y, w, hh, 'b', 12, 0.34); };
    // lower bays (0.10-0.98 m): the dark band, inset panels, scuffed at the foot, shaded under the rail
    const lower = (k) => { const [x, y, w, hh] = R[e + 'LO' + k];
      rect(x, y, w, hh, P.lo, 132); speck(x, y, w, hh, 1800, 0.05);
      const cols = [2, 3, 1][k], pw = w / cols;
      for (let c = 0; c < cols; c++) { const px = x + c * pw; inset(px + 12, y + 14, pw - 24, hh - 34, 138); rect(px + 14, y + 16, pw - 28, 1, 'rgba(255,240,220,0.06)'); }
      for (let c = 1; c < cols; c++) seamV(x + Math.round(c * pw), y, y + hh);
      if (k === 1) { const gx = x + w - 118, gy = y + hh - 60; rect(gx, gy, 84, 30, '#151513', 90); for (let s = 0; s < 8; s++) rect(gx + 6 + s * 10, gy + 4, 4, 22, '#3c3935', 110); }
      if (P.eng && k === 0) hazard(x, y + hh - 22, w, 10, '#b97a26', '#161719');
      for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(150,140,125,${0.03 + rnd() * 0.05})`; g.fillRect(x + rnd() * w, y + hh * (0.7 + rnd() * 0.3), 3 + rnd() * 28, 1 + rnd() * 2); }
      grad(x, y + hh * 0.62, w, hh * 0.38, 'v', 'rgba(255,228,196,0)', 'rgba(255,228,196,0.09)'); // the kick strip's light catching the foot of the wall
      ao(x, y, w, hh, 't', 30, 0.55); ao(x, y, w, hh, 'b', 6, 0.4); ao(x, y, w, hh, 'l', 10, 0.25); ao(x, y, w, hh, 'r', 10, 0.25); };
    for (let k = 0; k < 6; k++) upper(k); for (let k = 0; k < 3; k++) lower(k);
    // upper panel bays: refined recessed chamfer shading, subtle brushed micro-sheen, and architectural reveal lines
    { const [x, y, w, hh] = R[e + 'RAIL']; grad(x, y, w, hh, 'v', P.rail[0], P.rail[1]); rect(x, y + 2, w, 1, 'rgba(255,238,216,0.78)'); rect(x, y + hh - 2, w, 2, 'rgba(30,18,10,0.35)'); rect(x, y, w, hh, null, 174); }
    { const [x, y, w, hh] = R[e + 'BASE']; rect(x, y, w, hh, P.eng ? '#17181a' : '#24221f', 140); speck(x, y, w, hh, 600, 0.06); rect(x, y, w, 2, 'rgba(255,240,220,0.18)', 175); rect(x, y + 10, w, 1, 'rgba(0,0,0,0.35)', 110); ao(x, y, w, hh, 'b', 10, 0.55); }
    { const [x, y, w, hh] = R[e + 'CORN']; rect(x, y, w, hh, P.corn, 150); speck(x, y, w, hh, 500, 0.05); seamH(y + hh * 0.52, x, x + w); rect(x, y + hh * 0.25, w, 1, 'rgba(255,242,222,0.12)', 166); ao(x, y, w, hh, 't', 12, 0.45); rect(x, y + hh - 3, w, 3, 'rgba(255,240,220,0.26)', 184); }
    { const [x, y, w, hh] = R[e + 'MET']; rect(x, y, w, hh, P.metD, 140); speck(x, y, w, hh, 300, 0.06); }
    { const [x, y, w, hh] = R[e + 'MET2']; rect(x, y, w, hh, P.met2, 140); speck(x, y, w, hh, 300, 0.06); }
    { const [x, y, w, hh] = R[e + 'FRAME']; rect(x, y, w, hh, P.frame, 150); speck(x, y, w, hh, 300, 0.05); rect(x + w / 2 - 2, y, 4, hh, 'rgba(10,9,8,0.65)', 70); rect(x + w / 2 + 2, y, 1, hh, 'rgba(255,240,220,0.22)');
      rect(x, y, 3, hh, 'rgba(255,240,220,0.24)', 182); rect(x + w - 3, y, 3, hh, 'rgba(0,0,0,0.45)', 90); for (let b = 30; b < hh; b += 110) { bolt(x + 14, y + b, 2.4); bolt(x + w - 14, y + b, 2.4); }
      grad(x, y, w, hh * 0.3, 'v', P.eng ? 'rgba(255,226,180,0.12)' : 'rgba(255,240,214,0.18)', 'rgba(255,240,214,0)'); grad(x, y + hh * 0.55, w, hh * 0.45, 'v', 'rgba(0,0,0,0)', 'rgba(0,0,0,0.24)'); }
    { const [x, y, w, hh] = R[e + 'BEZEL']; rect(x, y, w, hh, P.bezel[0], 150); rect(x + 4, y + 4, w - 8, hh - 8, P.bezel[1], 150); speck(x, y, w, hh, 200, 0.05); }
    // a junction's ceiling disc: a shade under the ceiling's own tone, concentric architectural groove
    { const [x, y, w, hh] = R[e + 'CEILD']; rect(x, y, w, hh, P.eng ? '#3a3e43' : '#a39c91', 150); speck(x, y, w, hh, 400, 0.04); }
    // an alcove's back: padded upright panels (cream in the saucer, dark in engineering), lit from above
    { const [x, y, w, hh] = R[e + 'ALCB']; rect(x, y, w, hh, P.eng ? '#3a3e44' : '#b9ab94', 150); for (let c = 0; c < 4; c++) { const px = x + c * w / 4; inset(px + 4, y + 6, w / 4 - 8, hh - 12, 162); grad(px + 6, y + 8, w / 4 - 12, hh - 16, 'h', 'rgba(0,0,0,0.12)', 'rgba(255,250,240,0.06)'); }
      ao(x, y, w, hh, 't', 30, 0.2); ao(x, y, w, hh, 'b', 40, 0.35); }
    // Bridge/CIC-grade LCARS status column & door keypad (unified peach/lilac on saucer, amber-on-black in engineering)
    const L = P.eng ? { a: AM[0], b: AM[1], c: CB, d: AM[3], e: AM[2], t: '#F2E0C8', dim: '#6a4a2a' } : { a: PE, b: '#D9B07E', c: LI, d: '#7E5C8E', e: '#F2C88F', t: '#F5E6CF', dim: DIM };
    { const [x, y, w, hh] = R[e + 'STATUS']; rect(x, y, w, hh, '#000');
      elbow(g, x + 8, y + 8, 46, 18, w * 0.56, 22, true, L.a);
      rect(x + 8 + w * 0.56 + 4, y + 8, 34, 18, L.b); rect(x + 8 + w * 0.56 + 42, y + 8, w - 26 - w * 0.56 - 42, 18, L.c);
      g.fillStyle = L.e; g.beginPath(); g.roundRect(x + w - 16, y + 8, 8, 18, [0, 7, 7, 0]); g.fill();
      txt(P.eng ? 'ENG SYS' : 'SEC MONITOR', x + w - 42, y + 40, 15, L.e, 'right', 700);
      g.fillStyle = '#8DBF84'; g.beginPath(); g.arc(x + w - 24, y + 40, 5.5, 0, 7); g.fill(); ckMark(g, x + w - 31, y + 33, 14, 14, 'blink', 0.2);
      // 4 coded sidebar blocks
      [[L.b, 0.24], [L.d, 0.26], [L.c, 0.25], [L.e, 0.25]].reduce((yy, [c, f], idx) => {
        const bh = (hh - 108) * f; rect(x + 8, yy, 46, bh - 4, c);
        txt(String(12 + idx * 17) + '-' + String(40 + idx * 13), x + 50, yy + bh - 12, 10, '#000', 'right', 700);
        if (idx === 1) { rect(x + 12, yy + 5, 12, 4, L.a); ckMark(g, x + 12, yy + 5, 12, 4, 'pulse', 0.45); }
        return yy + bh; }, y + 54);
      // 6 segmented telemetry rows
      const rows = P.eng ? ['PLSM', 'COOL', 'EPS', 'CONT', 'SIF', 'GRAV'] : ['O2', 'PRESS', 'TEMP', 'EPS', 'COMM', 'GRAV'];
      const vals = P.eng ? ['4.6M', '38.2', '0.84', '100%', 'NOM', '1.00'] : ['21.0', '101.3', '21.4', '0.62', 'NOM', '1.00'];
      const frs = [0.82, 0.68, 0.56, 0.74, 0.90, 0.86];
      rows.forEach((rn, i) => { const ry = y + 58 + i * 33; const col = [L.a, L.c, L.b, L.e, L.c, L.a][i];
        pill(x + 62, ry, 54, 18, col); txt(rn, x + 111, ry + 10, 12, '#000', 'right', 700);
        ckSegBar(g, x + 122, ry + 4, w - 182, 10, frs[i], i === 2 ? L.c : col);
        txt(vals[i], x + w - 10, ry + 10, 13, L.t, 'right', 600); });
      // compact live dual waveform box above footer
      const wy = y + 260, wh = 66, wx = x + 62, ww = w - 72;
      rect(wx, wy, ww, wh, '#09070d');
      g.strokeStyle = 'rgba(182,147,196,0.18)'; g.lineWidth = 1;
      for (let i = 1; i < 3; i++) { g.beginPath(); g.moveTo(wx, wy + wh * i / 3); g.lineTo(wx + ww, wy + wh * i / 3); g.stroke(); }
      g.strokeStyle = L.c; g.lineWidth = 2; g.beginPath();
      for (let i = 0; i <= 32; i++) { const px = wx + ww * i / 32, py = wy + wh * (0.45 - 0.28 * Math.sin(i * 0.45 + (P.eng ? 2 : 0))); i ? g.lineTo(px, py) : g.moveTo(px, py); } g.stroke();
      g.strokeStyle = L.a; g.lineWidth = 1.4; g.beginPath();
      for (let i = 0; i <= 32; i++) { const px = wx + ww * i / 32, py = wy + wh * (0.64 - 0.16 * Math.cos(i * 0.35)); i ? g.lineTo(px, py) : g.moveTo(px, py); } g.stroke();
      // bottom elbow + sweeping diagnostic bar
      elbow(g, x + 8, y + hh - 8, 46, 18, w * 0.36, 22, false, L.b);
      const sbx = x + 8 + w * 0.36 + 5, sbw = w - 16 - w * 0.36 - 5 - 14;
      rect(sbx, y + hh - 26, sbw, 18, L.d); rect(x + w - 16, y + hh - 26, 8, 18, L.a);
      rect(sbx + 5, y + hh - 22, sbw - 10, 10, L.e); ckMark(g, sbx + 5, y + hh - 22, sbw - 10, 10, 'sweep'); }
    { const [x, y, w, hh] = R[e + 'KEYPAD']; rect(x, y, w, hh, '#000');
      elbow(g, x + 5, y + 6, 20, 13, w - 12, 14, true, L.a);
      txt('ACC', x + w - 9, y + 13, 9, '#000', 'right', 700);
      // 4x2 numbered Starfleet touch pad grid
      const codes = ['01', '02', '03', '04', '05', '06', '07', '08'];
      for (let r2 = 0; r2 < 4; r2++) for (let c = 0; c < 2; c++) {
        const px = x + 31 + c * 30, py = y + 36 + r2 * 26;
        pill(px, py, 27, 20, [[L.c, L.b], [L.b, L.e], [L.e, L.c], [L.a, L.b]][r2][c]);
        txt(codes[r2 * 2 + c], px + 22, py + 11, 10, '#000', 'right', 700);
      }
      rect(x + 5, y + 36, 20, 44, L.b); rect(x + 5, y + 84, 20, 36, L.d); rect(x + 5, y + 124, 20, 22, L.c);
      // pulsing emerald/amber ready button + tiny blink LED
      g.fillStyle = '#8DBF84'; g.beginPath(); g.roundRect(x + 31, y + hh - 38, w - 37, 20, 10); g.fill();
      txt('OPEN', x + 31 + (w - 37) / 2, y + hh - 27, 10, '#041208', 'center', 700);
      ckMark(g, x + 31, y + hh - 38, w - 37, 20, 'pulse', 0.15);
      g.fillStyle = L.e; g.beginPath(); g.arc(x + 15, y + 135, 3, 0, 7); g.fill(); ckMark(g, x + 11, y + 131, 8, 8, 'blink', 0.4);
      elbow(g, x + 5, y + hh - 6, 20, 10, w - 12, 10, false, L.d); }
  };
  paintLook(CK_PAL.crew, ''); paintLook(CK_PAL.eng, 'e');

  // the shared cells
  { const [x, y, w, hh] = R.RED; grad(x, y, w, hh, 'h', '#7a1a10', '#d0402a'); rect(x + w * 0.62, y, 6, hh, 'rgba(255,220,200,0.35)'); }
  { const [x, y, w, hh] = R.VENT; rect(x, y, w, hh, '#141311', 60); for (let s = 6; s < hh - 6; s += 9) { rect(x + 6, y + s, w - 12, 5, '#4a4640', 150); rect(x + 6, y + s, w - 12, 1, 'rgba(255,240,220,0.25)'); } }
  { const [x, y, w, hh] = R.VENTLOW; rect(x, y, w, hh, '#121110', 60); for (let s = 8; s < w - 8; s += 12) { rect(x + s, y + 6, 6, hh - 12, '#45413b', 150); rect(x + s, y + 6, 1, hh - 12, 'rgba(255,240,220,0.2)'); } }
  { const [x, y, w, hh] = R.HATCH; rect(x, y, w, hh, '#7b766d', 150); speck(x, y, w, hh, 500, 0.05); hazard(x, y, w, 14); hazard(x, y + hh - 14, w, 14); inset(x + 20, y + 26, w - 40, hh - 52, 156);
    rect(x + w / 2 - 40, y + hh / 2 - 12, 80, 24, '#2a2724', 90); rect(x + w / 2 - 34, y + hh / 2 - 6, 68, 12, '#5a564f', 150); [[30, 32], [w - 30, 32], [30, hh - 32], [w - 30, hh - 32]].forEach(([bx, by]) => bolt(x + bx, y + by, 4));
    txt('ACCESS', x + w / 2, y + 60, 26, 'rgba(30,26,22,0.85)', 'center'); txt('PRESSURE CHECK FIRST', x + w / 2, y + hh - 54, 15, 'rgba(30,26,22,0.7)', 'center'); }
  { const [x, y, w, hh] = R.JEFF; rect(x, y, w, hh, '#2a2825', 120); g.save(); g.beginPath(); g.roundRect(x + 14, y + 14, w - 28, hh - 28, 34); g.clip(); rect(x, y, w, hh, '#6e6a62', 150); speck(x, y, w, hh, 500, 0.05);
    rect(x + 14, y + hh * 0.48, w - 28, 4, 'rgba(10,9,8,0.7)', 60); g.restore(); g.strokeStyle = '#d8a32a'; g.lineWidth = 6; g.beginPath(); g.roundRect(x + 14, y + 14, w - 28, hh - 28, 34); g.stroke();
    g.strokeStyle = '#1b1915'; g.lineWidth = 10; g.beginPath(); g.arc(x + w / 2, y + hh * 0.3, 30, 0, 7); g.stroke(); h.strokeStyle = H(200); h.lineWidth = 10; h.beginPath(); h.arc(x + w / 2, y + hh * 0.3, 30, 0, 7); h.stroke();
    for (let a = 0; a < 4; a++) { g.save(); g.translate(x + w / 2, y + hh * 0.3); g.rotate(a * Math.PI / 2 + 0.4); rect(-3, 0, 6, 30, '#1b1915'); g.restore(); }
    txt('JEFFERIES TUBE', x + w / 2, y + hh * 0.62, 22, '#d8a32a', 'center'); txt('J-4', x + w / 2, y + hh * 0.75, 30, 'rgba(235,225,205,0.85)', 'center', 700); }
  { const [x, y, w, hh] = R.HAZ; hazard(x, y, w, hh); }
  { const [x, y, w, hh] = R.LOCKER; rect(x, y, w, hh, '#55514b', 150); speck(x, y, w, hh, 600, 0.05); hazard(x, y, w, 30); seamV(x + w / 2, y + 30, y + hh); inset(x + 10, y + 40, w / 2 - 16, hh - 52, 152); inset(x + w / 2 + 6, y + 40, w / 2 - 16, hh - 52, 152);
    rect(x + w / 2 - 22, y + 140, 10, 60, '#1c1a17', 190); rect(x + w / 2 + 12, y + 140, 10, 60, '#1c1a17', 190); txt('SIDEARMS', x + w / 2, y + 96, 30, '#efe0c8', 'center', 700); txt('AUTHORISED CREW', x + w / 2, y + 122, 14, 'rgba(239,224,200,0.7)', 'center');
    rect(x + w / 2 - 30, y + hh - 92, 60, 40, '#141210', 100); for (let i = 0; i < 6; i++) rect(x + w / 2 - 24 + (i % 3) * 18, y + hh - 86 + Math.floor(i / 3) * 18, 12, 12, '#3c3833', 160); }
  { const [x, y, w, hh] = R.FIREBACK; rect(x, y, w, hh, '#2a2725', 120); speck(x, y, w, hh, 300, 0.05); rect(x, y, w, 40, '#a3291a', 130); txt('FIRE', x + w / 2, y + 21, 26, '#f6e6d0', 'center', 700);
    rect(x + w / 2 - 34, y + 120, 68, 10, '#57524b', 180); rect(x + w / 2 - 34, y + 220, 68, 10, '#57524b', 180); }
  { const [x, y, w, hh] = R.ALARM; rect(x, y, w, hh, '#a3291a', 150); inset(x + 10, y + 10, w - 20, hh - 20, 170); rect(x + 26, y + 22, w - 52, 30, '#f2e4cc', 178); txt('FIRE', x + w / 2, y + hh - 22, 18, '#f6e6d0', 'center', 700); }
  { const [x, y, w, hh] = R.COND; rect(x, y, w, hh, '#1d1c1a', 100); speck(x, y, w, hh, 600, 0.06); for (let b = 40; b < hh; b += 150) { rect(x, y + b, w, 12, '#3f3c37', 150); [0.2, 0.5, 0.8].forEach((f) => { rect(x + w * f - 8, y + b - 6, 16, 24, '#4a4741', 175); bolt(x + w * f, y + b + 6, 2); }); } ao(x, y, w, hh, 'l', 30, 0.6); ao(x, y, w, hh, 'r', 30, 0.6); }
  [['PIPE', '#9c7452', '#5e4130'], ['PIPE2', '#8f8c86', '#4c4a46'], ['PIPE3', '#727d84', '#3b4348']].forEach(([k, c0, c1]) => { const [x, y, w, hh] = R[k]; grad(x, y, w, hh, 'h', c1, c0); grad(x + w / 2, y, w / 2, hh, 'h', c0, c1);
    rect(x + w * 0.35, y, 2, hh, 'rgba(255,240,220,0.28)'); if (k !== 'PIPE') { rect(x, y + 44, w, 5, k === 'PIPE2' ? '#8f7f48' : '#4b6072'); rect(x, y + 52, w, 2, 'rgba(230,225,215,0.5)'); } });
  { const [x, y, w, hh] = R.LAMPR; const gr = g.createRadialGradient(x + w / 2, y + hh / 2, 1, x + w / 2, y + hh / 2, w / 2); gr.addColorStop(0, '#ffd0b0'); gr.addColorStop(0.4, '#ff4a2a'); gr.addColorStop(1, '#300806'); g.fillStyle = gr; g.fillRect(x, y, w, hh); }
  { const [x, y, w, hh] = R.LAMPG; const gr = g.createRadialGradient(x + w / 2, y + hh / 2, 1, x + w / 2, y + hh / 2, w / 2); gr.addColorStop(0, '#e8fff0'); gr.addColorStop(0.4, '#6ad8a0'); gr.addColorStop(1, '#06200f'); g.fillStyle = gr; g.fillRect(x, y, w, hh); }
  // the viewports' view: deep space with layered cosmic dust, subtle galactic band, multi-magnitude tinted stars, diffraction spikes & twinkle
  { const [x, y, w, hh] = R.STARS, r = mulberry(909), twk = [];
    grad(x, y, w, hh, 'v', '#010207', '#040610');
    // subtle diagonal galactic dust band (indigo, dusty bronze-gold, soft slate-teal — cinematic, never neon)
    g.save(); g.beginPath(); g.rect(x, y, w, hh); g.clip();
    for (let i = 0; i < 16; i++) {
      const f = i / 15, cx = x + f * w + (r() - 0.5) * 80, cy = y + hh * (0.28 + 0.44 * Math.sin(f * Math.PI * 1.3 + 0.4)) + (r() - 0.5) * 40;
      const rr = 55 + r() * 115, gr = g.createRadialGradient(cx, cy, 0, cx, cy, rr);
      const col = i % 3 === 0 ? '70,96,158' : i % 3 === 1 ? '142,102,78' : '96,82,138';
      gr.addColorStop(0, `rgba(${col},${(0.08 + r() * 0.06).toFixed(3)})`); gr.addColorStop(0.55, `rgba(${col},0.025)`); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(cx - rr, cy - rr, 2 * rr, 2 * rr);
    }
    // subtle distant spiral galaxy & soft nebula wisps
    const gx = x + w * 0.34, gy = y + hh * 0.44;
    g.save(); g.translate(gx, gy); g.rotate(-0.32); g.scale(2.4, 0.65);
    const gg = g.createRadialGradient(0, 0, 1, 0, 0, 26);
    gg.addColorStop(0, 'rgba(255,244,220,0.42)'); gg.addColorStop(0.35, 'rgba(180,198,238,0.16)'); gg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gg; g.beginPath(); g.arc(0, 0, 26, 0, 7); g.fill(); g.restore();
    // 2,200 background stars across spectral classes (concentrated slightly near the galactic plane)
    for (let i = 0; i < 2200; i++) {
      const sx = x + r() * w, bandY = hh * (0.3 + 0.4 * Math.sin((sx - x) / w * Math.PI * 1.3 + 0.4));
      const sy = y + (r() < 0.45 ? Math.max(2, Math.min(hh - 2, bandY + (r() - 0.5) * hh * 0.55)) : r() * hh);
      const b = Math.pow(r(), 3.2), t = r();
      const rgb = t < 0.18 ? '255,212,168' : t < 0.36 ? '184,210,255' : t < 0.48 ? '255,238,205' : '242,246,255';
      g.fillStyle = `rgba(${rgb},${(0.22 + b * 0.78).toFixed(2)})`;
      const s = 0.75 + b * 1.9; g.fillRect(sx, sy, s, s);
    }
    // 22 bright hero stars with soft radial halos, delicate 4-point optical spikes, and twinkling
    for (let i = 0; i < 22; i++) {
      const sx = x + 12 + r() * (w - 24), sy = y + 12 + r() * (hh - 24), warm = r() < 0.38;
      const rad = 5 + r() * 5.5, gr = g.createRadialGradient(sx, sy, 0, sx, sy, rad);
      twk.push([sx, sy, rad]);
      gr.addColorStop(0, 'rgba(255,255,255,0.98)'); gr.addColorStop(0.28, warm ? 'rgba(255,222,180,0.55)' : 'rgba(186,216,255,0.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(sx - rad, sy - rad, rad * 2, rad * 2);
      if (rad > 7.5) {
        g.strokeStyle = warm ? 'rgba(255,236,204,0.34)' : 'rgba(210,230,255,0.34)'; g.lineWidth = 0.8;
        g.beginPath(); g.moveTo(sx - rad * 1.35, sy); g.lineTo(sx + rad * 1.35, sy); g.moveTo(sx, sy - rad * 1.35); g.lineTo(sx, sy + rad * 1.35); g.stroke();
      }
    }
    g.restore();
    twk.forEach(([sx, sy, rad], i) => ckMark(g, sx - rad, sy - rad, rad * 2, rad * 2, 'pulse', (i * 0.37) % 1)); }
  // the alcoves: a cushion, foliage (on the dark of its niche, so a card's edge doesn't show), soil, the replicator's glowing slot and menu, the water dispenser, a cup, a warm lamp
  { const [x, y, w, hh] = R.CUSH; rect(x, y, w, hh, '#4e5b6c', 150); for (let s = 0; s < w; s += 32) { grad(x + s, y, 32, hh, 'h', 'rgba(0,0,0,0.16)', 'rgba(255,255,255,0.06)'); rect(x + s, y, 2, hh, 'rgba(0,0,0,0.3)', 110); } speck(x, y, w, hh, 400, 0.05); }
  { const [x, y, w, hh] = R.PLANTB; rect(x, y, w, hh, '#3b4036', 140); speck(x, y, w, hh, 300, 0.05); ao(x, y, w, hh, 'b', 50, 0.4); }
  { const [x, y, w, hh] = R.PLANT, r = mulberry(612); g.clearRect(x, y, w, hh); // a bush seen from the side, leaves fanning up and out from its foot
    for (let i = 0; i < 1300; i++) { const t = Math.pow(r(), 0.6), a = -Math.PI / 2 + (r() - 0.5) * 2.4 * (0.35 + 0.65 * t), R0 = t * hh * 0.92, lx = x + w / 2 + Math.cos(a) * R0 * (w / hh) * 0.46, ly = y + hh - 6 + Math.sin(a) * R0;
      if (lx < x + 10 || lx > x + w - 10 || ly < y + 10) continue; const L = 10 + r() * 16, lit = 0.5 + 0.5 * (1 - (ly - y) / hh) * (0.7 + 0.3 * r()), gv = 80 + r() * 70, c = [gv * 0.5, gv, gv * 0.42 + r() * 18].map((v) => Math.round(Math.min(255, v * lit)));
      g.save(); g.translate(lx, ly); g.rotate(a + Math.PI / 2 + (r() - 0.5) * 0.9); g.fillStyle = `rgb(${c[0]},${c[1]},${c[2]})`; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(L * 0.32, -L * 0.5, 0, -L); g.quadraticCurveTo(-L * 0.32, -L * 0.5, 0, 0); g.fill();
      g.fillStyle = 'rgba(215,235,185,0.25)'; g.fillRect(-0.5, -L * 0.85, 1, L * 0.75); g.restore(); }
    g.strokeStyle = '#3c3322'; g.lineWidth = 3; for (let i = 0; i < 7; i++) { g.beginPath(); g.moveTo(x + w / 2 + (r() - 0.5) * 20, y + hh); g.lineTo(x + w / 2 + (r() - 0.5) * w * 0.5, y + hh * (0.45 + r() * 0.3)); g.stroke(); } }
  { const [x, y, w, hh] = R.SOIL; rect(x, y, w, hh, '#2b2219', 120); speck(x, y, w, hh, 500, 0.12); }
  { const [x, y, w, hh] = R.REPL; const gr = g.createRadialGradient(x + w / 2, y + hh * 0.55, 10, x + w / 2, y + hh * 0.55, w * 0.7); gr.addColorStop(0, '#f4fbff'); gr.addColorStop(0.5, '#a9d4f0'); gr.addColorStop(1, '#3b6680'); g.fillStyle = gr; g.fillRect(x, y, w, hh);
    g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 1; for (let s = 16; s < w; s += 16) { g.beginPath(); g.moveTo(x + s, y); g.lineTo(x + s, y + hh); g.stroke(); } rect(x, y + hh - 24, w, 24, '#20323e'); }
  { const [x, y, w, hh] = R.RMENU; rect(x, y, w, hh, '#000'); elbow(g, x + 6, y + 6, 24, 15, w - 12, 16, true, PE); txt('REPLICATOR', x + w - 8, y + 44, 13, '#F2C88F', 'right', 700);
    ['EARL GREY', 'COFFEE', 'SOUP', 'RATION', 'WATER', 'CUSTOM'].forEach((t, i) => { pill(x + 36, y + 58 + i * 27, w - 44, 21, [LI, '#D9B07E', PE, LI, '#F2C88F', '#7E5C8E'][i]); txt(t, x + w - 14, y + 69 + i * 27, 11, '#000', 'right', 700); });
    rect(x + 6, y + 58, 24, 72, '#7E5C8E'); txt('01', x + 26, y + 122, 10, '#000', 'right', 700);
    rect(x + 6, y + 134, 24, 84, '#D9B07E'); txt('02', x + 26, y + 210, 10, '#000', 'right', 700);
    pill(x + 36, y + hh - 24, w - 44, 16, '#8DBF84'); txt('READY', x + 36 + (w - 44) / 2, y + hh - 15, 10, '#041208', 'center', 700); ckMark(g, x + 36, y + hh - 24, w - 44, 16, 'pulse', 0.6); }
  { const [x, y, w, hh] = R.WATER; rect(x, y, w, hh, '#0b1014'); grad(x + 10, y + 10, w - 20, hh - 40, 'v', '#bfe6ff', '#3e86b8'); txt('WATER', x + w / 2, y + hh - 16, 16, '#bfe6ff', 'center', 700); }
  { const [x, y, w, hh] = R.CUP; grad(x, y, w, hh, 'h', '#bdb8ae', '#f2efe8'); }
  { const [x, y, w, hh] = R.LAMPW; grad(x, y, w, hh, 'v', '#fff4dc', '#ffe0aa'); }
  { const [x, y, w, hh] = R.AMB; grad(x, y, w, hh, 'v', '#ffd9a0', '#f29a3c'); rect(x, y + hh - 4, w, 4, '#c8701c'); }
  { const [x, y, w, hh] = R.SIGNB; rect(x, y, w, hh, '#121214', 150); rect(x + 4, y + 4, w - 8, hh - 8, '#1d1e21', 150); }
  // corridor floor light-wash & ceiling cornice AO (wider, softer warm pool on floor; deeper architectural shadow at ceiling)
  { const [x, y, w, hh] = R.SHADE, hw = w / 2, iy = y + 128, ih = 256; g.clearRect(x, y, w, hh);
    for (let r = 0; r < hh - 128; r++) { const f = Math.min(1, Math.max(0, (iy + ih - (y + 128 + r)) / ih)); // f: 0 at the wall .. 1 at the gradient's far edge
      const lineA = f < 0.055 ? 0.56 * (1 - f / 0.055) : 0, glowA = 0.13 * Math.pow(1 - f, 1.35) * Math.min(1, (f - 0.055) / 0.045);
      g.fillStyle = lineA > 0 ? `rgba(8,6,4,${lineA.toFixed(3)})` : `rgba(255,232,200,${Math.max(0, glowA).toFixed(3)})`; g.fillRect(x, y + 128 + r, hw, 1);
      g.fillStyle = `rgba(6,5,4,${(0.54 * Math.pow(1 - f, 1.85)).toFixed(3)})`; g.fillRect(x + hw, y + 128 + r, hw, 1); }
    R.GLOWF = [x + 32, iy, 64, ih]; R.AOC = [x + hw + 32, iy, 64, ih]; }
  const map = tex(cv), nm = normalTex(hv, 3.2); map.userData.static = nm.userData.static = 1; // (drawn once: decks.js deckDropStatic)
  const mat = new THREE.MeshStandardMaterial({ map, normalMap: nm, roughness: 0.78, metalness: 0.08, envMapIntensity: 0.35, vertexColors: true }); // (vertex colours: the light's shape, ckCol)
  mat.normalScale.set(0.9, 0.9);
  const glow = ckScreenMat(new THREE.MeshBasicMaterial({ map, toneMapped: false, color: 0xe0d9cf })); // (live animation + close-up LCD pixel grid)
  const leaf = new THREE.MeshStandardMaterial({ map, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.75, metalness: 0, envMapIntensity: 0.3 }); // the planters' leaves
  // a region's uv for a fraction (fx across, fy up), kept a few pixels inside the cell so mipmaps don't bleed
  const uv = (k, fx, fy) => { const [x, y, w, hh] = R[k], p = 3; return [(x + p + fx * (w - 2 * p)) / AW, 1 - (y + p + (1 - fy) * (hh - 2 * p)) / AH]; };
  const shade = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  shade.color.setHex(ALERTS[state.alert].strip).multiplyScalar(1.9); stripMats.push(shade); // (its pools of light follow the strips' colour at an alert)
  return (CK.atlas = { R, cv, map, mat, glow, leaf, shade, uv });
}

// ---------- geometry in a wall's own frame, bent onto its line ----------
// span: world points P (in order along the wall), the corridor-side normal per point; u along, d out into the corridor
function ckSpan(pts, nIs) {
  const s = [0]; for (let i = 1; i < pts.length; i++) s.push(s[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const L = s[s.length - 1], n = pts.map((p, i) => { const a = nIs[Math.max(0, i - 1)], b = nIs[Math.min(nIs.length - 1, i)], x = a[0] + b[0], z = a[1] + b[1], l = Math.hypot(x, z) || 1; return [x / l, z / l]; });
  // where long faces are split: every point, but merging the rings' short steps while they stay within 6 mm of the curve
  const sp = []; let last = 0, lastI = 0;
  for (let i = 1; i < pts.length - 1; i++) { const A = pts[lastI], B = pts[i + 1], dx = B[0] - A[0], dz = B[1] - A[1], l = Math.hypot(dx, dz) || 1;
    let dev = 0; for (let j = lastI + 1; j <= i; j++) dev = Math.max(dev, Math.abs((pts[j][0] - A[0]) * dz - (pts[j][1] - A[1]) * dx) / l);
    if (dev > 0.006 || s[i + 1] - last > 3) { sp.push(s[i]); last = s[i]; lastI = i; } }
  const seg = (u) => { let lo = 0, hi = pts.length - 2; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (s[m] <= u) lo = m; else hi = m - 1; } return lo; }; // the step u lies on
  const at = (u, d) => { const i = seg(u), l = s[i + 1] - s[i] || 1, f = Math.max(0, Math.min(1, (u - s[i]) / l)), A = pts[i], B = pts[i + 1];
    let nx = n[i][0] + (n[i + 1][0] - n[i][0]) * f, nz = n[i][1] + (n[i + 1][1] - n[i][1]) * f; const nl = Math.hypot(nx, nz) || 1; nx /= nl; nz /= nl;
    const t = [(B[0] - A[0]) / l, (B[1] - A[1]) / l], b = [A[0] + (B[0] - A[0]) * f, A[1] + (B[1] - A[1]) * f]; return { x: b[0] + nx * d, z: b[1] + nz * d, n: [nx, nz], t }; };
  return { pts, s, L, sp, at };
}
// Shaped light (light pass part 1, Nov 30): the deck's light is one even recipe, so the wall modules carry the light's
// shape in their vertex colours, worked out as they are built: brightest under the cove at the top of the wall and
// falling away down it (a little warm at the top), the base and the undersides in shade, recesses darker, the cornice
// catching the cove along its lower edge. It also brings the pale panels down from the clipped white they had. The
// engineering look is dark already and only gets the shape, gently. ckCol(height, depth out of the wall, normal's y, eng).
const CK_COL0 = [0.6, 0.6, 0.6];
function ckCol(y, d, ny, eng) {
  let g;
  if (ny > 0.5) g = 0.56; else if (ny < -0.5) g = 0.36;
  else if (y > 2.37) g = 0.4;
  else if (y >= 1.0) g = 0.52 + 0.24 * (y - 1.0) / 1.36;
  else if (y >= 0.1) g = 0.4 + 0.12 * (y - 0.1) / 0.9;
  else g = 0.34;
  if (d < -0.01) g *= 0.82;
  if (eng) { g = 0.7 + 0.55 * (g - 0.36); return [g, g, g]; }
  const w = 0.05 * Math.max(0, Math.min(1, (y - 1.0) / 1.36));
  return [g * (1 + w), g, g * (1 - 1.6 * w)];
}
// the emitter: buckets of triangles per material; faces split along u where the wall bends
function ckEmitter() {
  const B = {}, buck = (k) => B[k] || (B[k] = { p: [], n: [], u: [], c: [] });
  const tri = (k, V) => { const b = buck(k), [a, c, e] = V, ux = c.p[0] - a.p[0], uy = c.p[1] - a.p[1], uz = c.p[2] - a.p[2], vx = e.p[0] - a.p[0], vy = e.p[1] - a.p[1], vz = e.p[2] - a.p[2];
    const gx = uy * vz - uz * vy, gy = uz * vx - ux * vz, gz = ux * vy - uy * vx, N = a.n, flip = gx * N[0] + gy * N[1] + gz * N[2] < 0, o = flip ? [a, e, c] : [a, c, e];
    o.forEach((v) => { b.p.push(...v.p); b.n.push(...v.n); b.u.push(...v.uv); if (k === 'kit') { const c = v.c || CK_COL0; b.c.push(c[0], c[1], c[2]); } }); }; // (the kit's faces carry their light: ckCol)
  const quad = (k, V) => { tri(k, [V[0], V[1], V[2]]); tri(k, [V[0], V[2], V[3]]); };
  return { B, tri, quad };
}
// face builders on a span (A: the atlas; uvf(reg, fx, fy))
function ckFaces(E, S, A, look) {
  look = look || { e: false };
  const cuts = (u0, u1) => { const c = [u0]; S.sp.forEach((v) => { if (v > u0 + 0.02 && v < u1 - 0.02) c.push(v); }); c.push(u1); return c; };
  const V = (u, y, d, nrm, uv) => { const q = S.at(u, d), n = nrm(q); return { p: [q.x, y, q.z], n, uv, c: ckCol(y, d, n[1], look.e) }; };
  const fr = (q) => [q.n[0], 0, q.n[1]], up = () => [0, 1, 0], dn = () => [0, -1, 0];
  const R = (reg) => (fx, fy) => !reg ? [0, 0] : reg[0] === '#' ? look.sc(+reg.slice(1), fx, fy) : A.uv(look.e && CK_LOOKSET.has(reg) ? 'e' + reg : reg, fx, fy); // ('#n': cell n of the deck's screens)
  return {
    // a face looking out of the wall at depth d: [u0, u1] x [y0, y1]; its region's fractions run (fu0..fu1, fy0..fy1)
    front(k, reg, u0, u1, y0, y1, d, fu0, fu1, fy0, fy1) { const r = R(reg), c = cuts(u0, u1); fu0 = fu0 === undefined ? 0 : fu0; fu1 = fu1 === undefined ? 1 : fu1; fy0 = fy0 === undefined ? 0 : fy0; fy1 = fy1 === undefined ? 1 : fy1;
      const fu = (u) => fu0 + (fu1 - fu0) * (u - u0) / (u1 - u0 || 1);
      for (let i = 0; i + 1 < c.length; i++) { const a = c[i], b = c[i + 1]; E.quad(k, [V(a, y0, d, fr, r(fu(a), fy0)), V(b, y0, d, fr, r(fu(b), fy0)), V(b, y1, d, fr, r(fu(b), fy1)), V(a, y1, d, fr, r(fu(a), fy1))]); } },
    // a level face (top if face = 'up', underside if 'down') at height y from depth d0 to d1
    flat(k, reg, u0, u1, d0, d1, y, face) { const r = R(reg), c = cuts(u0, u1), nf = face === 'up' ? up : dn;
      for (let i = 0; i + 1 < c.length; i++) { const a = c[i], b = c[i + 1], fa = (a - u0) / (u1 - u0 || 1), fb = (b - u0) / (u1 - u0 || 1);
        E.quad(k, [V(a, y, d0, nf, r(fa, 0)), V(b, y, d0, nf, r(fb, 0)), V(b, y, d1, nf, r(fb, 1)), V(a, y, d1, nf, r(fa, 1))]); } },
    // an upright card through (uc, dc), turned ang from the wall's line, w wide (the planters' leaves); fx across its region
    card(k, reg, uc, dc, w, ang, y0, y1, fx0, fx1) { const r = R(reg), ca = Math.cos(ang), sa = Math.sin(ang), c = S.at(uc, dc), sg = ca < 0 ? -1 : 1;
      const nn = [(-c.t[0] * sa + c.n[0] * ca) * sg, 0, (-c.t[1] * sa + c.n[1] * ca) * sg], P = (sx, y, fx) => { const q = S.at(uc + ca * sx, dc + sa * sx); return { p: [q.x, y, q.z], n: nn, uv: r(fx, y === y0 ? 0 : 1) }; };
      E.quad(k, [P(-w / 2, y0, fx0), P(w / 2, y0, fx1), P(w / 2, y1, fx1), P(-w / 2, y1, fx0)]); },
    // an end face across the wall at u, facing +u (sgn 1) or -u
    side(k, reg, u, y0, y1, d0, d1, sgn) { const r = R(reg), nf = (q) => [q.t[0] * sgn, 0, q.t[1] * sgn];
      E.quad(k, [V(u, y0, d0, nf, r(0, 0)), V(u, y0, d1, nf, r(1, 0)), V(u, y1, d1, nf, r(1, 1)), V(u, y1, d0, nf, r(0, 1))]); },
    // a box standing off the wall: front, top, underside, both ends (reg for the front, sreg the rest)
    box(k, reg, sreg, u0, u1, y0, y1, d0, d1, o) { o = o || {}; this.front(k, reg, u0, u1, y0, y1, d1, o.fu0, o.fu1, o.fy0, o.fy1);
      if (!o.noTop) this.flat(k, sreg, u0, u1, d0, d1, y1, 'up'); if (!o.noBot) this.flat(k, sreg, u0, u1, d0, d1, y0, 'down');
      this.side(k, sreg, u0, y0, y1, d0, d1, -1); this.side(k, sreg, u1, y0, y1, d0, d1, 1); },
    // a recess into the wall: its back at depth -dd, four sides
    recess(k, reg, sreg, u0, u1, y0, y1, dd) { this.front(k, reg, u0, u1, y0, y1, -dd); this.flat(k, sreg, u0, u1, -dd, 0, y0, 'up'); this.flat(k, sreg, u0, u1, -dd, 0, y1, 'down');
      this.side(k, sreg, u0, y0, y1, -dd, 0, 1); this.side(k, sreg, u1, y0, y1, -dd, 0, -1); },
    // an upright round bar at (u, d), radius r (the half facing the corridor)
    post(k, reg, u, d, r, y0, y1, n) { n = n || 8; const rr = R(reg), pts = [];
      for (let i = 0; i <= n; i++) { const a = -Math.PI * 0.1 + Math.PI * 1.2 * i / n; pts.push([Math.cos(a), Math.sin(a), i / n]); }
      for (let i = 0; i < n; i++) { const [c0, s0, f0] = pts[i], [c1, s1, f1] = pts[i + 1];
        const P = (c, s, y, f) => { const q = S.at(u + c * r, d + s * r); return { p: [q.x, y, q.z], n: [q.t[0] * c + q.n[0] * s, 0, q.t[1] * c + q.n[1] * s], uv: rr(f, y === y0 ? 0 : 1), c: ckCol(y, d, 0, look.e) }; };
        E.quad(k, [P(c0, s0, y0, f0), P(c1, s1, y0, f1), P(c1, s1, y1, f1), P(c0, s0, y1, f0)]); }
      const c = S.at(u, d), cap = (i) => { const q = S.at(u + pts[i][0] * r, d + pts[i][1] * r); return { p: [q.x, y1, q.z], n: [0, 1, 0], uv: rr(0.5, 1) }; };
      for (let i = 0; i < n; i++) E.tri(k, [{ p: [c.x, y1, c.z], n: [0, 1, 0], uv: rr(0.5, 1) }, cap(i), cap(i + 1)]); },
  };
}

// ---------- which look: the engineering hull from plan m 100 aft ----------
// A corridor piece wholly aft of m 99.5 is engineering all along (Deck 4's cross passage on m 100 is), one wholly forward
// of 100.5 the saucer's; one that runs across the line changes look at m 100 (a bulkhead frame stands there).
const CK_ENG_M = 100;
// (kept in a table of its own, not on the piece: a new property on the pieces made the hot loops that read them, the
// sector raster among them, three times slower)
const CK_LOOKS = new WeakMap();
function ckPieceLook(q) { let l = CK_LOOKS.get(q); if (l) return l; const L = q.line || q.poly || [], ms = L.map((p) => p[0]);
  if (q.ring || !ms.length) l = 'crew'; else { const lo = Math.min(...ms), hi = Math.max(...ms); l = lo >= CK_ENG_M - 0.5 ? 'eng' : hi <= CK_ENG_M + 0.5 ? 'crew' : 'split'; }
  CK_LOOKS.set(q, l); return l; }
const ckEngAt = (q, m) => { const l = q ? ckPieceLook(q) : 'crew'; return l === 'eng' || (l === 'split' && m >= CK_ENG_M); };

// ---------- placement: spans, bays, features ----------
const CK_FEAT = { // w: width on the wall; zone: 'up' (above the rail), 'lo' (below it) or 'full' (cuts the rail)
  display: { w: 1.16, zone: 'up' }, status: { w: 0.46, zone: 'up' }, vent: { w: 0.9, zone: 'up' }, lowvent: { w: 0.8, zone: 'lo' }, hatch: { w: 0.74, zone: 'lo' },
  conduit: { w: 0.9, zone: 'full' }, fire: { w: 0.5, zone: 'full' }, arms: { w: 0.76, zone: 'full' }, jeff: { w: 0.88, zone: 'full' }, statvent: { w: 0.8, zone: 'full' },
  // variety (part 2): viewports where the corridor meets the hull; alcoves let into the wall
  deckmap: { w: 1.0, zone: 'full' }, // the tall map panels by junctions (Nov 29, Designer: bow-up whole deck, a terminal)
  window: { w: 0.6, zone: 'up' }, bench: { w: 1.5, zone: 'full' }, planter: { w: 1.3, zone: 'full' }, repl: { w: 0.92, zone: 'full' }, water: { w: 0.62, zone: 'full' },
};
const CK_ALCOVE = { bench: 3, planter: 3, repl: 2, water: 2 }; // which alcove (weights); only where a store, machinery or bare hull is behind
const CK_ALC_OK = new Set(['store', 'mach', 'hull']);
const CK_BEHIND = { // the room behind the wall: feature weights and how busy
  cabin: [{ status: 2, vent: 2, lowvent: 2, statvent: 1, hatch: 1, display: 0.6, conduit: 0.3, jeff: 0.3 }, 0.75],
  wash: [{ vent: 3, lowvent: 2, hatch: 1, conduit: 1, statvent: 1 }, 0.8],
  mach: [{ conduit: 3, hatch: 2, jeff: 2, vent: 2, status: 2, lowvent: 1, statvent: 1 }, 1.3],
  store: [{ hatch: 2, status: 2, lowvent: 1, conduit: 1, statvent: 1 }, 1],
  work: [{ display: 3, status: 2, vent: 1, statvent: 1 }, 1.15],
  hero: [{ display: 2, status: 2, vent: 1, hatch: 1, statvent: 1 }, 1.1],
  hull: [{ vent: 2, lowvent: 2, conduit: 1, hatch: 1, jeff: 1 }, 0.7],
  other: [{ status: 1, vent: 1, hatch: 1, display: 1, lowvent: 1 }, 1],
};
const ckBehindKind = (s) => { if (!s) return 'hull'; const t = s.type || '';
  if (/cabin|quad|guest/.test(t)) return 'cabin'; if (/wash|rest|refuse/.test(t)) return 'wash'; if (/machin|dc/.test(t)) return 'mach'; if (t === 'store') return 'store';
  if (/office|lab/.test(t)) return 'work'; if (t === 'hero') return 'hero'; return 'other'; };
const CK_SECURE = /secur|armou?r|brig|marine|weapon|tactical|phaser|torpedo/i;
const CK_SLOT = { panel: 'hatch', extinguisher: 'fire', terminal: 'status', display: 'display', alarm: 'fire', arms: 'arms' };
// a section's code on the signs: the saucer's outer sections 01-08, inner 11-18, the engineering hull's 21 on (deckshell.js SECTOR_KEY)
const ckSection = (m, x) => { const k = SECTOR_KEY(m, x), v = +k.slice(1); return String(k[0] === 'o' ? v + 1 : k[0] === 'i' ? 11 + v : 21 + v).padStart(2, '0'); };
// a room's name on a direction sign: up to a comma or an "and", in capitals
const ckShort = (s) => { let t = s.split(/,| and /)[0].replace(/’/g, "'").trim().toUpperCase(); if (t.length > 26) t = t.slice(0, 25).trim() + '.'; return t; };

// n: deck; S: the shell (doors, F); runs: [[{ A, B, nI, L }] in order, .piece]; opts: deckShellBuild's
function corrKitBuild(n, K, S, runs, opts, inHand) {
  const TK = {}, tk0 = performance.now(), SH = S, ta = performance.now(), A = corrKitAtlas(), t0 = performance.now(), HC = STD.corridor.h, E = ckEmitter(), F = S.F, pcs = F.corr.pieces;
  const G = shipCorridorGraph(n), W = (p) => [p[1], p[0] - 64], keep = opts.keep || [], dens = CK_DENSITY[n] || 0.35, O = shipDeckOutline(n);
  const inPl = (Q, m, x) => { let c = false; for (let i = 0, j = Q.length - 1; i < Q.length; j = i++) { const A = Q[i], B = Q[j], am = A[0], ax = A[1], bm = B[0], bx = B[1]; if ((ax > x) !== (bx > x) && m < (bm - am) * (x - ax) / (bx - ax) + am) c = !c; } return c; };
  const rooms = F.spaces.filter((s) => s.poly && s.poly.length > 2 && s.t !== 'c' && s.t !== 'v').map((s) => { let b = [1e9, -1e9, 1e9, -1e9]; s.poly.forEach(([m, x]) => { b = [Math.min(b[0], m), Math.max(b[1], m), Math.min(b[2], x), Math.max(b[3], x)]; }); return { s, b }; });
  const RG = new Map(), RC = 4; rooms.forEach((q) => { for (let i = Math.floor(q.b[0] / RC); i <= Math.floor(q.b[1] / RC); i++) for (let j = Math.floor(q.b[2] / RC); j <= Math.floor(q.b[3] / RC); j++) { const k = i + ',' + j; if (!RG.has(k)) RG.set(k, []); RG.get(k).push(q); } });
  const roomAt = (x, z) => { const m = z + 64, L = RG.get(Math.floor(m / RC) + ',' + Math.floor(x / RC)); if (!L) return null; const r = L.find((q) => m >= q.b[0] && m <= q.b[1] && x >= q.b[2] && x <= q.b[3] && inPl(q.s.poly, m, x)); return r ? r.s : null; }; // (rooms in a 4 m grid)
  const corrAt = (x, z) => pcs.some((q) => S.inQ(q, z + 64, x));
  const secure = rooms.filter((q) => CK_SECURE.test(q.s.n || '')).map((q) => W([(q.b[0] + q.b[1]) / 2, (q.b[2] + q.b[3]) / 2]));
  // corridor junctions (three or more corridor edges) and lift doors: displays gather there
  const deg = G.nodes.map(() => 0); G.edges.forEach(([a, b]) => { if (G.nodes[b].k !== 'door') deg[a]++; if (G.nodes[a].k !== 'door') deg[b]++; });
  const junc = G.nodes.filter((q, i) => q.k === 'junction' && deg[i] > 2 && !inHand(q.p[0], q.p[1]));
  const hubs = junc.map((q) => W(q.p)).concat(S.doors.filter((d) => d.lift).map((d) => W(d.p)));
  const doorsW = S.doors.map((d) => ({ d, p: W(d.p) }));

  // 1. spans: each run split where it turns more than 12 degrees
  const spans = [];
  runs.forEach((run) => {
    if (!run.length) return; const closed = run.length > 2 && Math.hypot(run[0].A[0] - run[run.length - 1].B[0], run[0].A[1] - run[run.length - 1].B[1]) < 0.02;
    let cur = [run[0]];
    const endKind = (p) => doorsW.some((q) => Math.hypot(q.p[0] - p[0], q.p[1] - p[1]) < 0.95) ? 'door' : 'open';
    const flush = (k0, k1) => { let pts = [cur[0].A].concat(cur.map((w) => w.B)), nIs = cur.map((w) => w.nI); const a = cur[0], u = [(a.B[0] - a.A[0]) / a.L, (a.B[1] - a.A[1]) / a.L];
      if (u[0] * a.nI[1] - u[1] * a.nI[0] < 0) { pts = pts.reverse(); nIs = nIs.reverse(); [k0, k1] = [k1, k0]; } // so u runs to your right as you face the wall
      spans.push({ S: ckSpan(pts, nIs), e0: k0, e1: k1, piece: run.piece }); };
    let k0 = closed ? 'corner' : endKind(run[0].A);
    for (let i = 1; i < run.length; i++) { const a = cur[cur.length - 1], b = run[i], ua = [(a.B[0] - a.A[0]) / a.L, (a.B[1] - a.A[1]) / a.L], ub = [(b.B[0] - b.A[0]) / b.L, (b.B[1] - b.A[1]) / b.L];
      if (ua[0] * ub[0] + ua[1] * ub[1] < Math.cos(12 * Math.PI / 180)) { flush(k0, 'corner'); cur = [b]; k0 = 'corner'; } else cur.push(b); }
    flush(k0, closed ? 'corner' : endKind(run[run.length - 1].B));
  });
  // 2. bays of about 2.4 m
  const bays = [];
  spans.forEach((sp, si) => { const L = sp.S.L; if (L < 0.05) return; const nb = Math.max(1, Math.round(L / 2.4)), w = L / nb;
    for (let b = 0; b < nb; b++) { const u0 = b * w, u1 = (b + 1) * w, c = sp.S.at((u0 + u1) / 2, 0), back = sp.S.at((u0 + u1) / 2, -0.45);
      const bay = { si, sp, u0, u1, w, c: [c.x, c.z], n: c.n, first: b === 0, last: b === nb - 1, f: null, up: 0, lo: 0, key: null };
      const seed = Math.abs(Math.round(c.x * 73.1 + c.z * 191.7 + n * 1013)); bay.rnd = mulberry(seed);
      bay.up = Math.floor(bay.rnd() * 6); bay.lo = Math.floor(bay.rnd() * 3); if (bay.up === 2 && bay.rnd() < 0.5) bay.up = 0;
      bay.behind = roomAt(back.x, back.z); bay.kind = ckBehindKind(bay.behind); bay.e = ckEngAt(pcs[sp.piece], c.z + 64);
      bay.door0 = b === 0 && sp.e0 === 'door'; bay.door1 = b === nb - 1 && sp.e1 === 'door';
      bay.kept = keep.some(([kx, kz, r]) => Math.hypot(kx - c.x, kz - c.z) < r + w / 2);
      bays.push(bay); } });
  // what lies behind a bay, marching into the wall at eye height: the first room, corridor and hull edge (m in from the wall)
  const probe = (b) => { if (b.pr) return b.pr; const o = { room: 9, corr: 9, hull: 9 };
    for (let k = 0.08; k < 4; k += 0.08) { const x = b.c[0] - b.n[0] * k, z = b.c[1] - b.n[1] * k, m = z + 64;
      if (o.hull > 8 && Math.abs(x) > O.at(m, 4)) o.hull = k; if (o.room > 8 && roomAt(x, z)) o.room = k; if (o.corr > 8 && corrAt(x, z)) o.corr = k; if (o.hull < 9) break; }
    return (b.pr = o); };
  // room for a feature in a bay (clear of a door's control panel)
  const room = (b) => b.w - 0.3 - (b.door0 ? 0.45 : 0) - (b.door1 ? 0.45 : 0);
  const fits = (b, k) => !b.kept && !b.f && room(b) >= CK_FEAT[k].w && !inHand((b.c[1] + 64), b.c[0]) && !(b.sign && CK_FEAT[k].zone !== 'lo');
  const placed = []; const near = (k, p, r) => placed.some((q) => (k === '*' ? CK_ALCOVE[q.k] : q.k === k) && Math.hypot(q.p[0] - p[0], q.p[1] - p[1]) < r);
  const put = (b, k) => { b.f = k; placed.push({ k, p: b.c }); };
  TK.bays = Math.round(performance.now() - tk0);
  // 3. the graph's wall slots first
  G.slots.forEach((sl) => { const p = W(sl.p), f = [sl.f[1], sl.f[0]], k = CK_SLOT[sl.k] || 'status'; let best = null;
    bays.forEach((b) => { if (b.n[0] * f[0] + b.n[1] * f[1] < 0.8) return; const d = Math.hypot(b.c[0] - p[0], b.c[1] - p[1]); if (d < b.w / 2 + 0.3 && (!best || d < best[0])) best = [d, b]; });
    if (best && fits(best[1], k) && !(k === 'fire' && near('fire', best[1].c, 10))) put(best[1], k); });

  // 4. direction signs (wayfinding): on each corridor coming into a junction, a plaque on the wall about 2.5 m before it
  // (the right-hand wall as you walk in, else the left) with arrows to the lifts and the main rooms on the shortest routes
  // along the corridor graph, and the section's code
  const signs = []; let RT = null; // (RT: the corridor routes, for the screens too)
  { const N = G.nodes, adj = N.map(() => []); G.edges.forEach(([a, b, L]) => { adj[a].push([b, L]); adj[b].push([a, L]); });
    const liftsOpen = opts.lifts && opts.lifts.length ? opts.lifts : [1, 2, 3, 4], tg = [];
    N.forEach((q) => { if (q.k !== 'door') return; const s = F.spaces.find((sp) => (sp.id || sp.n) === q.room); if (!s) return;
      if (q.lift) { const no = +(String(s.id || s.n).match(/L(\d)$/) || [0, 0])[1]; if (no && liftsOpen.includes(no)) tg.push({ i: q.i, name: 'LIFT ' + no, lift: true }); }
      else if (s.type === 'hero') tg.push({ i: q.i, name: ckShort(s.n), lift: false }); });
    const dij = (src) => { const D = new Float64Array(N.length).fill(1e9), first = new Int32Array(N.length).fill(-1), done = new Uint8Array(N.length); D[src] = 0;
      for (;;) { let u = -1, best = 1e9; for (let i = 0; i < N.length; i++) if (!done[i] && D[i] < best) { best = D[i]; u = i; } if (u < 0) break; done[u] = 1;
        if (u !== src && N[u].k === 'door') continue; // routes don't run through rooms
        adj[u].forEach(([v, L]) => { if (D[u] + L < D[v]) { D[v] = D[u] + L; first[v] = u === src ? v : first[u]; } }); }
      return { D, first }; };
    RT = { N, tg, dij };
    const pieceAt = (p) => pcs.find((q) => S.inQ(q, p[0], p[1]));
    junc.forEach((J) => {
      const Jw = W(J.p), pq = pieceAt(J.p); if (pq && pq.minor) return;
      const R0 = dij(J.i), legs = adj[J.i].filter(([v]) => N[v].k !== 'door').map(([v]) => { const d = [W(N[v].p)[0] - Jw[0], W(N[v].p)[1] - Jw[1]], l = Math.hypot(...d) || 1; return { v, d: [d[0] / l, d[1] / l] }; });
      const tlist = tg.map((t) => ({ t, D: R0.D[t.i], leg: R0.first[t.i] })).filter((o) => o.D < 1e8 && o.D > 1.5 && o.leg >= 0);
      legs.forEach((ap) => {
        const f = [-ap.d[0], -ap.d[1]], rt = [-f[1], f[0]], bk = [Jw[0] - f[0] * 2.6, Jw[1] - f[1] * 2.6], q = pieceAt([bk[1] + 64, bk[0]]);
        if (!q || q.minor || junc.some((o) => o !== J && Math.hypot(W(o.p)[0] - bk[0], W(o.p)[1] - bk[1]) < 1.8)) return;
        // rows: the nearest lifts, then the nearest main rooms, ahead or to either side (not back the way you came)
        const dir = (leg) => { const lg = legs.find((o) => o.v === leg); if (!lg) return null; const dt = lg.d[0] * f[0] + lg.d[1] * f[1], sd = lg.d[0] * rt[0] + lg.d[1] * rt[1]; return dt > 0.6 ? 'ahead' : sd > 0 ? 'right' : 'left'; };
        const cand = tlist.filter((o) => o.leg !== ap.v).map((o) => Object.assign({ dir: dir(o.leg) }, o)).filter((o) => o.dir).sort((a, b) => (b.t.lift - a.t.lift) || a.D - b.D);
        const rows = [], seen = new Set(), per = {}; let nl = 0;
        cand.forEach((o) => { if (rows.length >= 4 || seen.has(o.t.name)) return; if (o.t.lift && nl >= 2) return; if (!o.t.lift && (per[o.dir] || 0) >= 2) return;
          seen.add(o.t.name); rows.push(o); if (o.t.lift) nl++; else per[o.dir] = (per[o.dir] || 0) + 1; });
        if (!rows.length) return;
        const ord = { left: 0, ahead: 1, right: 2 }; rows.sort((a, b) => ord[a.dir] - ord[b.dir] || b.t.lift - a.t.lift || a.D - b.D);
        // overhead, over the corridor's middle, facing you as you come (Designer, Nov 29: wall arrows were ambiguous)
        const bw = Math.min(1.1, (q.w || 2.2) - 0.5);
        signs.push({ c: bk, f, rt, bw, e: ckEngAt(q, bk[1] + 64), rows: rows.map((o) => ({ dir: o.dir, name: o.t.name, lift: o.t.lift, d: Math.max(5, Math.round(o.D / 5) * 5) })), code: n + '-' + ckSection(bk[1] + 64, bk[0]) }); });
    }); }

  TK.signs = Math.round(performance.now() - tk0);
  // 5. viewports: a bay with nothing but the hull behind it (the hull's side within 4.0 m at eye height) gets a live viewport
  bays.forEach((b) => { if (b.kind !== 'hull' || b.f || b.sign || room(b) < 0.6 || !fits(b, 'window')) return; const pr = probe(b);
    if (pr.hull < 4.0 && pr.room > pr.hull && pr.corr > pr.hull && !placed.some((q) => q.k === 'window' && Math.hypot(q.p[0] - b.c[0], q.p[1] - b.c[1]) < 1.8)) { put(b, 'window'); b.fw = Math.min(1.45, room(b)); b.wd = pr.hull; } });
  // 6. rules, run by run in order
  bays.forEach((b, i) => {
    if (b.f || b.kept) return; const r = b.rnd, prev = i > 0 && bays[i - 1].si === b.si ? bays[i - 1].f : null;
    if (!near('fire', b.c, 24) && fits(b, 'fire')) return put(b, 'fire');
    const sec = secure.some((p) => Math.hypot(p[0] - b.c[0], p[1] - b.c[1]) < 12);
    if ((sec && !near('arms', b.c, 16) || !near('arms', b.c, 45) && r() < 0.04) && fits(b, 'arms')) return put(b, 'arms');
    const hub = hubs.some((p) => Math.hypot(p[0] - b.c[0], p[1] - b.c[1]) < 5);
    if (hub && fits(b, 'deckmap') && !near('deckmap', b.c, 16) && placed.filter((q) => q.k === 'deckmap').length < 10 && r() < 0.8) return put(b, 'deckmap');
    if (hub && !near('display', b.c, 9) && r() < 0.7 && fits(b, 'display')) return put(b, 'display');
    // an alcove now and then, where a store, machinery or the bare hull is behind (never a cabin), with room behind the wall
    if (CK_ALC_OK.has(b.kind) && !near('*', b.c, 14) && r() < 0.3) { const pr = probe(b);
      if (pr.corr > 0.8 && pr.hull > 1.0) { const ok = Object.entries(CK_ALCOVE).filter(([k]) => fits(b, k) && !near(k, b.c, 40)), tot = ok.reduce((a, [, v]) => a + v, 0);
        let x = r() * tot; for (const [k, v] of ok) { x -= v; if (x <= 0) return put(b, k); } } }
    const [wts, mult] = CK_BEHIND[b.kind]; if (r() > dens * mult * (hub ? 1.3 : 1)) return;
    const opts2 = Object.entries(wts).filter(([k]) => k !== prev && fits(b, k) && !(k === 'display' && near('display', b.c, 5))), tot = opts2.reduce((a, [, v]) => a + v, 0);
    let x = r() * tot; for (const [k, v] of opts2) { x -= v; if (x <= 0) return put(b, k); } });

  TK.rules = Math.round(performance.now() - tk0);
  // 6b. what each wall display shows (ckScreens): by a junction or a lift the map, elsewhere the section's directory, one in
  // three a systems screen; all drawn into one image for the deck
  const scells = [], dirAt = new Map(), sysAt = {}, liftsW = SH.doors.filter((d) => d.lift).map((d) => ({ no: d.lift, p: W(d.p) }));
  const nearNode = (p) => { let b = -1, bd = 1e9; RT.N.forEach((q, i) => { if (q.k === 'door') return; const w = W(q.p), d = Math.hypot(w[0] - p[0], w[1] - p[1]); if (d < bd) { bd = d; b = i; } }); return [b, bd]; };
  const liftDist = (p) => { const [s0, d0] = nearNode(p); if (s0 < 0) return []; const R0 = RT.dij(s0), best = {};
    RT.tg.forEach((t) => { if (!t.lift) return; const no = +t.name.slice(5), d = R0.D[t.i] + d0; if (d < 1e8 && (!(no in best) || d < best[no])) best[no] = d; });
    return Object.entries(best).map(([no, d]) => ({ no, d: Math.max(5, Math.round(d / 5) * 5) })).sort((a, c) => a.d - c.d); };
  const placeOf = (m, x) => { const k = SECTOR_KEY(m, x); return k[0] === 'o' ? 'SAUCER, OUTER' : k[0] === 'i' ? 'SAUCER, INNER' : 'ENGINEERING HULL'; };
  // the rooms round a display: every door within 22 m, nearest first, like rooms grouped ("CREW CABIN ×6", C01–06)
  const roomsNear = (p) => { const by = new Map(); SH.doors.forEach((d) => { if (d.lift) return; const w = W(d.p), dd = Math.hypot(w[0] - p[0], w[1] - p[1]); if (dd > 22) return;
      const nm = ckShort(d.s.n), id = d.s.id ? d.s.id.split('-')[1] : '', c = /^[A-Z]+\d+$/.test(id) ? id : id.toUpperCase().slice(0, 7);
      if (!by.has(nm)) by.set(nm, { cs: [], d: dd }); const o = by.get(nm); o.cs.push(c); o.d = Math.min(o.d, dd); });
    return [...by].sort((a, c) => a[1].d - c[1].d).map(([nm, o]) => { const c = o.cs.filter(Boolean).sort(); return { name: c.length > 1 ? nm + ' ×' + c.length : nm, code: c.length > 1 ? c[0] + '–' + c[c.length - 1].replace(/^[A-Z]+/, '') : (c[0] || '—') }; }); };
  const st0 = {}; let nMap = 0;
  const dname = (typeof liftDeck === 'function' && liftDeck(n) ? liftDeck(n).name || '' : '').toUpperCase();
  bays.filter((b) => b.f === 'deckmap').forEach((b, i) => { const m = b.c[1] + 64; b.scr = scells.length;
    scells.push({ kind: 'deck', look: b.e ? 'eng' : 'crew', n, name: dname, sec: ckSection(m, b.c[0]), you: { x: b.c[0], z: b.c[1], f: [-b.n[0], -b.n[1]] }, hand: opts.hand || [], liftD: liftDist(b.c), place: placeOf(m, b.c[0]) }); });
  bays.filter((b) => b.f === 'display').forEach((b, i) => { const m = b.c[1] + 64, key = SECTOR_KEY(m, b.c[0]), sec = ckSection(m, b.c[0]), lk = b.e ? 'eng' : 'crew', room = scells.length < CK_SCR_MAX - 8;
    if (i % 3 !== 2 && (dirAt.has(key + lk) || room)) { if (!dirAt.has(key + lk)) { dirAt.set(key + lk, scells.length); scells.push({ kind: 'dir', look: lk, n, sec, seed: i * 7 + 3, rooms: roomsNear(b.c), liftD: liftDist(b.c), place: placeOf(m, b.c[0]) }); } b.scr = dirAt.get(key + lk); return; }
    const sk = i % 4, id = lk + sk; if (!(id in sysAt)) { sysAt[id] = scells.length; scells.push({ kind: 'sys', look: lk, k: sk, n, seed: 11 + sk * 7 + (b.e ? 5 : 0) }); } b.scr = sysAt[id]; });
  const tsc = performance.now(), SCR = scells.length ? ckScreens(scells) : null; st0.scrMs = Math.round(performance.now() - tsc);

  // 7. geometry
  const st = Object.assign({ bays: bays.length, spans: spans.length, feats: {}, eng: 0 }, st0);
  const keyed = new Set(), look = { e: false, sc: SCR && SCR.uv }, signCells = [];
  spans.forEach((sp) => {
    const S = sp.S, Fc = ckFaces(E, S, A, look), L = S.L, mine = bays.filter((b) => b.sp === sp);
    const piece = pcs[sp.piece], line = piece && piece.line ? piece.line.map(W) : null;
    const ribOK = piece && !piece.minor && (!piece.w || (piece.w > 1.8 && piece.w < 3.2)); // coffer ribs only over ordinary corridors
    const toLine = (x, z) => { if (!line) return 9; let m = 9; for (let i = 0; i + 1 < line.length; i++) { const a = line[i], c = line[i + 1], dx = c[0] - a[0], dz = c[1] - a[1], l2 = dx * dx + dz * dz || 1e-9, t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2)); m = Math.min(m, Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t)); } return m; };
    mine.forEach((b) => {
      const u0 = b.u0, u1 = b.u1, uc = (u0 + u1) / 2, f = b.f; if (f) st.feats[f] = (st.feats[f] || 0) + 1; look.e = b.e; if (b.e) st.eng++;
      // holes in the wall faces: [u0, u1, y0, y1]
      const holes = [], gapRail = [];
      const fw = f ? (b.fw || CK_FEAT[f].w) : 0, fu0 = uc - fw / 2, fu1 = uc + fw / 2;
      if (f === 'vent') holes.push([fu0, fu1, 1.92, 2.22]);
      if (f === 'lowvent') holes.push([fu0, fu1, 0.16, 0.36]);
      if (f === 'statvent') holes.push([fu0, fu1, 0.16, 0.34]);
      if (f === 'conduit') { holes.push([fu0, fu1, 0.10, 2.36]); gapRail.push([fu0, fu1]); }
      if (f === 'fire') holes.push([fu0 + 0.02, fu1 - 0.02, 0.52, 1.36]);
      if (f === 'jeff') { holes.push([fu0, fu1, 0.12, 1.08]); gapRail.push([fu0, fu1]); }
      if (f === 'window') holes.push([fu0, fu1, 1.16, 2.06]);
      if (f === 'bench' || f === 'planter') { holes.push([fu0, fu1, 0.10, 2.1]); gapRail.push([fu0, fu1]); }
      const ru0 = uc - 0.42, ru1 = uc + 0.14; // the replicator's slot (its menu beside it, to the right)
      if (f === 'repl') holes.push([ru0, ru1, 0.86, 1.66]);
      if (f === 'water') holes.push([fu0, fu1, 0.82, 1.62]);
      // wall zones with their holes cut out: lower band, upper panels (texture runs across the whole bay)
      const zone = (reg, y0, y1) => { const hs = holes.filter((h) => h[2] < y1 && h[3] > y0).map((h) => [h[0], h[1], Math.max(y0, h[2]), Math.min(y1, h[3])]);
        const us = [u0, u1]; hs.forEach((h) => us.push(h[0], h[1])); us.sort((a, c) => a - c);
        const fx = (u) => (u - u0) / (u1 - u0), fy = (y) => (y - y0) / (y1 - y0);
        for (let i = 0; i + 1 < us.length; i++) { const a = us[i], c = us[i + 1]; if (c - a < 1e-4) continue; const m = (a + c) / 2, ys = [y0, y1];
          hs.forEach((h) => { if (m > h[0] && m < h[1]) ys.push(h[2], h[3]); }); ys.sort((p, q) => p - q);
          for (let j = 0; j + 1 < ys.length; j++) { const y = (ys[j] + ys[j + 1]) / 2; if (hs.some((h) => m > h[0] && m < h[1] && y > h[2] && y < h[3]) || ys[j + 1] - ys[j] < 1e-4) continue;
            Fc.front('kit', reg, a, c, ys[j], ys[j + 1], 0, fx(a), fx(c), fy(ys[j]), fy(ys[j + 1])); } } };
      zone('LO' + b.lo, 0.10, 0.98); zone('UP' + b.up, 1.02, 2.36);
      // the accent rail (broken where a feature runs through it; in engineering a glowing amber line), the base and its kick
      // strip, the cornice and its cove
      const railRuns = gapRail.length ? [[u0, gapRail[0][0]], [gapRail[0][1], u1]] : [[u0, u1]];
      railRuns.forEach(([a, c]) => { if (c - a < 0.02) return; if (b.e) { Fc.box('kit', 'MET', 'MET', a, c, 0.98, 1.02, 0, 0.018); Fc.front('glow', 'AMB', a, c, 0.99, 1.01, 0.02); }
        else Fc.box('kit', 'RAIL', 'RAIL', a, c, 0.98, 1.02, 0, 0.022, { fu0: (a - u0) / (u1 - u0), fu1: (c - u0) / (u1 - u0) }); });
      Fc.front('kit', 'BASE', u0, u1, 0, 0.10, 0.03); Fc.flat('kit', 'MET', u0, u1, 0, 0.03, 0.10, 'up'); Fc.front('strip', null, u0 + 0.02, u1 - 0.02, 0.035, 0.06, 0.032);
      Fc.front('kit', 'CORN', u0, u1, 2.36, HC, 0.16); Fc.flat('kit', 'MET', u0, u1, 0, 0.035, 2.36, 'down'); Fc.flat('kit', 'MET', u0, u1, 0.125, 0.16, 2.36, 'down');
      Fc.flat('cove', null, u0, u1, 0.035, 0.125, 2.362, 'down');
      Fc.flat('shade', 'GLOWF', u0, u1, 0.03, 0.4, 0.007, 'up'); Fc.flat('shade', 'AOC', u0, u1, 0.16, 0.56, HC - 0.004, 'down'); // (visual pass part 1) the floor's pool of light, the ceiling's shade
      if (b.first && sp.e0 !== 'door') Fc.side('kit', 'MET', 0, 2.36, HC, 0, 0.16, -1); if (b.last && sp.e1 !== 'door') Fc.side('kit', 'MET', L, 2.36, HC, 0, 0.16, 1);
      // frames: between bays, an end cap where the wall stops at an opening or a corner; a coffer rib up on the ceiling from each
      const frame = (u, w, d) => { if (keep.some(([kx, kz, r]) => { const q = S.at(u, 0); return Math.hypot(kx - q.x, kz - q.z) < r + 0.1; })) return;
        Fc.box('kit', 'FRAME', 'MET', u - w / 2, u + w / 2, 0.10, 2.36, 0, d, { noTop: true, noBot: false });
        const q = S.at(u, 0), dl = toLine(q.x, q.z), len = dl - 0.16 - 0.2; if (ribOK && dl > 0.8 && dl < 1.5 && len > 0.2) { const r0 = u - 0.035, r1 = u + 0.035;
          Fc.flat('kit', 'MET2', r0, r1, 0.16, 0.16 + len, HC - 0.05, 'down'); Fc.side('kit', 'MET2', r0, HC - 0.05, HC, 0.16, 0.16 + len, -1); Fc.side('kit', 'MET2', r1, HC - 0.05, HC, 0.16, 0.16 + len, 1);
          Fc.front('kit', 'MET2', r0, r1, HC - 0.05, HC, 0.16 + len); } };
      if (!b.first) frame(u0, 0.1, 0.035);
      if (b.first && sp.e0 !== 'door') frame(0.07, 0.14, 0.05); if (b.last && sp.e1 !== 'door') frame(L - 0.07, 0.14, 0.05);
      // a door's control panel on one of its flanks
      [[b.door0, 0.3, 0], [b.door1, L - 0.3, L]].forEach(([on, u, end]) => { if (!on) return; const q = S.at(end, 0), d = doorsW.find((o) => Math.hypot(o.p[0] - q.x, o.p[1] - q.z) < 0.95); if (!d || keyed.has(d)) return; keyed.add(d);
        Fc.box('kit', 'BEZEL', 'MET', u - 0.07, u + 0.07, 1.1, 1.34, 0, 0.022); Fc.front('glow', 'KEYPAD', u - 0.055, u + 0.055, 1.12, 1.32, 0.024); st.keypads = (st.keypads || 0) + 1; });
      // the feature
      if (f === 'display') { Fc.box('kit', 'BEZEL', 'MET', fu0, fu1, 1.27, 1.97, 0, 0.045); Fc.front(SCR ? 'screen' : 'glow', SCR ? '#' + b.scr : 'STATUS', fu0 + 0.04, fu1 - 0.04, 1.31, 1.93, 0.047);
        Fc.box('kit', 'MET2', 'MET', fu0 + 0.1, fu1 - 0.1, 1.2, 1.27, 0, 0.07); }
      if (f === 'deckmap') { Fc.box('kit', 'BEZEL', 'MET', fu0, fu1, 0.56, 2.12, 0, 0.05); Fc.front(SCR ? 'screen' : 'glow', SCR ? '#' + b.scr : 'STATUS', fu0 + 0.04, fu1 - 0.04, 0.6, 2.08, 0.052); }
      // every wall display and map panel is a terminal: walk up, tap or E, and the navigator opens (nav.js)
      if ((f === 'display' || f === 'deckmap') && typeof addHit === 'function') { const q = S.at(uc, 0.06), tall = f === 'deckmap';
        const hv = addHit(BOX(fw, tall ? 1.5 : 0.75, 0.14), { station: 'nav', navDeck: n }, K.root, q.x, tall ? 1.34 : 1.62, q.z); hv.rotation.y = Math.atan2(q.n[0], q.n[1]); st.terminals = (st.terminals || 0) + 1; }
      if (f === 'status') { Fc.box('kit', 'BEZEL', 'MET', fu0, fu1, 1.2, 1.82, 0, 0.035); Fc.front('glow', 'STATUS', fu0 + 0.03, fu1 - 0.03, 1.23, 1.79, 0.037); }
      if (f === 'statvent') { Fc.box('kit', 'BEZEL', 'MET', uc - 0.23, uc + 0.23, 1.2, 1.82, 0, 0.035); Fc.front('glow', 'STATUS', uc - 0.2, uc + 0.2, 1.23, 1.79, 0.037); Fc.recess('kit', 'VENTLOW', 'MET', fu0, fu1, 0.16, 0.34, 0.04); }
      if (f === 'vent') { Fc.recess('kit', 'VENT', 'MET', fu0, fu1, 1.92, 2.22, 0.05); Fc.box('kit', 'MET2', 'MET', fu0 - 0.03, fu1 + 0.03, 1.89, 1.92, 0, 0.02); }
      if (f === 'lowvent') Fc.recess('kit', 'VENTLOW', 'MET', fu0, fu1, 0.16, 0.36, 0.05);
      if (f === 'hatch') { Fc.box('kit', 'HATCH', 'MET', fu0, fu1, 0.18, 0.92, 0, 0.025); }
      if (f === 'conduit') { Fc.recess('kit', 'COND', 'MET', fu0, fu1, 0.10, 2.36, 0.14);
        [[-0.27, 0.05, 'PIPE'], [-0.06, 0.04, 'PIPE2'], [0.12, 0.035, 'PIPE3'], [0.28, 0.05, 'PIPE2']].forEach(([o, r, k]) => Fc.post('kit', k, uc + o, -0.14 + r + 0.02, r, 0.10, 2.36, 8));
        [0.5, 1.6].forEach((y) => Fc.box('kit', 'MET2', 'MET', fu0 + 0.03, fu1 - 0.03, y, y + 0.05, -0.14, -0.02)); }
      if (f === 'fire') { Fc.recess('kit', 'FIREBACK', 'MET', fu0 + 0.02, fu1 - 0.02, 0.52, 1.36, 0.13); Fc.post('kit', 'RED', uc, -0.13 + 0.09, 0.075, 0.6, 1.14, 10); Fc.post('kit', 'MET', uc, -0.04, 0.03, 1.14, 1.22, 6);
        Fc.box('kit', 'ALARM', 'MET', uc - 0.11, uc + 0.11, 1.5, 1.72, 0, 0.05); Fc.front('glow', 'LAMPR', uc - 0.03, uc + 0.03, 1.76, 1.82, 0.02); }
      if (f === 'arms') { Fc.box('kit', 'LOCKER', 'MET', fu0, fu1, 0.9, 1.94, 0, 0.09); Fc.front('glow', 'LAMPR', fu1 - 0.09, fu1 - 0.05, 1.82, 1.86, 0.092); Fc.front('glow', 'LAMPG', fu1 - 0.15, fu1 - 0.11, 1.82, 1.86, 0.092); }
      if (f === 'jeff') { Fc.recess('kit', 'JEFF', 'MET', fu0, fu1, 0.12, 1.08, 0.08); Fc.box('kit', 'HAZ', 'MET', fu0 - 0.04, fu1 + 0.04, 1.08, 1.12, 0, 0.03); Fc.box('kit', 'HAZ', 'MET', fu0 - 0.04, fu0, 0.12, 1.08, 0, 0.03, { noTop: true });
        Fc.box('kit', 'HAZ', 'MET', fu1, fu1 + 0.04, 0.12, 1.08, 0, 0.03, { noTop: true }); }
      // a live viewport: a deep 4-sided open hull reveal with reflective glass looking straight out into real 3D space
      if (f === 'window') { const dd = 0.28;
        Fc.flat('kit', 'MET2', fu0, fu1, -dd, 0, 1.16, 'up'); Fc.flat('kit', 'MET2', fu0, fu1, -dd, 0, 2.06, 'down');
        Fc.side('kit', 'MET2', fu0, 1.16, 2.06, -dd, 0, 1); Fc.side('kit', 'MET2', fu1, 1.16, 2.06, -dd, 0, -1);
        Fc.front('glass', null, fu0, fu1, 1.16, 2.06, -dd * 0.45);
        if (fw > 1.05) Fc.box('kit', 'BEZEL', 'MET', uc - 0.018, uc + 0.018, 1.16, 2.06, -dd * 0.55, -0.02, { noTop: true, noBot: true });
        Fc.box('kit', 'BEZEL', 'MET', fu0 - 0.06, fu1 + 0.06, 1.1, 1.16, 0, 0.075); Fc.box('kit', 'BEZEL', 'MET', fu0 - 0.06, fu1 + 0.06, 2.06, 2.12, 0, 0.045);
        Fc.box('kit', 'FRAME', 'MET', fu0 - 0.06, fu0, 1.16, 2.06, 0, 0.045, { noTop: true, noBot: true }); Fc.box('kit', 'FRAME', 'MET', fu1, fu1 + 0.06, 1.16, 2.06, 0, 0.045, { noTop: true, noBot: true });
        st.windows = (st.windows || 0) + 1; (SH.win || (SH.win = [])).push(b); }
      // alcoves: let 0.3-0.5 m into the wall, lit from a warm strip under their head
      if (f === 'bench' || f === 'planter') { const dd = 0.5; Fc.recess('kit', f === 'bench' ? 'ALCB' : 'PLANTB', 'MET', fu0, fu1, 0.10, 2.1, dd);
        Fc.flat('glow', 'LAMPW', fu0 + 0.06, fu1 - 0.06, -dd + 0.06, -0.08, 2.095, 'down');
        Fc.box('kit', 'MET2', 'MET', fu0 - 0.05, fu1 + 0.05, 2.1, 2.16, 0, 0.04); [fu0, fu1].forEach((u, s) => Fc.box('kit', 'FRAME', 'MET', s ? u : u - 0.05, s ? u + 0.05 : u, 0.10, 2.1, 0, 0.04, { noTop: true, noBot: true }));
        if (f === 'bench') { Fc.box('kit', 'CUSH', 'CUSH', fu0 + 0.02, fu1 - 0.02, 0.4, 0.48, -dd, -0.06); Fc.box('kit', 'MET', 'MET', fu0 + 0.04, fu1 - 0.04, 0.10, 0.4, -dd, -0.1, { noBot: true });
          Fc.box('kit', 'CUSH', 'CUSH', fu0 + 0.04, fu1 - 0.04, 0.6, 1.02, -dd, -dd + 0.08); }
        else { Fc.box('kit', 'MET2', 'MET', fu0 + 0.03, fu1 - 0.03, 0.10, 0.52, -dd, -0.06); Fc.flat('kit', 'SOIL', fu0 + 0.05, fu1 - 0.05, -dd + 0.02, -0.08, 0.5, 'up');
          // two bushes of crossed leaf cards, each kept inside the niche (a card turned across the wall is narrower)
          [[uc - 0.27, 1.45, 0.3], [uc + 0.25, 1.3, 1.1]].forEach(([cu, top, a0]) => { for (let i = 0; i < 5; i++) { const a = a0 + i * Math.PI / 5, w = Math.min(0.62, 0.42 / Math.max(0.05, Math.abs(Math.sin(a))));
            Fc.card('leaf', 'PLANT', cu, -dd / 2, w, a, 0.48, top - (i % 2) * 0.08, 0, 1); } }); }
        st.alcoves = (st.alcoves || 0) + 1; (SH.alc || (SH.alc = [])).push({ k: f, x: +b.c[0].toFixed(2), z: +b.c[1].toFixed(2), n: b.n.map((v) => +v.toFixed(3)), d: dd }); }
      if (f === 'repl') { const dd = 0.32; Fc.recess('kit', 'MET', 'MET2', ru0, ru1, 0.86, 1.66, dd); Fc.front('glow', 'REPL', ru0, ru1, 0.86, 1.66, -dd + 0.002);
        Fc.box('kit', 'BEZEL', 'MET', ru0 - 0.05, ru1 + 0.05, 0.8, 0.86, 0, 0.06); Fc.box('kit', 'BEZEL', 'MET', ru0 - 0.05, ru1 + 0.05, 1.66, 1.74, 0, 0.05);
        Fc.box('kit', 'BEZEL', 'MET', uc + 0.2, uc + 0.38, 1.0, 1.5, 0, 0.03); Fc.front('glow', 'RMENU', uc + 0.215, uc + 0.365, 1.02, 1.48, 0.032);
        st.alcoves = (st.alcoves || 0) + 1; (SH.alc || (SH.alc = [])).push({ k: f, x: +b.c[0].toFixed(2), z: +b.c[1].toFixed(2), n: b.n.map((v) => +v.toFixed(3)), d: dd }); }
      if (f === 'water') { const dd = 0.3; Fc.recess('kit', 'MET2', 'MET', fu0, fu1, 0.82, 1.62, dd); Fc.box('kit', 'BEZEL', 'MET', fu0 + 0.08, fu1 - 0.08, 1.36, 1.6, -dd, -dd + 0.16);
        Fc.front('glow', 'WATER', fu0 + 0.1, fu1 - 0.1, 1.38, 1.58, -dd + 0.162); Fc.box('kit', 'MET', 'MET', fu0 + 0.06, fu1 - 0.06, 0.88, 0.92, -dd, -0.04);
        [-0.12, 0, 0.12].forEach((o) => Fc.post('kit', 'CUP', uc + o, -dd + 0.06, 0.032, 0.92, 1.02, 8));
        Fc.box('kit', 'BEZEL', 'MET', fu0 - 0.04, fu1 + 0.04, 0.78, 0.82, 0, 0.05);
        st.alcoves = (st.alcoves || 0) + 1; (SH.alc || (SH.alc = [])).push({ k: f, x: +b.c[0].toFixed(2), z: +b.c[1].toFixed(2), n: b.n.map((v) => +v.toFixed(3)), d: dd }); }
    });
  });
  look.e = false;

  TK.geo = Math.round(performance.now() - tk0);
  // 8. the ceiling: a continuous light strip down every corridor's centreline in a dark channel (skipping hand-built zones)
  const seen = [], uvAt = (k, e) => A.uv(e && CK_LOOKSET.has(k) ? 'e' + k : k, 0.5, 0.5);
  pcs.forEach((q) => { const Lp = q.line; if (!Lp || Lp.length < 2) return;
    const pts = Lp.map(W); for (let i = 0; i + 1 < pts.length; i++) { const a = pts[i], c = pts[i + 1], l = Math.hypot(c[0] - a[0], c[1] - a[1]); if (l < 0.05) continue; const nPart = Math.ceil(l / 3);
      for (let k = 0; k < nPart; k++) { const p0 = [a[0] + (c[0] - a[0]) * k / nPart, a[1] + (c[1] - a[1]) * k / nPart], p1 = [a[0] + (c[0] - a[0]) * (k + 1) / nPart, a[1] + (c[1] - a[1]) * (k + 1) / nPart], mid = [(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2];
        if (inHand(mid[1] + 64, mid[0])) continue; if (seen.some((s) => Math.hypot(s[0] - mid[0], s[1] - mid[1]) < 0.4)) continue; seen.push(mid);
        const t = [(p1[0] - p0[0]), (p1[1] - p0[1])], tl = Math.hypot(...t), sd = [-t[1] / tl, t[0] / tl], ext = 0.11 / tl; // overlap the joins a little
        const P0 = [p0[0] - t[0] * ext, p0[1] - t[1] * ext], P1 = [p1[0] + t[0] * ext, p1[1] + t[1] * ext], m = uvAt('MET', ckEngAt(q, mid[1] + 64));
        const v = (p, o, y, nn, uvv) => ({ p: [p[0] + sd[0] * o, y, p[1] + sd[1] * o], n: nn, uv: uvv || [0, 0] });
        E.quad('light', [v(P0, -0.07, HC - 0.03, [0, -1, 0]), v(P1, -0.07, HC - 0.03, [0, -1, 0]), v(P1, 0.07, HC - 0.03, [0, -1, 0]), v(P0, 0.07, HC - 0.03, [0, -1, 0])]);
        [-1, 1].forEach((s) => { const o0 = s * 0.1, o1 = s * 0.17;
          E.quad('kit', [v(P0, o0, HC - 0.075, [0, -1, 0], m), v(P1, o0, HC - 0.075, [0, -1, 0], m), v(P1, o1, HC - 0.075, [0, -1, 0], m), v(P0, o1, HC - 0.075, [0, -1, 0], m)]);
          E.quad('kit', [v(P0, o0, HC - 0.075, [-sd[0] * s, 0, -sd[1] * s], m), v(P1, o0, HC - 0.075, [-sd[0] * s, 0, -sd[1] * s], m), v(P1, o0, HC, [-sd[0] * s, 0, -sd[1] * s], m), v(P0, o0, HC, [-sd[0] * s, 0, -sd[1] * s], m)]);
          E.quad('kit', [v(P0, o1, HC - 0.075, [sd[0] * s, 0, sd[1] * s], m), v(P1, o1, HC - 0.075, [sd[0] * s, 0, sd[1] * s], m), v(P1, o1, HC, [sd[0] * s, 0, sd[1] * s], m), v(P0, o1, HC, [sd[0] * s, 0, sd[1] * s], m)]); });
        // (2 cm under the ceiling: at 5 mm it fought the engineering hull's ceiling, 3 mm up, and flickered down long corridors)
        E.quad('kit', [v(P0, -0.1, HC - 0.02, [0, -1, 0], m), v(P1, -0.1, HC - 0.02, [0, -1, 0], m), v(P1, 0.1, HC - 0.02, [0, -1, 0], m), v(P0, 0.1, HC - 0.02, [0, -1, 0], m)]);
        st.strip = (st.strip || 0) + l / nPart; } } });
  // 9. junction landmarks: over every junction a shallow round coffer with a thin lit ring, where the corridor is wide enough for it
  const ring = (c, r0, r1, y, k, uvv) => { const N = 28; for (let i = 0; i < N; i++) { const a0 = 2 * Math.PI * i / N, a1 = 2 * Math.PI * (i + 1) / N, P = (a, r) => ({ p: [c[0] + Math.cos(a) * r, y, c[1] + Math.sin(a) * r], n: [0, -1, 0], uv: uvv || [0, 0] });
    E.quad(k, [P(a0, r0), P(a1, r0), P(a1, r1), P(a0, r1)]); } };
  junc.forEach((J) => { const c = W(J.p); if (![0, 1, 2, 3, 4, 5, 6, 7].every((k) => corrAt(c[0] + Math.cos(k * Math.PI / 4) * 0.98, c[1] + Math.sin(k * Math.PI / 4) * 0.98))) return;
    const e = ckEngAt(pcs.find((q) => S.inQ(q, J.p[0], J.p[1])), J.p[0]), m = uvAt('MET', e), m2 = uvAt('MET2', e);
    ring(c, 0.14, 0.84, HC - 0.02, 'kit', uvAt('CEILD', e)); ring(c, 0.84, 0.88, HC - 0.028, 'kit', m); ring(c, 0.6, 0.625, HC - 0.032, 'light'); ring(c, 0.0001, 0.14, HC - 0.045, 'kit', m2); st.rings = (st.rings || 0) + 1; });
  // 10. the bulkhead where a corridor runs from the saucer into the engineering hull (m 100): a frame across it, a hazard
  // band on the floor, its name over the head on each side
  const bulk = [];
  pcs.forEach((q) => { if (ckPieceLook(q) !== 'split' || !q.line) return; const L = q.line, cum = [0]; for (let i = 1; i < L.length; i++) cum.push(cum[i - 1] + Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]));
    for (let i = 0; i + 1 < L.length; i++) { const a = L[i], c = L[i + 1]; if ((a[0] - CK_ENG_M) * (c[0] - CK_ENG_M) > 0 || Math.abs(c[0] - a[0]) < 1e-6) continue; const t = (CK_ENG_M - a[0]) / (c[0] - a[0]), s = cum[i] + t * (cum[i + 1] - cum[i]);
      if (s < 2 || s > cum[cum.length - 1] - 2) continue; const p = [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t]; if (inHand(...p)) continue; const pw = W(p), tw = W([c[0] - a[0], c[1] - a[1]]).map((v, j) => j ? v + 64 : v), tl = Math.hypot(...tw);
      bulk.push({ c: pw, t: [tw[0] / tl, tw[1] / tl], w: q.w || 2.2 }); } });
  bulk.forEach(({ c, t, w }) => { const sd = [-t[1], t[0]], m = uvAt('MET', true), hz = A.uv('HAZ', 0.5, 0.5), hw = w / 2;
    const ob = (cu, cs, hu, hs, y0, y1, reg) => { const P = (du, ds, y) => [c[0] + t[0] * (cu + du) + sd[0] * (cs + ds), y, c[1] + t[1] * (cu + du) + sd[1] * (cs + ds)], uv = A.uv(reg, 0.5, 0.5);
      const F2 = (n3, pts) => E.quad('kit', pts.map((p) => ({ p, n: n3, uv })));
      F2([t[0], 0, t[1]], [P(hu, -hs, y0), P(hu, hs, y0), P(hu, hs, y1), P(hu, -hs, y1)]); F2([-t[0], 0, -t[1]], [P(-hu, hs, y0), P(-hu, -hs, y0), P(-hu, -hs, y1), P(-hu, hs, y1)]);
      F2([sd[0], 0, sd[1]], [P(-hu, hs, y0), P(hu, hs, y0), P(hu, hs, y1), P(-hu, hs, y1)]); F2([-sd[0], 0, -sd[1]], [P(hu, -hs, y0), P(-hu, -hs, y0), P(-hu, -hs, y1), P(hu, -hs, y1)]);
      F2([0, -1, 0], [P(-hu, -hs, y0), P(hu, -hs, y0), P(hu, hs, y0), P(-hu, hs, y0)]); };
    [-1, 1].forEach((s) => { if (corrAt(c[0] + sd[0] * s * (hw + 0.2), c[1] + sd[1] * s * (hw + 0.2))) return; ob(0, s * (hw - 0.07), 0.12, 0.07, 0, HC, 'eFRAME'); });
    ob(0, 0, 0.12, hw, HC - 0.26, HC, 'eMET2');
    E.quad('kit', [[-0.1, -hw], [0.1, -hw], [0.1, hw], [-0.1, hw]].map(([u, s2]) => ({ p: [c[0] + t[0] * u + sd[0] * s2, 0.006, c[1] + t[1] * u + sd[1] * s2], n: [0, 1, 0], uv: hz })));
    [[1, 'ENGINEERING HULL'], [-1, 'SAUCER SECTION']].forEach(([s, name]) => { const nW = [-t[0] * s, -t[1] * s];
      signCells.push({ bulk: name, c: [c[0] + nW[0] * 0.125, HC - 0.13, c[1] + nW[1] * 0.125], nW, code: n + '-' + ckSection(CK_ENG_M + (s > 0 ? 0.5 : -0.5), 0), e: s > 0 }); });
    st.bulkheads = (st.bulkheads || 0) + 1; });
  SH.kitBulk = bulk.map((o) => ({ x: +o.c[0].toFixed(2), z: +o.c[1].toFixed(2), t: o.t.map((v) => +v.toFixed(3)) }));

  TK.ceil = Math.round(performance.now() - tk0);
  // 10b. the overhead direction signs: a board hung over the corridor's middle on two rods, facing you as you come; its
  // face (one image for the deck, below) on the front, plain on the back
  const wq = (k, uvv, pts, nn) => E.quad(k, pts.map((p) => ({ p, n: nn, uv: uvv })));
  signs.forEach((sg) => { const { c, f, rt, bw } = sg, y0 = HC - 0.64, y1 = HC - 0.3, m = uvAt('BEZEL', sg.e), m2 = uvAt('MET', sg.e);
    const P = (a, b, y) => [c[0] + f[0] * a + rt[0] * b, y, c[1] + f[1] * a + rt[1] * b], hu = 0.03, hs = bw / 2;
    const box = (cs, hs2, hu2, ya, yb, uvv) => { wq('kit', uvv, [P(-hu2, cs - hs2, ya), P(-hu2, cs + hs2, ya), P(-hu2, cs + hs2, yb), P(-hu2, cs - hs2, yb)], [-f[0], 0, -f[1]]);
      wq('kit', uvv, [P(hu2, cs + hs2, ya), P(hu2, cs - hs2, ya), P(hu2, cs - hs2, yb), P(hu2, cs + hs2, yb)], [f[0], 0, f[1]]);
      wq('kit', uvv, [P(-hu2, cs + hs2, ya), P(hu2, cs + hs2, ya), P(hu2, cs + hs2, yb), P(-hu2, cs + hs2, yb)], [rt[0], 0, rt[1]]);
      wq('kit', uvv, [P(hu2, cs - hs2, ya), P(-hu2, cs - hs2, ya), P(-hu2, cs - hs2, yb), P(hu2, cs - hs2, yb)], [-rt[0], 0, -rt[1]]);
      wq('kit', uvv, [P(-hu2, cs - hs2, ya), P(hu2, cs - hs2, ya), P(hu2, cs + hs2, ya), P(-hu2, cs + hs2, ya)], [0, -1, 0]); };
    box(0, hs, hu, y0, y1, m); [-1, 1].forEach((sd) => box(sd * (hs - 0.1), 0.012, 0.012, y1, HC, m2));
    signCells.push(Object.assign(sg, { at: [c[0] - f[0] * (hu + 0.004), (y0 + y1) / 2, c[1] - f[1] * (hu + 0.004)], nW: [-f[0], -f[1]] })); });

  // 11. one mesh per material, and the signs' faces in one image of their own
  const mats = { kit: A.mat, glow: A.glow, leaf: A.leaf, shade: A.shade, glass: GLASS, screen: SCR && SCR.mat, cove: SLOT, strip: STRIP, light: downlightMat }, out = [];
  Object.entries(E.B).forEach(([k, b]) => { if (!b.p.length) return; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(b.u, 2)); if (k === 'kit') g.setAttribute('color', new THREE.Float32BufferAttribute(b.c, 3)); g.computeBoundingSphere(); const m = mesh(g, mats[k], 0, 0, 0, K.root); m.name = 'corridor kit ' + k; if (k === 'glass') m.renderOrder = 1; out.push(m); st[k + 'Tris'] = b.p.length / 9; });
  const ts = performance.now(); if (signCells.length) { kitAtlas(K, signCells.map((sg) => sg.bulk ? { w: 512, h: 64, quads: [{ c: sg.c, n: [sg.nW[0], 0, sg.nW[1]], w: 1.6, h: 0.2 }], draw: (g, px, py, w, h) => ckBulkFace(g, px, py, w, h, sg) }
    : { w: 384, h: 112, quads: [{ c: sg.at, n: [sg.nW[0], 0, sg.nW[1]], w: sg.bw - 0.05, h: 0.31 }], draw: (g, px, py, w, h) => ckSignFace(g, px, py, w, h, sg) }), 'corridor signs'); st.signs = signs.length; } st.signMs = Math.round(performance.now() - ts);
  st.strip = Math.round(st.strip || 0); S.kitBays = bays.filter((b) => b.f).map((b) => ({ k: b.f, x: +b.c[0].toFixed(2), z: +b.c[1].toFixed(2), n: b.n.map((v) => +v.toFixed(3)), behind: b.kind, e: b.e }));
  S.kitSigns = signs.map((b) => ({ x: +b.c[0].toFixed(2), z: +b.c[1].toFixed(2), f: b.f.map((v) => +v.toFixed(3)), code: b.code, rows: b.rows }));
  S.kitWindows = (S.win || []).map((b) => ({ x: +b.c[0].toFixed(2), z: +b.c[1].toFixed(2), n: b.n.map((v) => +v.toFixed(3)), w: +b.fw.toFixed(2), hull: +b.wd.toFixed(2) })); delete S.win;
  S.kitAlcoves = S.alc || []; delete S.alc;
  st.tk = TK; st.screens = scells.length; st.screenKinds = scells.reduce((o, c) => (o[c.kind] = (o[c.kind] || 0) + 1, o), {}); st.ms = Math.round(performance.now() - t0); st.atlasMs = Math.round(t0 - ta);
  return st;
}
// a direction sign's face (overhead, facing you): a block with the section's code, then a row per destination (arrow,
// name, metres along the corridors); the saucer's peach and lilac, engineering's amber and blue
function ckSignFace(g, x, y, w0, h0, sg) {
  g.save(); g.translate(x, y); g.scale(w0 / 384, h0 / 128); x = 0; y = 0; const w = 384, h = 128; // drawn as 384 x 128, fitted to its cell
  const C = sg.e ? { blk: '#F29A3C', name: '#F2C88F', lift: '#8fc4ff', dim: '#b9894f' } : { blk: '#E8A06A', name: '#F0D7B0', lift: '#C9A6D8', dim: '#a8917c' };
  g.fillStyle = '#060508'; g.fillRect(x, y, w, h);
  const bw = 92; g.fillStyle = C.blk; g.beginPath(); g.moveTo(x + 6, y + 6); g.lineTo(x + bw - 16, y + 6); g.quadraticCurveTo(x + bw, y + 6, x + bw, y + 22); g.lineTo(x + bw, y + h - 22); g.quadraticCurveTo(x + bw, y + h - 6, x + bw - 16, y + h - 6); g.lineTo(x + 6, y + h - 6); g.fill();
  const [dk, sc] = sg.code.split('-'); g.fillStyle = '#060508'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `700 15px ${DISP}`; g.fillText('DECK ' + dk, x + 6 + (bw - 6) / 2, y + 24); g.font = `700 46px ${DISP}`; g.fillText(sc, x + 6 + (bw - 6) / 2, y + 66); g.font = `700 13px ${DISP}`; g.fillText('SECTION', x + 6 + (bw - 6) / 2, y + 102);
  const rows = sg.rows, rh = Math.min(30, (h - 12) / rows.length), y0 = y + h / 2 - rh * rows.length / 2;
  // plain arrows: the board faces you, so left is your left and up is straight on
  rows.forEach((r, i) => { const cy = y0 + rh * (i + 0.5), ax = x + bw + 24, col = r.lift ? C.lift : C.name; g.save(); g.translate(ax, cy); g.rotate(r.dir === 'left' ? -Math.PI / 2 : r.dir === 'right' ? Math.PI / 2 : 0);
    g.fillStyle = col; g.beginPath(); g.moveTo(0, -12); g.lineTo(-9, -1); g.lineTo(-3.5, -1); g.lineTo(-3.5, 11); g.lineTo(3.5, 11); g.lineTo(3.5, -1); g.lineTo(9, -1); g.closePath(); g.fill(); g.restore();
    g.textAlign = 'right'; g.font = `600 16px ${DISP}`; g.fillStyle = C.dim; g.fillText(r.d + ' M', x + w - 10, cy + 1);
    let fs = 21; g.textAlign = 'left'; g.font = `600 ${fs}px ${DISP}`; while (fs > 12 && g.measureText(r.name).width > w - bw - 44 - 58) { fs--; g.font = `600 ${fs}px ${DISP}`; }
    g.fillStyle = r.lift ? C.lift : C.name; g.fillText(r.name, ax + 20, cy + 1); });
  g.restore();
}
// the bulkhead's name over its head: a thin band, the code and the name
function ckBulkFace(g, x, y, w, h, sg) {
  g.fillStyle = '#060508'; g.fillRect(x, y, w, h); const c = sg.e ? '#F29A3C' : '#E8A06A';
  g.fillStyle = c; g.beginPath(); g.roundRect(x + 6, y + 8, 88, h - 16, (h - 16) / 2); g.fill(); g.fillRect(w + x - 70, y + 8, 64, h - 16);
  g.fillStyle = '#060508'; g.font = `700 26px ${DISP}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(sg.code, x + 50, y + h / 2 + 1);
  g.fillStyle = sg.e ? '#F2C88F' : '#F0D7B0'; g.font = `600 32px ${DISP}`; g.fillText(sg.bulk, x + w / 2 + 6, y + h / 2 + 1);
}

// the ceiling between the coffer ribs: plain warm grey in the saucer, gunmetal in engineering, a fine grain (world-mapped;
// the ribs give it its rhythm)
const CK_CEIL = {};
function corrKitCeil(eng) { const k = eng ? 'e' : 'c'; if (CK_CEIL[k]) return CK_CEIL[k]; const C = 256, c = cnv(C, C), g = c.getContext('2d'), r = mulberry(55);
  g.fillStyle = eng ? '#4c5056' : '#b2aba0'; g.fillRect(0, 0, C, C);
  // subtle architectural panel tile seams & recessed inner bevels
  g.strokeStyle = eng ? 'rgba(0,0,0,0.34)' : 'rgba(28,24,18,0.18)'; g.lineWidth = 2; g.strokeRect(1, 1, C - 2, C - 2);
  g.strokeStyle = eng ? 'rgba(255,235,205,0.06)' : 'rgba(255,250,240,0.16)'; g.lineWidth = 1; g.strokeRect(4, 4, C - 8, C - 8);
  g.fillStyle = eng ? 'rgba(0,0,0,0.16)' : 'rgba(30,26,20,0.08)'; g.fillRect(0, C / 2 - 1, C, 2); g.fillRect(C / 2 - 1, 0, 2, C);
  g.fillStyle = eng ? 'rgba(255,240,220,0.04)' : 'rgba(255,250,240,0.1)'; g.fillRect(0, C / 2 + 1, C, 1); g.fillRect(C / 2 + 1, 0, 1, C);
  for (let i = 0; i < 1600; i++) { g.fillStyle = r() < 0.5 ? 'rgba(255,248,235,0.045)' : 'rgba(0,0,0,0.045)'; g.fillRect(r() * C, r() * C, 1.2, 1.2); }
  const t = tex(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return (CK_CEIL[k] = new THREE.MeshStandardMaterial({ map: t, color: eng ? 0xffffff : 0x9c9892, roughness: eng ? 0.62 : 0.88, metalness: eng ? 0.28 : 0.02, envMapIntensity: 0.18 })); } // (the saucer's ceiling taken down out of the white: light pass part 1)
// paint the detail image while the ship loads (it takes a few hundred milliseconds), not when a deck is first built
(window.requestIdleCallback || ((f) => setTimeout(f, 1500)))(() => { try { corrKitAtlas(); corrKitCeil(false); corrKitCeil(true); } catch (e) { console.warn('corridor kit image', e); } });
