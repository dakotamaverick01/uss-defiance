// Deck-plan options for Designer (roadmap section 6, stage P2): draws each layout scheme's decks top down on the true deck
// outlines (shipDeckOutline), with the rooms already built (shipFloorPlan) on top, and writes one SVG per sheet.
// usage: node tools/plan_options.js <site_dir> <out_dir>   (then tools/plan_options.py turns the SVGs into JPEGs)
// The schemes are sketches to choose from, not plan data: the chosen one becomes SHIPGEO.plans in stage P3.
'use strict';
const fs = require('fs'), path = require('path');
const root = process.argv[2] || '.', out = process.argv[3] || 'out';
const src = fs.readFileSync(path.join(root, 'js/shipgeo.js'), 'utf8');
const G = new Function(src.slice(src.indexOf('// SHIPGEO-BEGIN'), src.indexOf('// SHIPGEO-END')) + '\nreturn { SHIPGEO, shipFloorPlan, shipDeckOutline, shipPlan, shipEngineeringLayout };')();
fs.mkdirSync(out, { recursive: true });

// colours: the deck-plan page's palette
const COL = { bg: '#000', deck: '#1d161c', low: '#120d12', lowLine: '#2B2229', cream: '#F5E6CF', dim: '#9A8678', ice: '#8ECFD0',
  crew: '#B693C4', pub: '#E8A06A', sci: '#8ECFD0', sys: '#6a4d78', wpn: '#C67A86', eng: '#F2C88F', bay: '#9A8678', cmd: '#E0524A', corr: '#F5E6CF' };
const OP = { crew: 0.62, pub: 0.72, sci: 0.5, sys: 0.6, wpn: 0.62, eng: 0.62, bay: 0.7, cmd: 0.6 };
const KCAT = { l: 'crew', w: 'cmd', s: 'sys', x: 'wpn', e: 'eng' };
const C0 = [58, 0], RAD = Math.PI / 180;
const pt = (r, a) => [C0[0] + r * Math.cos(a * RAD), C0[1] + r * Math.sin(a * RAD)];
const arc = (r, a0, a1) => { const k = Math.max(2, Math.ceil(Math.abs(a1 - a0) / 2)), o = []; for (let i = 0; i <= k; i++) o.push(pt(r, a0 + (a1 - a0) * i / k)); return o; };
const sector = (r0, r1, a0, a1) => r0 > 0.3 ? arc(r1, a0, a1).concat(arc(r0, a1, a0)) : Math.abs(a1 - a0) >= 360 ? arc(r1, a0, a1 - 1) : arc(r1, a0, a1).concat([C0]);
const box = (m0, m1, x0, x1) => [[m0, x0], [m1, x0], [m1, x1], [m0, x1]];
const spoke = (a, r0, r1, w = 2.4) => { const u = [Math.cos(a * RAD), Math.sin(a * RAD)], v = [-u[1] * w / 2, u[0] * w / 2], p = (r, s) => [C0[0] + u[0] * r + s * v[0], C0[1] + u[1] * r + s * v[1]];
  return [p(r0, 1), p(r1, 1), p(r1, -1), p(r0, -1)]; };
const inPoly = (P, m, x) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [am, ax] = P[i], [bm, bx] = P[j]; if ((ax > x) !== (bx > x) && m < (bm - am) * (x - ax) / (bx - ax) + am) c = !c; } return c; };

// a deck's sketch: corridors, cells { poly, cat, win } and labels; saucer cells are drawn only off the engineering hull
// (m 100+ within 13 m of the centreline) and engineering cells only on it, both clipped to the full-headroom outline
function Sketch(n) {
  const S = { n, O: G.shipDeckOutline(n), corr: [], cells: [], labels: [], pods: [] };
  S.c = (poly, cat, o = {}) => S.cells.push({ poly, cat, win: !!o.win, zone: o.zone || 'saucer' });
  S.k = (poly, o = {}) => S.corr.push({ poly, zone: o.zone || 'saucer' });
  S.t = (m, x, t, size = 3) => S.labels.push({ m, x, t, size });
  // a band of cells round the saucer's centre between radii r0 and r1, angles a0 to a1, each about len metres along r0
  S.band = (r0, r1, a0, a1, cat, len, o = {}) => { const k = Math.max(1, Math.round(Math.abs(a1 - a0) * RAD * r0 / len)); for (let i = 0; i < k; i++) S.c(sector(r0, r1, a0 + (a1 - a0) * i / k, a0 + (a1 - a0) * (i + 1) / k), cat, o); };
  // rows of cells along the ship between m0 and m1, from x0 to x1, each len long
  S.rows = (m0, m1, x0, x1, cat, len, o = {}) => { const k = Math.max(1, Math.round((m1 - m0) / len)); for (let i = 0; i < k; i++) S.c(box(m0 + (m1 - m0) * i / k, m0 + (m1 - m0) * (i + 1) / k, x0, x1), cat, Object.assign({ zone: 'eng' }, o)); };
  // the outline's radius from the saucer's centre at angle a (full headroom)
  S.R = (a) => { let r = 0; for (; r < 70; r += 0.2) { const [m, x] = pt(r, a); if (m < 0 || Math.abs(x) > S.O.at(Math.max(0, Math.min(200, m)), 2)) break; } return r; };
  S.pod = (a) => S.pods.push(pt(S.R(a) - 0.9, a));
  return S;
}
const LIFT1 = box(70.2, 72.5, -4.7, -1.2), LIFT2 = box(124.6, 128.4, 1.2, 4.0);
// the parts every option shares: the engineering hull aft of the saucer on Decks 7-9 and the lifts
function lifts(S) { if (S.n <= 6) S.c(LIFT1, 'lift'); if (S.n >= 3) S.c(LIFT2, 'lift', { zone: 'eng' }); }

// ---------- option A: rings and spokes, cabins on the rim ----------
function optA(n) {
  const S = Sketch(n);
  if (n === 4 || n === 5) {
    S.k(sector(29.8, 32.2, 0, 360)); S.k(sector(39.8, 42.2, 0, 360));
    [45, 90, 135, 180, 225, 270, 315].forEach((a) => S.k(spoke(a, 31, 41)));
    S.k(spoke(0, 27.9, 41.5)); S.k(spoke(90, 9.1, 30)); S.k(spoke(270, 9.1, 30)); S.k(spoke(180, 5.9, 30));
    if (n === 4) {
      S.band(42.2, 75, 62, 158, 'crew', 4.8, { win: true }); S.band(42.2, 75, 202, 298, 'crew', 4.8, { win: true });
      S.band(42.2, 75, 2, 42, 'crew', 4.8, { win: true }); S.band(42.2, 75, 318, 358, 'crew', 4.8, { win: true }); S.band(42.2, 75, 53, 62, 'crew', 4.8, { win: true }); S.band(42.2, 75, 298, 307, 'crew', 4.8, { win: true });
      S.c(sector(42.2, 75, 42, 53), 'bay', { win: true }); S.c(sector(42.2, 75, 307, 318), 'bay', { win: true });
      S.c(sector(42.2, 75, 158, 202), 'cmd', { win: true });
      S.band(32.2, 39.8, -30, 30, 'pub', 9); S.band(32.2, 39.8, 30, 150, 'sci', 8); S.band(32.2, 39.8, 150, 210, 'sys', 9); S.band(32.2, 39.8, 210, 330, 'sys', 8);
      S.c(sector(0, 29.8, 100, 260), 'pub'); S.c(sector(0, 29.8, -100, 100), 'sys');
      for (let a = 66; a < 158; a += 18) { S.pod(a); S.pod(360 - a); }
      S.t(8, 0, 'AUX CONTROL', 2.6); S.t(58, 44.5, 'CREW CABINS · WINDOWS', 2.6); S.t(58, -44.5, 'CREW CABINS · WINDOWS', 2.6); S.t(91.5, 33, 'DOCK', 2.2); S.t(91.5, -33, 'DOCK', 2.2);
      S.t(94, 0, 'SIMULATORS', 2.2); S.t(58, 36, 'SCIENCE LABS', 2.4); S.t(58, -36, 'CREW SERVICES', 2.4); S.t(40, 0, 'ARBORETUM', 2.6);
    } else {
      S.c(sector(42.2, 75, 158, 202), 'wpn'); S.band(42.2, 75, 128, 158, 'wpn', 8); S.band(42.2, 75, 202, 232, 'wpn', 8);
      S.band(42.2, 75, 30, 128, 'bay', 10); S.band(42.2, 75, 232, 330, 'wpn', 10); S.band(42.2, 75, -30, 30, 'sys', 8);
      S.band(32.2, 39.8, 0, 360, 'crew', 4.8); S.c(sector(0, 29.8, 0, 360), 'sci');
      S.t(9, 0, 'TORPEDO BAYS', 2.6); S.t(60, 44, 'CARGO HOLDS', 2.6); S.t(60, -44, 'ARMORY · SECURITY', 2.6); S.t(58, 36, 'CREW CABINS (INNER)', 2.2); S.t(58, -36, 'CREW CABINS (INNER)', 2.2); S.t(44, 0, 'SCIENCE LABS', 2.6);
    }
  }
  if (n === 6) belly(S);
  engHull(S, 'centre');
  lifts(S); return S;
}
// ---------- option B: straight streets (a grid) ----------
function optB(n) {
  const S = Sketch(n);
  if (n === 4 || n === 5) {
    const av = [[10, 12.4], [23, 25.4], [36, 38.4]];
    av.forEach(([a, b], i) => { const m0 = [8, 14, 24][i], m1 = [100, 100, 94][i]; S.k(box(m0, m1, a, b)); S.k(box(m0, m1, -b, -a)); });
    [[22.8, 25.2, 40], [40.8, 43.2, 46], [88, 90.4, 46], [97.6, 100, 26]].forEach(([m0, m1, w]) => S.k(box(m0, m1, -w, w)));
    if (n === 4) S.k(box(86, 88.2, -1.2, 1.4));
    const side = (sd) => { const X = (a, b) => sd > 0 ? [a, b] : [-b, -a];
      // rim rows beyond the outer avenue, inner rows either side of the middle avenue
      [[25.2, 40.8], [43.2, 88]].forEach(([m0, m1]) => S.rows(m0, m1, ...X(38.4, 60), n === 4 ? 'crew' : (sd > 0 ? 'bay' : 'wpn'), n === 4 ? 4.8 : 9, { win: n === 4, zone: 'saucer' }));
      [[25.2, 40.8], [43.2, 88], [90.4, 97.6]].forEach(([m0, m1]) => { S.rows(m0, m1, ...X(25.4, 30.9), n === 4 ? 'crew' : 'sci', n === 4 ? 4.8 : 8, { zone: 'saucer' }); S.rows(m0, m1, ...X(30.9, 36), n === 4 ? 'crew' : 'sci', n === 4 ? 4.8 : 8, { zone: 'saucer' });
        S.rows(m0, m1, ...X(12.4, 17.7), 'sys', 7, { zone: 'saucer' }); S.rows(m0, m1, ...X(17.7, 23), n === 4 ? 'sci' : 'crew', n === 4 ? 7 : 4.8, { zone: 'saucer' }); });
      S.rows(90.4, 100, ...X(38.4, 60), 'crew', 4.8, { win: n === 4, zone: 'saucer' }); S.c(box(86, 92.4, ...X(38.4, 60)), n === 4 ? 'bay' : 'sys', { win: n === 4 });
      S.rows(0, 22.8, ...X(0, 60), n === 4 ? 'cmd' : 'wpn', 12, { win: n === 4, zone: 'saucer' }); };
    side(1); side(-1);
    S.c(box(25.2, 40.8, -10, 10), n === 4 ? 'pub' : 'sci'); S.c(box(43.2, 52, -10, 10), 'sys'); S.c(box(90.4, 97.6, -10, 10), n === 4 ? 'pub' : 'bay');
    if (n === 5) S.c(box(52, 88, -10, 10), 'sci');
    if (n === 4) { S.t(11, 0, 'AUX CONTROL', 2.6); S.t(64, 44, 'CABINS · WINDOWS', 2.4); S.t(64, -44, 'CABINS · WINDOWS', 2.4); S.t(64, 31, 'CABINS', 2.2); S.t(64, -31, 'CABINS', 2.2); S.t(33, 0, 'ARBORETUM', 2.4); S.t(94, 0, 'SIMULATORS', 2.2); }
    else { S.t(11, 0, 'TORPEDO BAYS', 2.6); S.t(64, 44, 'CARGO', 2.4); S.t(64, -44, 'ARMORY', 2.4); S.t(64, 20.3, 'CABINS', 2.2); S.t(64, -20.3, 'CABINS', 2.2); S.t(64, 31, 'LABS', 2.2); S.t(70, 0, 'SCIENCE LABS', 2.4); }
  }
  if (n === 6) belly(S, true);
  engHull(S, 'twin');
  lifts(S); return S;
}
// ---------- option C: a window promenade round Deck 4's rim ----------
function optC(n) {
  const S = Sketch(n);
  if (n === 4 || n === 5) {
    S.k(sector(29.8, 32.2, 0, 360)); S.k(sector(39.8, 42.2, 0, 360));
    [45, 90, 135, 180, 225, 270, 315].forEach((a) => S.k(spoke(a, 31, 41)));
    S.k(spoke(0, 27.9, 41.5)); S.k(spoke(90, 9.1, 30)); S.k(spoke(270, 9.1, 30)); S.k(spoke(180, 5.9, 30));
    if (n === 4) {
      // the promenade: a 3.4 m walk along the hull from the docking ports round the bow, windows the whole way
      const prom = (a0, a1) => { const o = [], q = []; for (let a = a0; a <= a1 + 1e-6; a += 2) { const r = S.R(a); o.push(pt(r - 3.4, a)); q.push(pt(r + 6, a)); } return o.concat(q.reverse()); };
      S.band(42.2, 75, 14, 346, 'sys', 10); S.c(prom(14, 346), 'prom', { win: true });
      [45, 135, 225, 315].forEach((a) => S.k(spoke(a, 41, S.R(a) - 3)));
      [-1, 1].forEach((sd) => { const A = (a) => sd > 0 ? a : 360 - a;
        for (const [a0, a1] of [[18, 42], [53, 133], [137, 158]]) { const k = Math.round((a1 - a0) * RAD * 44 / 4.8);
          for (let i = 0; i < k; i++) { const b0 = a0 + (a1 - a0) * i / k, b1 = a0 + (a1 - a0) * (i + 1) / k, o = [], q = [];
            for (let a = b0; a <= b1 + 1e-6; a += (b1 - b0) / 3) { const r = S.R(A(a)); o.push(pt(r - 3.4, A(a))); q.push(pt(Math.max(42.2, r - 9.4), A(a))); }
            S.c(o.concat(q.reverse()), 'crew'); } } });
      S.c(sector(42.2, 75, 158, 202), 'pub', { win: true });
      S.c(sector(42.2, 75, 43, 52), 'bay', { win: true }); S.c(sector(42.2, 75, 308, 317), 'bay', { win: true }); S.t(91.5, 33, 'DOCK', 2.0); S.t(91.5, -33, 'DOCK', 2.0);
      S.band(32.2, 39.8, -30, 30, 'pub', 9); S.band(32.2, 39.8, 30, 150, 'sci', 8); S.band(32.2, 39.8, 150, 210, 'cmd', 9); S.band(32.2, 39.8, 210, 330, 'sys', 8);
      S.c(sector(0, 29.8, 100, 260), 'pub'); S.c(sector(0, 29.8, -100, 100), 'sys');
      S.t(8.5, 0, 'OBSERVATION', 2.4); S.t(58, 47, 'PROMENADE · WINDOWS', 2.2); S.t(58, -47, 'PROMENADE · WINDOWS', 2.2); S.t(58, 41.5, 'CABINS', 2.0); S.t(58, -41.5, 'CABINS', 2.0);
      S.t(22, 0, 'AUX CONTROL', 2.0); S.t(94, 0, 'SIMULATORS', 2.2); S.t(58, 36, 'SCIENCE LABS', 2.2); S.t(58, -36, 'CREW SERVICES', 2.2); S.t(40, 0, 'ARBORETUM', 2.6);
    } else {
      S.c(sector(42.2, 75, 158, 202), 'wpn'); S.band(42.2, 75, 128, 158, 'wpn', 8); S.band(42.2, 75, 202, 232, 'wpn', 8);
      S.band(42.2, 75, 30, 128, 'crew', 4.8); S.band(42.2, 75, 232, 330, 'crew', 4.8); S.band(42.2, 75, -30, 30, 'bay', 8);
      S.band(32.2, 39.8, 0, 360, 'crew', 4.8); S.c(sector(0, 29.8, 0, 360), 'sci');
      S.t(9, 0, 'TORPEDO BAYS', 2.6); S.t(60, 45, 'CREW CABINS', 2.6); S.t(60, -45, 'CREW CABINS', 2.6); S.t(58, 36, 'CREW CABINS', 2.2); S.t(58, -36, 'CREW CABINS', 2.2); S.t(44, 0, 'SCIENCE LABS', 2.6); S.t(96, 0, 'CARGO', 2.2);
    }
  }
  if (n === 6) belly(S);
  engHull(S, 'centre');
  lifts(S); return S;
}
// ---------- the chosen plan (Designer, Nov 28 22:44: one plan, ambitious; claude/deck-plans-direction.md) ----------
function optF(n) {
  const S = Sketch(n);
  if (n === 4 || n === 5) {
    S.k(sector(29.8, 32.2, 0, 360)); S.k(sector(39.8, 42.2, 0, 360));
    [45, 90, 135, 180, 225, 270, 315].forEach((a) => S.k(spoke(a, 31, 41)));
    S.k(spoke(0, 27.9, 41.5)); S.k(spoke(90, 9.1, 30)); S.k(spoke(270, 9.1, 30)); S.k(spoke(180, 5.9, 30));
  }
  if (n === 4) {
    S.band(42.2, 75, 2, 42, 'crew', 4.8, { win: true }); S.band(42.2, 75, 318, 358, 'crew', 4.8, { win: true });
    S.band(42.2, 75, 53, 125, 'crew', 4.8, { win: true }); S.band(42.2, 75, 235, 307, 'crew', 4.8, { win: true });
    S.band(42.2, 75, 125, 155, 'guest', 7, { win: true }); S.band(42.2, 75, 205, 235, 'crew', 4.8, { win: true });
    S.c(sector(42.2, 75, 155, 205), 'pub', { win: true });
    S.c(sector(42.2, 75, 42, 53), 'bay', { win: true }); S.c(sector(42.2, 75, 307, 318), 'bay', { win: true });
    S.c(sector(32.2, 39.8, 155, 205), 'cmd'); S.band(32.2, 39.8, 35, 155, 'sci', 8); S.band(32.2, 39.8, 205, 325, 'sys', 8); S.band(32.2, 39.8, -35, 35, 'pub', 9);
    S.c(sector(0, 29.8, 110, 250), 'pub'); S.c(sector(0, 29.8, -110, 110), 'sys');
    [45, 135, 225, 315].forEach((a) => S.c(sector(29.6, 32.4, a + 4, a + 9), 'head'));
    for (let a = 60; a < 160; a += 14) { S.pod(a); S.pod(360 - a); }
    S.t(9, 0, 'OBSERVATION', 2.4); S.t(25.5, 0, 'AUX CONTROL', 1.9); S.t(58, 44.5, 'CREW CABINS · WINDOWS', 2.4); S.t(58, -44.5, 'CREW CABINS · WINDOWS', 2.4);
    S.t(25, 30, 'GUESTS', 2.0); S.t(91.5, 33, 'DOCK', 2.0); S.t(91.5, -33, 'DOCK', 2.0); S.t(94, 0, 'SIMULATORS', 2.2); S.t(62, 36, 'SCIENCE LABS', 2.2); S.t(62, -36, 'CREW SERVICES', 2.2); S.t(40, 0, 'ARBORETUM', 2.6);
  }
  if (n === 5) {
    S.c(sector(42.2, 75, 160, 200), 'wpn'); S.band(42.2, 75, 130, 160, 'wpn', 8); S.band(42.2, 75, 200, 230, 'wpn', 8);
    for (const [a0, a1] of [[20, 130], [230, 340]]) { const k = Math.round((a1 - a0) / 11); for (let i = 0; i < k; i++) S.c(sector(42.2, 75, a0 + (a1 - a0) * i / k, a0 + (a1 - a0) * (i + 1) / k), ['wpn', 'sys', 'bay'][i % 3]); }
    S.band(42.2, 75, -20, 20, 'bay', 8);
    { const k = 40; for (let i = 0; i < k; i++) { const a0 = i * 9, a1 = a0 + 9; S.c(sector(32.2, 39.8, a0, a1), i % 5 === 4 ? 'head' : 'crew'); } }
    S.c(sector(0, 29.8, 0, 360), 'wpn'); S.c(box(45, 69.6, -10.5, 10.5), 'void');
    { let i = 0; for (const sd of [1, -1]) for (let x = 1.2; x < 21; x += 3.9) for (const [m0, m1] of [[31.2, 36.6], [38.8, 44.6]]) S.c(box(m0, m1, sd * x, sd * (x + 3.9)), ++i % 4 === 0 ? 'head' : 'troop'); }
    S.k(box(30, 45, -1.2, 1.2)); S.k(box(36.6, 38.8, -22, 22)); S.t(85, 0, 'SECURITY', 1.8);
    S.c(box(45.2, 69.6, 10.7, 24), 'wpn'); S.c(box(45.2, 69.6, -24, -10.7), 'pub');
    for (let a = 30; a < 130; a += 16) { S.pod(a); S.pod(360 - a); }
    S.t(9, 0, 'TORPEDO BAYS', 2.6); S.t(60, 46, 'PHASER · SHIELD · STORES', 2.0); S.t(60, -46, 'PHASER · SHIELD · STORES', 2.0); S.t(58, 36, 'CREW QUADS', 2.4); S.t(58, -36, 'CREW QUADS', 2.4);
    S.t(57.3, 0, 'HANGAR (OPEN BELOW)', 2.0); S.t(37.5, 12, 'TROOP QUADS', 1.8); S.t(37.5, -12, 'TROOP QUADS', 1.8); S.t(57.5, 17.5, 'ARMORY', 1.8); S.t(57.5, -17.5, 'DRILL HALL', 1.8); S.t(97, 0, 'CARGO', 2.0);
  }
  if (n === 6) { belly(S); S.t(78, -7, 'LAUNCH CTRL', 1.6); for (let a = 30; a < 330; a += 40) S.pod(a); }
  engHull(S, 'centre');
  if (n === 4) { S.labels = S.labels.filter((l) => !/^(COMPUTER|SHIELD|LIFE)/.test(l.t)); S.t(115, 6, 'COMPUTER CORE', 1.9); S.t(140, 6, 'SHIELD GENERATORS', 1.9); S.t(164, 6, 'LIFE SUPPORT', 1.9); S.t(181, 0, 'STORES', 1.8); }
  if (n === 5) S.c(box(96, 106, -20, 20), 'bay', { zone: 'eng' });
  if (n === 6) { S.labels = S.labels.filter((l) => l.t !== 'AUXILIARY POWER'); S.c(box(186, 200, -20, 20), 'eng', { zone: 'eng' }); S.t(176, 0, 'FUSION PLANT', 2.0); S.t(193, 0, 'IMPULSE', 1.7); }
  if (n === 7) { S.labels = S.labels.filter((l) => l.t !== 'DEFLECTOR'); S.c(box(95, 110, -20, 20), 'eng', { zone: 'eng' }); S.t(102.5, 0, 'DEFLECTOR', 2.0); }
  if (n === 8) S.c(box(99, 104, -20, 20), 'eng', { zone: 'eng' });
  if (n === 9) { S.cells = S.cells.filter((c) => !(c.poly[0][0] >= 152 && c.poly[0][0] < 174)); S.rows(152, 174, -4.4, 20, 'wpn', 5.5); S.c(box(102, 108, -20, 20), 'eng', { zone: 'eng' });
    S.labels = S.labels.filter((l) => l.t !== 'WORKSHOPS'); S.t(163, 4, 'ANTIMATTER', 1.6); }
  lifts(S); return S;
}
// Deck 6's saucer belly (m 26.5-89.5): the fighter hangar over its belly doors, a ring and spokes round it
function belly(S, grid) {
  S.c(box(45, 69.6, -10.5, 10.5), 'wpn');
  if (grid) { S.k(box(30, 89, 10.8, 13.2)); S.k(box(30, 89, -13.2, -10.8)); S.k(box(40.8, 43.2, -28, 28)); S.k(box(72.6, 75, -28, 28)); S.k(box(69.8, 89, -1.2, 1.2));
    [-1, 1].forEach((sd) => { const X = (a, b) => sd > 0 ? [a, b] : [-b, -a]; S.rows(43.2, 72.6, ...X(13.2, 34), sd > 0 ? 'sci' : 'sys', 6, { zone: 'saucer' }); S.rows(75, 92, ...X(13.2, 34), 'sys', 6, { zone: 'saucer' }); S.rows(20, 40.8, ...X(13.2, 34), 'wpn', 8, { zone: 'saucer' }); });
    S.c(box(20, 40.8, -10.8, 10.8), 'sys'); S.c(box(75, 92, -10.8, 10.8), 'sys'); }
  else { S.k(sector(16.9, 19.1, 0, 360)); [90, 180, 270].forEach((a) => S.k(spoke(a, 10.4, 33, 2.2))); S.k(spoke(0, 11.8, 33, 2.2));
    S.band(19.1, 40, 140, 220, 'wpn', 8); S.band(19.1, 40, 40, 140, 'sci', 5.5); S.band(19.1, 40, 220, 320, 'sys', 7); S.band(19.1, 40, -40, 40, 'sys', 7); }
  S.t(57.3, 0, 'FIGHTER HANGAR', 2.4); S.t(34, 0, 'TORPEDO LOADING', 2.0); S.t(58, 24, grid ? 'HYDROPONICS' : 'HYDROPONICS', 2.0); S.t(58, -24, 'STORES', 2.0);
}
// the engineering hull aft of the saucer (m 92+) on Decks 4-6: one centre corridor ('centre') or two side corridors with
// windowed rooms along both flanks ('twin'); Decks 7-9 the same in every option
function engHull(S, kind) {
  const n = S.n, E = { zone: 'eng' }, hw = (m) => S.O.at(m, 2);
  if (n === 4) {
    if (kind === 'twin') { S.k(box(98, 176, 4.4, 6.8), E); S.k(box(98, 176, -6.8, -4.4), E); S.k(box(129.6, 131.8, -4.4, 4.4), E); S.k(box(98, 100.4, -6.8, 6.8), E);
      S.rows(100.4, 176, 6.8, 20, 'crew', 5, { win: true }); S.rows(100.4, 176, -20, -6.8, 'crew', 5, { win: true });
      S.c(box(100.4, 124.4, -4.4, 4.4), 'sys', E); S.c(box(124.4, 129.6, -4.4, 1.2), 'corr2', E); S.c(box(131.8, 176, -4.4, 4.4), 'sys', E);
      S.t(150, 9.6, 'CABINS · WINDOWS', 2.0); S.t(150, -9.6, 'CABINS · WINDOWS', 2.0); S.t(112, 0, 'CORE', 2.0); S.t(154, 0, 'SHIELDS · LIFE SUPPORT', 1.8); }
    else { S.k(box(98, 176, -1.2, 1.2), E); S.rows(100, 106, 1.2, 20, 'crew', 6, { win: true }); S.rows(100, 106, -20, -1.2, 'crew', 6, { win: true });
      S.c(box(106, 124.4, 1.2, 20), 'sys', E); S.c(box(106, 124.4, -20, -1.2), 'sys', E); S.c(box(124.4, 129.6, -20, -1.2), 'sys', E); S.c(box(124.4, 129.6, 4.0, 20), 'sys', E);
      S.rows(129.6, 152, 1.2, 20, 'sys', 11); S.rows(129.6, 152, -20, -1.2, 'sys', 11); S.rows(152, 176, 1.2, 20, 'sys', 8); S.rows(152, 176, -20, -1.2, 'sys', 8);
      S.c(box(176, 200, -20, 20), 'sys', E); S.t(115, 6, 'COMPUTER CORE', 1.9); S.t(140, 6, 'SHIELD GENERATORS', 1.9); S.t(164, 6, 'LIFE SUPPORT', 1.9); }
  }
  if (n === 5) {
    if (kind === 'twin') { S.k(box(96, 124.4, 4.4, 6.8), E); S.k(box(96, 124.4, -6.8, -4.4), E); S.rows(98, 124.4, 6.8, 30, 'crew', 5, { win: true }); S.rows(98, 124.4, -30, -6.8, 'crew', 5, { win: true }); S.c(box(100, 124.4, -4.4, 4.4), 'sys', E); }
    else { S.k(box(98, 124.4, -1.2, 1.2), E); S.rows(98, 106, 1.2, 30, 'bay', 8); S.rows(98, 106, -30, -1.2, 'bay', 8); S.c(box(106, 124.4, 1.2, 20), 'sys', E); S.c(box(106, 124.4, -20, -1.2), 'sys', E); }
    S.c(box(156, 186, -20, 20), 'eng', E); S.c(box(186, 200, -20, 20), 'eng', E); S.t(171, 0, 'COIL WORKSHOP', 2.0); S.t(192.5, 0, 'IMPULSE', 1.8); S.t(115, kind === 'twin' ? 0 : 6, 'CORE', 2.0);
  }
  if (n === 6) {
    // forward of the transporter room: escape pods and EVA, reached by a passage down its port side
    S.k(box(93, 112.2, -1.2, 1.2), E); S.k(box(110, 124, -9.6, -7.2), E); S.k(box(110, 112.2, -7.2, -1.2), E); S.k(box(122.4, 124, -7.2, -2.8), E);
    S.rows(93, 112.2, 1.2, 20, kind === 'twin' ? 'crew' : 'sys', 6, { win: true }); S.rows(93, 110, -20, -1.2, 'sys', 6, { win: true });
    S.c(box(166, 200, -20, 20), 'eng', E); S.t(102, 6, 'ESCAPE PODS · EVA', 1.8); S.t(183, 0, 'AUXILIARY POWER', 2.2);
  }
  if (n === 7) { S.k(box(110, 124, -11.4, -9.2), E); S.k(box(110, 112.2, -9.2, -1.2), E); S.k(box(122.4, 124, -9.2, -2.8), E); S.c(box(95, 110, -20, 20), 'sys', E); S.t(102.5, 0, 'DEFLECTOR', 2.2); }
  if (n === 8) { S.k(box(104, 124.6, -1.2, 1.2), E); S.k(box(124, 129.5, -4.6, 1.2), E); S.k(box(129.5, 166, -6.9, -4.6), E); S.k(box(129.5, 166, 4.6, 6.9), E); S.k(box(129.5, 131.7, -4.6, 4.6), E);
    S.c(box(99, 104, -20, 20), 'sys', E); S.rows(104, 124.6, 1.2, 20, 'wpn', 10); S.rows(104, 124.6, -20, -1.2, 'wpn', 10);
    S.rows(131.7, 166, 6.9, 20, 'eng', 8, { win: true }); S.rows(131.7, 166, -20, -6.9, 'eng', 8, { win: true }); S.c(box(131.7, 166, -4.6, 4.6), 'eng', E);
    S.t(114, 6, 'BEAM ARRAY', 1.8); S.t(146, 0, 'CORE', 1.8); S.t(148, 9.5, 'FIELD CONTROL', 1.6); S.t(148, -9.5, 'INJECTION', 1.6); }
  if (n === 9) { S.k(box(108, 124.6, -1.2, 1.2), E); S.k(box(124, 129.5, -4.6, 1.2), E); S.k(box(129.5, 192, -6.6, -4.4), E); S.k(box(129.5, 131.7, -4.4, 1.2), E);
    S.rows(108, 124.6, 1.2, 20, 'wpn', 4); S.rows(108, 124.6, -20, -1.2, 'wpn', 4); S.c(box(102, 108, -20, 20), 'sys', E);
    S.c(box(131.7, 140, -4.4, 20), 'eng', E); S.c(box(140, 152, -4.4, 20), 'eng', E); S.rows(152, 174, -4.4, 20, 'eng', 7, { win: true }); S.c(box(174, 192, -4.4, 20), 'bay', { zone: 'eng', win: true });
    S.c(box(192, 200, -20, 20), 'sys', E); S.t(116, 6, 'BRIG', 1.8); S.t(136, 4, 'DEUTERIUM', 1.6); S.t(146, 4, 'CORE', 1.6); S.t(163, 4, 'WORKSHOPS', 1.6); S.t(183, 4, 'SHUTTLE MAINT.', 1.6); }
}

// ---------- drawing ----------
function deckSVG(S, o) {
  const O = S.O, n = S.n, F = G.shipFloorPlan(n), ms = O.runs.flat(), m0 = o.m0 !== undefined ? o.m0 : Math.floor(Math.min(...ms)) - 2, m1 = o.m1 !== undefined ? o.m1 : Math.ceil(Math.max(...ms)) + 2;
  const wmax = o.w || Math.ceil(Math.max(...O.rows.filter((r) => r[0] >= m0 && r[0] <= m1).map((r) => r[1]))) + 1.5, s = o.width / (m1 - m0), top = 44;
  const X = (m) => (m - m0) * s, Y = (x) => top + (wmax - x) * s, H = Y(-wmax) + 8;
  const P = (q) => 'M' + q.map(([m, x]) => X(m).toFixed(1) + ' ' + Y(x).toFixed(1)).join(' L') + ' Z';
  const id = 'd' + n + o.tag, eng = P(box(100, 205, -13, 13));
  let g = `<defs><clipPath id="${id}r">${O.poly.room.map((q) => `<path d="${P(q)}"/>`).join('')}</clipPath>`
    + `<clipPath id="${id}s"><path clip-rule="evenodd" d="${P(box(-10, 210, -80, 80))} ${eng}"/></clipPath><clipPath id="${id}e"><path d="${eng}"/></clipPath>`
    + `<pattern id="${id}h" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="${COL.low}"/><line x1="0" y1="0" x2="0" y2="6" stroke="${COL.lowLine}" stroke-width="2.4"/></pattern></defs>`;
  // the ship's plan outline for scale, the low-headroom floor hatched, the full-headroom floor
  const PL = G.shipPlan(X, (z) => Y(-z));
  g += `<path d="${PL.hull}" fill="none" stroke="${COL.dim}" stroke-width="1" stroke-dasharray="3 4" opacity=".6"/>`;
  g += O.poly.floor.map((q) => `<path d="${P(q)}" fill="url(#${id}h)" stroke="${COL.dim}" stroke-width="1"/>`).join('');
  g += O.poly.room.map((q) => `<path d="${P(q)}" fill="${COL.deck}"/>`).join('');
  // the sketch: cells, then corridors, clipped to the outline and to their zone
  const fill = (c) => c === 'void' ? '#000' : c === 'head' ? COL.ice : c === 'guest' ? '#F0B44C' : c === 'troop' ? '#A8443E' : c === 'prom' ? COL.ice : c === 'lift' ? COL.cream : c === 'corr2' ? COL.corr : COL[c];
  const op = (c) => c === 'void' ? 0.55 : c === 'head' ? 0.75 : c === 'guest' ? 0.7 : c === 'troop' ? 0.75 : c === 'prom' ? 0.42 : c === 'lift' ? 0.95 : c === 'corr2' ? 0.42 : OP[c];
  for (const z of ['saucer', 'eng']) {
    g += `<g clip-path="url(#${id}r)"><g clip-path="url(#${id}${z === 'eng' ? 'e' : 's'})">`;
    g += S.cells.filter((c) => c.zone === z).map((c) => `<path d="${P(c.poly)}" fill="${fill(c.cat)}" fill-opacity="${op(c.cat)}" stroke="#000" stroke-width="${Math.max(1.2, s * 0.16).toFixed(1)}"/>`).join('');
    g += S.corr.filter((c) => c.zone === z).map((c) => `<path d="${P(c.poly)}" fill="${COL.corr}" fill-opacity=".42"/>`).join('');
    g += `</g></g>`;
  }
  // the rooms already built: solid, outlined in cream
  if (F) g += F.spaces.filter((sp) => sp.t !== 'v').map((sp) => `<path d="${P(sp.poly)}" fill="${sp.t === 'c' ? COL.corr : sp.t === 'lift' ? COL.cream : (sp.k === 'l' && !sp.b ? COL.pub : COL[KCAT[sp.k]])}" fill-opacity="${sp.t === 'lift' ? 1 : 0.92}" stroke="${COL.cream}" stroke-width="${Math.max(1, s * 0.12).toFixed(1)}"/>`).join('')
    + F.corr.rings.map((R) => `<path fill-rule="evenodd" d="${P(arc(R[1], 0, 360))} ${P(arc(R[0], 0, 360))}" fill="${COL.corr}" fill-opacity=".6"/>`).join('') + F.corr.runs.map((q) => `<path d="${P(q)}" fill="${COL.corr}" fill-opacity=".6"/>`).join('');
  { const L = G.shipEngineeringLayout(n); if (L) { g += L.holes.map((h) => `<path d="${P(h)}" fill="#000" fill-opacity=".7"/>`).join(''); g += `<circle cx="${X(L.core.c[0])}" cy="${Y(L.core.c[1])}" r="${L.core.r * s}" fill="${COL.ice}"/>`; } }
  if (n >= 8 && n <= 10) g += `<circle cx="${X(146)}" cy="${Y(0)}" r="${1.7 * s}" fill="${COL.ice}"/>`;
  // short names on the built rooms
  const SHORT = [[/^Mess/, 'MESS HALL'], [/^Crew lounge/, 'LOUNGE'], [/^Gym/, 'GYM'], [/^Combat/, 'CIC'], [/^Transporter/, 'TRANSPORTER'], [/^Main engineering/, 'ENGINEERING'], [/^Shuttlebay/, 'SHUTTLEBAY']];
  if (F) F.spaces.forEach((sp) => { const h = SHORT.find(([re]) => re.test(sp.n)); if (!h || (n === 5 && sp.n !== 'Main engineering, upper gallery')) return;
    const bb = sp.poly.reduce((o, [m, x]) => [Math.min(o[0], m), Math.max(o[1], m), Math.min(o[2], x), Math.max(o[3], x)], [1e9, -1e9, 1e9, -1e9]);
    S.t((bb[0] + bb[1]) / 2 + (/^Main/.test(sp.n) ? -9 : 0), (bb[2] + bb[3]) / 2 + (/^Main/.test(sp.n) ? 6.5 : 0), h[1], /^(Gym|Crew)/.test(sp.n) ? 1.6 : 2.0); });
  // windows: the outline's edge wherever a windowed cell meets a stretch of hull steep enough for them
  const wcells = S.cells.filter((c) => c.win), segs = [];
  for (const sd of [-1, 1]) { let cur = [];
    for (const r of O.rows) { const m = r[0], x = sd * r[2], ok = r[2] > 0.5 && O.win.some(([a, b]) => m >= a && m <= b) && wcells.some((c) => inPoly(c.poly, m, x - sd * 0.3) && (c.zone === 'eng' ? m >= 100 && Math.abs(x) < 13 : !(m >= 100 && Math.abs(x) < 13)));
      if (ok) cur.push([m, x]); else { if (cur.length > 1) segs.push(cur); cur = []; } }
    if (cur.length > 1) segs.push(cur); }
  g += segs.map((q) => `<path d="M${q.map(([m, x]) => X(m).toFixed(1) + ' ' + Y(x).toFixed(1)).join(' L')}" fill="none" stroke="${COL.ice}" stroke-width="${Math.max(3, s * 0.7).toFixed(1)}" stroke-linecap="round"/>`).join('');
  g += S.pods.map(([m, x]) => `<rect x="${(X(m) - s * 0.6).toFixed(1)}" y="${(Y(x) - s * 0.6).toFixed(1)}" width="${(s * 1.2).toFixed(1)}" height="${(s * 1.2).toFixed(1)}" fill="${COL.cream}"/>`).join('');
  // labels: dark halo under cream text
  g += S.labels.map((l) => { const fs = (l.size * s).toFixed(1); return `<text x="${X(l.m).toFixed(1)}" y="${(Y(l.x) + l.size * s * 0.35).toFixed(1)}" font-size="${fs}" text-anchor="middle" fill="${COL.cream}" stroke="#000" stroke-width="${(l.size * s * 0.22).toFixed(1)}" paint-order="stroke">${l.t}</text>`; }).join('');
  g += `<text x="6" y="30" font-size="28" fill="${COL.cream}">DECK ${n}</text><text x="${o.width - 6}" y="30" font-size="18" text-anchor="end" fill="${COL.dim}">${o.note || ''}</text>`;
  return { svg: g, w: o.width, h: H };
}
function sheet(name, parts) {
  let y = 0, body = '';
  for (const p of parts) { body += `<g transform="translate(0 ${y})">${p.svg}</g>`; y += p.h + 18; }
  const W = parts[0].w;
  fs.writeFileSync(path.join(out, name + '.svg'), `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${y}" viewBox="0 0 ${W} ${y}" font-family="Antonio, 'Arial Narrow', sans-serif" font-weight="600"><rect width="${W}" height="${y}" fill="#000"/>${body}</svg>`);
  return [W, y];
}
const W = 1080, full = { width: W, m0: 0, m1: 202 }, aft = { width: W, m0: 92, m1: 202, w: 13.5 };
for (const [tag, f] of [['A', optA], ['B', optB], ['C', optC], ['F', optF]]) {
  const note = { 4: 'WINDOW DECK: HULL STEEP AT THE RIM', 5: 'RIM HULL LEANS OUT: NO RIM WINDOWS', 6: 'SAUCER BELLY · ENGINEERING HULL' };
  console.log(tag, sheet('option-' + tag, [4, 5, 6].map((n) => deckSVG(f(n), Object.assign({ tag, note: note[n] }, full)))));
}
console.log('plan lower', sheet('plan-lower', [7, 8, 9].map((n) => deckSVG(optF(n), Object.assign({ tag: 'P', note: '' }, aft)))));
console.log('lower', sheet('lower-decks', [7, 8, 9].map((n) => deckSVG(optA(n), Object.assign({ tag: 'L', note: n === 7 ? 'THE SAME IN EVERY OPTION' : '' }, aft)))));
// P1: every deck's true outline, no sketch
const bare = (n) => { const S = Sketch(n); return S; };
console.log('outlines', sheet('outlines', [2, 3, 4, 5, 6, 7, 8, 9].map((n) => deckSVG(bare(n), Object.assign({ tag: 'O', note: `${G.shipDeckOutline(n).area.room.toLocaleString('en-US')} M² FULL HEADROOM` }, full)))));
// P3 review: one image per deck (Decks 4-9), the plan as it stands, for one phone card each
const DNOTE = { 4: 'THE WINDOW DECK', 5: 'THE WORKING DECK', 6: 'SAUCER BELLY · ENGINEERING HULL', 7: 'ENGINEERING HULL', 8: 'ENGINEERING HULL', 9: 'LOWEST WORKING DECK' };
for (const n of [4, 5, 6, 7, 8, 9]) console.log('deck', n, sheet('plan-deck' + n, [deckSVG(optF(n), Object.assign({ tag: 'D', note: DNOTE[n] }, n <= 6 ? full : aft))]));
