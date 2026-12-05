// Deck plans, second draft (roadmap section 6, Designer's notes of Nov 28 23:12-23:22 on the review page): a detailed
// sketch of Decks 4-9 to iterate on before any plan data is built. Draws each deck top down on its true outline
// (shipDeckOutline) with every room named or numbered, and writes one SVG per picture plus keys.json (the numbered
// rooms per deck, for the review page's cards).
// usage: node tools/plan_draft.js <site_dir> <out_dir>   (tools/plan_options.py's shooter turns the SVGs into JPEGs)
'use strict';
const fs = require('fs'), path = require('path');
const root = process.argv[2] || '.', out = process.argv[3] || 'out';
const src = fs.readFileSync(path.join(root, 'js/shipgeo.js'), 'utf8');
const G = new Function(src.slice(src.indexOf('// SHIPGEO-BEGIN'), src.indexOf('// SHIPGEO-END')) + '\nreturn { SHIPGEO, shipFloorPlan, shipDeckOutline, shipPlan, shipEngineeringLayout };')();
fs.mkdirSync(out, { recursive: true });

// ---------- geometry ----------
const C0 = [58, 0], RAD = Math.PI / 180, W = 2.2, H = W / 2; // saucer centre; corridor width (STD)
const pt = (r, a) => [C0[0] + r * Math.cos(a * RAD), C0[1] + r * Math.sin(a * RAD)];
const arc = (r, a0, a1) => { const k = Math.max(2, Math.ceil(Math.abs(a1 - a0) / 1.5)), o = []; for (let i = 0; i <= k; i++) o.push(pt(typeof r === 'function' ? r(a0 + (a1 - a0) * i / k) : r, a0 + (a1 - a0) * i / k)); return o; };
const sector = (r0, r1, a0, a1) => arc(r1, a0, a1).concat(arc(r0, a1, a0));
const box = (m0, m1, x0, x1) => [[m0, x0], [m1, x0], [m1, x1], [m0, x1]];
const spoke = (a, r0, r1, w = W) => { const u = [Math.cos(a * RAD), Math.sin(a * RAD)], v = [-u[1] * w / 2, u[0] * w / 2], p = (r, s) => [C0[0] + u[0] * r + s * v[0], C0[1] + u[1] * r + s * v[1]];
  return [p(r0, 1), p(r1, 1), p(r1, -1), p(r0, -1)]; };
const inPoly = (P, m, x) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [am, ax] = P[i], [bm, bx] = P[j]; if ((ax > x) !== (bx > x) && m < (bm - am) * (x - ax) / (bx - ax) + am) c = !c; } return c; };
const area = (p) => { let a = 0; p.forEach(([q, w], i) => { const [e, r] = p[(i + 1) % p.length]; a += q * r - e * w; }); return Math.abs(a / 2); };
const centroid = (p) => { let a = 0, cm = 0, cx = 0; p.forEach(([m0, x0], i) => { const [m1, x1] = p[(i + 1) % p.length], f = m0 * x1 - m1 * x0; a += f; cm += (m0 + m1) * f; cx += (x0 + x1) * f; });
  return Math.abs(a) < 1e-6 ? p[0] : [cm / (3 * a), cx / (3 * a)]; };
// keep the part of a polygon where f(p) >= 0, f linear (Sutherland-Hodgman against one half-plane)
const clipHalf = (P, f) => { const o = []; P.forEach((a, i) => { const b = P[(i + 1) % P.length], fa = f(a), fb = f(b);
  if (fa >= 0) o.push(a); if ((fa >= 0) !== (fb >= 0)) { const t = fa / (fa - fb); o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } }); return o; };
const bb = (P) => P.reduce((b, [m, x]) => [Math.min(b[0], m), Math.max(b[1], m), Math.min(b[2], x), Math.max(b[3], x)], [1e9, -1e9, 1e9, -1e9]);

// each deck's full-headroom edge along a ray from the saucer's centre
const OUT = {}; const O = (n) => OUT[n] || (OUT[n] = G.shipDeckOutline(n));
const edgeR = (n, a, k = 2) => { const D = O(n); let r = 2; for (; r < 70; r += 0.1) { const [m, x] = pt(r, a); if (m < 0 || m > 200 || Math.abs(x) > D.at(m, k)) break; } return r - 0.1; };
// the outer ring follows the hull on Decks 4 and 5 (the same line on both, so the walls stack): its centreline sits
// RIM + half a corridor inside the nearer of the two decks' edges. Rim rooms keep one depth all the way round, and
// the extra length of the saucer fore and aft goes to the band between the rings, where the big rooms are.
const RIM = 6.2, RIN = 31, ringR = (a) => Math.min(edgeR(4, a), edgeR(5, a)) - RIM - H;
const MX = 98.9; // the aft cross corridor on Decks 4 and 5 (m 98.9-101.1): the saucer's plan ends here, the engineering hull's starts

// ---------- a deck's draft ----------
const CAT = { cab: '#B693C4', quad: '#9d7fb0', mar: '#A8443E', guest: '#F0B44C', pub: '#E8A06A', rec: '#E39A57', food: '#D98B4E', shop: '#E7B57A',
  sci: '#8ECFD0', sys: '#6a4d78', store: '#5a4a5e', wpn: '#C67A86', eng: '#F2C88F', bay: '#9A8678', cmd: '#E0524A', med: '#d8e8e6', wc: '#b9dcdc', wash: '#b9dcdc',
  refuse: '#7b8a6a', lift: '#F5E6CF', green: '#7FB27A', water: '#5fa8d8', pod: '#F5E6CF', jt: '#3a3036' };
function Deck(n) {
  const D = { n, O: O(n), cells: [], corr: [], pods: [], labels: [], key: [], num: 0 };
  // a room: poly, category, name; o.key: numbered (a name in the key), o.big: labelled on the plan, o.tag: a short
  // label (C, Q, WC, W), o.win: windows on its hull side, o.built: already built, o.zone 'saucer' or 'eng'
  D.room = (poly, cat, name, o = {}) => { const c = Object.assign({ poly, cat, name, zone: 'saucer' }, o); D.cells.push(c); return c; };
  D.corr2 = (poly, o = {}) => D.corr.push(Object.assign({ poly, zone: 'saucer' }, o));
  D.label = (m, x, t, size = 2.2) => D.labels.push({ m, x, t, size });
  return D;
}
// rows of rooms along a band: rim rooms from the outer ring out to the hull (each about len metres along the ring),
// band rooms between the rings. names: one name for all, or a list (one per room)
function rimRow(D, a0, a1, len, cat, name, o = {}) { const r0 = (a) => ringR(a) + H, mid = (a0 + a1) / 2, L = Math.abs(a1 - a0) * RAD * (ringR(mid) + H), k = o.k || Math.max(1, Math.round(L / len)), cs = [];
  for (let i = 0; i < k; i++) { const b0 = a0 + (a1 - a0) * i / k, b1 = a0 + (a1 - a0) * (i + 1) / k, inset = o.inset || 0;
    cs.push(D.room(arc((a) => edgeR(D.n, a) - inset, b0, b1).concat(arc(r0, b1, b0)), cat, Array.isArray(name) ? name[i] : name, Object.assign({}, o, { k: undefined }))); } return cs; }
function bandRow(D, a0, a1, len, cat, name, o = {}) { const r0 = RIN + H, r1 = (a) => ringR(a) - H, mid = (a0 + a1) / 2, L = Math.abs(a1 - a0) * RAD * (r0 + 3), k = o.k || Math.max(1, Math.round(L / len)), cs = [];
  for (let i = 0; i < k; i++) { const b0 = a0 + (a1 - a0) * i / k, b1 = a0 + (a1 - a0) * (i + 1) / k; cs.push(D.room(arc(r1, b0, b1).concat(arc(r0, b1, b0)), cat, Array.isArray(name) ? name[i] : name, Object.assign({}, o, { k: undefined }))); } return cs; }
// a part of the band: from radius ra to rb (numbers or 'in'/'out' for the rings' walls)
function bandPart(D, a0, a1, ra, rb, cat, name, o = {}) { const f = (r) => r === 'in' ? RIN + H : r === 'out' ? (a) => ringR(a) - H : r; return D.room(arc(f(rb), a0, a1).concat(arc(f(ra), a1, a0)), cat, name, o); }
// the saucer's two rings (the outer one following the hull) and spokes between them; gaps: outer-ring angle ranges left out
function rings(D, gaps = []) {
  D.corr2(sector(RIN - H, RIN + H, 0, 360));
  let a = 0; const runs = []; gaps.concat([[400, 400]]).forEach(([g0, g1]) => { if (g0 > a) runs.push([a, g0]); a = g1; }); if (a < 360) runs.push([a, 360]);
  runs.forEach(([a0, a1]) => D.corr2(arc((t) => ringR(t) + H, a0, a1).concat(arc((t) => ringR(t) - H, a1, a0))));
}
function bandSpoke(D, a) { const r1 = ringR(a); D.corr2(spoke(a, RIN, r1)); }
// escape pods: a passage from the outer ring to the hull between rim rooms, with a pod launcher either side at its end
function podPass(D, a) { const r0 = ringR(a), r1 = edgeR(D.n, a); D.corr2(spoke(a, r0, r1 + 0.6, 1.2)); [-1.1, 1.1].forEach((s) => [0, 1.3].forEach((dr) => D.pods.push(pt(r1 + 0.6 - dr, a + s * 60 / (r1 - dr))))); }
// the saucer zone stops at the aft cross corridor (m < MX); everything aft of it is the engineering hull's
function clipSaucer(D) { D.cells.filter((c) => c.zone === 'saucer').forEach((c) => { c.poly = clipHalf(c.poly, ([m]) => MX - m); }); D.corr.filter((c) => c.zone === 'saucer' && !c.free).forEach((c) => { c.poly = clipHalf(c.poly, ([m]) => MX + 2.2 - m); }); }
const E = { zone: 'eng' };
const LIFT1 = box(70.2, 72.5, -4.7, -1.2), LIFT2 = box(124.6, 128.4, 1.2, 4.0), LIFT3 = box(56.25, 59.75, 24.0, 26.3), LIFT4 = box(56.25, 59.75, -26.3, -24.0);

// rim rooms in runs between escape-pod passages (pods: the passages' angles)
function rimRun(D, a0, a1, len, cat, name, o = {}, pods = []) { const sg = a1 > a0 ? 1 : -1, ps = pods.slice().sort((p, q) => sg * (p - q)), cuts = [a0].concat(ps.flatMap((p) => [p - sg * 0.9, p + sg * 0.9])).concat([a1]), cs = [];
  for (let i = 0; i < cuts.length; i += 2) cs.push(...rimRow(D, cuts[i], cuts[i + 1], len, cat, name, o)); pods.forEach((p) => podPass(D, p)); return cs; }
// a box cut to a circle about the saucer's centre (rooms inside the inner ring)
function boxIn(m0, m1, x0, x1, r = RIN - H - 0.1) { const q = [], P = box(m0, m1, x0, x1); P.forEach((a, i) => { const b = P[(i + 1) % 4]; for (let k = 0; k < 24; k++) { const t = k / 24, m = a[0] + (b[0] - a[0]) * t, x = a[1] + (b[1] - a[1]) * t, d = Math.hypot(m - C0[0], x - C0[1]);
  q.push(d > r ? [C0[0] + (m - C0[0]) * r / d, C0[1] + (x - C0[1]) * r / d] : [m, x]); } }); return q; }
const OLDMESS = [[52, -9], [52, 9], [70.2, 9], [70.2, 1.4], [68.6, 1.4], [68.6, -4], [70.2, -4], [70.2, -9]];
// what Decks 4 and 5 share inside the inner ring: the sports hall (court on Deck 5, gallery on Deck 4), Lifts 3 and 4
// (Decks 3-6, at the ends of Deck 3's side spokes) with restrooms and a damage-control or refuse room beside each
function innerCommon(D) {
  D.corr2(spoke(180, RIN, 25.6)); D.corr2(box(49.8, 52, -12.8, 12.8));
  [1, -1].forEach((sd) => { const X = (a, b) => sd > 0 ? [a, b] : [-b, -a];
    D.corr2(box(55.4, 60.6, ...X(26.3, 29.95)));
    D.room(sd > 0 ? LIFT3 : LIFT4, 'lift', sd > 0 ? 'Lift 3 (Decks 3-6)' : 'Lift 4 (Decks 3-6)', { tag: sd > 0 ? 'L3' : 'L4' });
    D.room(boxIn(51.5, 55.3, ...X(24.2, 29.8)), 'wc', 'Restrooms', { tag: 'WC' });
    D.room(boxIn(60.7, 64.5, ...X(24.2, 29.8)), sd > 0 ? 'refuse' : 'sys', sd > 0 ? 'Refuse and recycling' : 'Damage-control locker', { tag: sd > 0 ? 'R' : 'DC' });
  });
}

// ---------- Deck 4: the crew's deck (living, eating, leisure) ----------
function deck4() {
  const D = Deck(4);
  rings(D, [[156, 204]]);
  [45, 90, 135, 225, 270, 315].forEach((a) => bandSpoke(D, a));
  // the bow: the mess hall in the old observation lounge's place, windows across the whole bow (Deck 4's hull leans in
  // over it, so the glass tilts up toward the stars); the main galley behind it
  const rg = RIN + H + 5.6;
  D.room(arc((a) => edgeR(4, a), 156, 204).concat(arc(rg, 204, 156)), 'food', 'Mess hall: the forward lounge, windows across the whole bow (about 250 seats; the bar, a stage for the band)', { key: 1, win: true, big: 'MESS HALL' });
  bandPart(D, 158, 202, 'in', rg, 'food', 'Galley: hot line, bakery, prep, scullery', { key: 1, big: 'GALLEY', bigSize: 1.3 });
  bandPart(D, 156, 158, 'in', rg, 'store', 'Galley', { skip: 1 }); bandPart(D, 202, 204, 'in', rg, 'store', 'Galley', { skip: 1 });
  // docking ports where the exterior has them (m 89, the rim): guest suites either side, where visitors come aboard
  const ad = 57.5, dock = (a) => { D.corr2(spoke(a, ringR(a), edgeR(4, a) + 0.4, 3)); D.label(...pt(ringR(a) + 4.6, a), 'DOCK', 1.4); };
  [1, -1].forEach((sd) => { const A = (a) => sd > 0 ? a : 360 - a;
    dock(A(ad));
    rimRow(D, A(ad + 2.2), A(ad + 9), 9, 'pub', sd > 0 ? 'Arrivals lounge and customs (starboard docking port)' : 'Arrivals lounge and customs (port docking port)', { k: 1, win: true, key: 1 });
    rimRow(D, A(ad - 2.2), A(ad - 15), 8, 'guest', 'Guest suite', { k: 2, win: true, tag: 'G' });
    rimRow(D, A(ad - 15), A(29), 9, 'guest', 'Guest suite (ambassador)', { k: 1, win: true, tag: 'G' });
    // crew cabins, two berths and a head each, windows; escape-pod passages between runs of cabins
    rimRun(D, A(ad + 9), A(156), 5.0, 'cab', 'Crew cabin (2 berths, own head)', { win: true, tag: 'C' }, [A(86), A(113), A(139)]);
  });
  // the band between the rings: deep fore and aft, shallow at the sides
  [1, -1].forEach((sd) => { const A = (a) => sd > 0 ? a : 360 - a;
    bandPart(D, A(3), A(22), 'in', 'out', 'rec', sd > 0 ? 'Holo-simulator 1 (combat and flight training)' : 'Holo-simulator 3', { key: 1 });
    bandPart(D, A(22), A(43.6), 'in', 'out', 'rec', sd > 0 ? 'Holo-simulator 2' : 'Holo-simulator 4 (and the simulators’ control room)', { key: 1 }); });
  bandPart(D, 46.4, 80, 'in', 'out', 'sci', 'Library: reading room, study carrels, archive terminals, a quiet garden window onto the arboretum', { key: 1, big: 'LIBRARY' });
  bandPart(D, 80, 88.6, 'in', 'out', 'wc', 'Restrooms', { tag: 'WC' });
  bandRow(D, 91.4, 133.6, 6, 'shop', ['Coffee bar', 'Ship’s exchange: sundries, snacks, gifts', 'Barber and salon', 'Tailor and uniform shop', 'Post office: subspace mail and private message booths', 'Hobby supplies and florist'], { k: 6, key: 1 });
  bandPart(D, 136.4, 156, 'in', 'out', 'pub', 'Theatre: 100 seats for films, talks and concerts', { key: 1, big: 'THEATRE' });
  bandPart(D, 204, 211, 'in', 'out', 'store', 'Galley stores: cold room and dry stores', { key: 1 });
  bandPart(D, 211, 216, 'in', 'out', 'refuse', 'Refuse and recycling (chute to the reclamation plant, Deck 6)', { tag: 'R' });
  bandPart(D, 216, 223.6, 'in', 'out', 'wc', 'Restrooms', { tag: 'WC' });
  bandRow(D, 226.4, 268.6, 7, 'rec', ['Games room: cards, tables, a ring-board league', 'Music room and practice rooms', 'Hobby and craft workshop', 'The quiet bar: crew lounge 2'], { k: 4, key: 1 });
  bandRow(D, 271.4, 313.6, 7, 'pub', ['Counsellor’s office', 'Crew services: laundry drop, uniform issue', 'Housekeeping and linen store', 'Restrooms'], { k: 4, key: 1 });
  // inside the inner ring
  innerCommon(D);
  D.room(box(33, 49.8, -15, 15), 'rec', 'Sports hall gallery: a running track and seats round the court below (the court is on Deck 5; the hall is two decks tall)', { key: 1, big: 'SPORTS HALL · GALLERY' });
  D.room(boxIn(28, 32.9, 1.2, 15), 'store', 'Sports equipment store', { key: 1 }); D.room(boxIn(28, 32.9, -15, -1.2), 'wc', 'Restrooms (sports hall)', { tag: 'WC' });
  D.room(boxIn(33, 51.4, 15.4, 29.8), 'wash', 'Changing rooms (court and pool) and a physio room', { key: 1 });
  D.room(boxIn(33, 51.4, -29.8, -15.4), 'pub', 'Chapel: a quiet room for every faith', { key: 1 });
  D.room(box(52.2, 75, 11.5, 23.8), 'water', 'Pool hall: a 20 m lap pool, four lanes (its tank sits in the plant room on Deck 5)', { key: 1, big: 'POOL' });
  D.room(box(52.2, 75, -23.8, -11.5), 'green', 'Arboretum: trees, a pond, benches; its plants help clean the air', { key: 1, big: 'ARBORETUM' });
  D.room(boxIn(64.6, 75, 24.2, 29.8), 'sys', 'Pool hall air plant (dehumidifiers)', { key: 1 }); D.room(boxIn(64.6, 75, -29.8, -24.2), 'sys', 'Arboretum irrigation and air plant', { key: 1 });
  D.room(boxIn(75.2, 90, 11.5, 29.8), 'wash', 'Sauna and steam room', { key: 1 }); D.room(boxIn(75.2, 90, -29.8, -11.5), 'green', 'Garden store and potting shed', { key: 1 });
  [1, -1].forEach((sd) => D.corr2(box(52, 86, ...(sd > 0 ? [9.1, 11.3] : [-11.3, -9.1]))));
  D.room(OLDMESS, 'cmd', 'Transporter room 1 and away-team prep: one ride from the bridge (rebuilt in the old mess hall)', { key: 1, big: 'TRANSPORTER 1' });
  D.room(LIFT1, 'lift', 'Lift 1 (Decks 1-6)', { tag: 'L1' });
  D.corr2(box(70.2, 89, -1.2, 1.4)); // the built crew passage, carried on to the inner ring
  // the engineering hull (aft of the cross corridor)
  D.corr2(box(MX, MX + 2.2, -40, 40), { free: 1 });
  D.corr2(box(MX + 2.2, 129.5, -1.1, 1.1), E); D.corr2(box(124, 129.5, -2.8, 1.2), E);
  [1, -1].forEach((sd) => { const X = (a, b) => sd > 0 ? [a, b] : [-b, -a];
    D.corr2(box(129.5, 166, ...X(4.4, 6.6)), E);
    D.room(box(101.1, 110, ...X(1.1, 40)), 'sys', sd > 0 ? 'Auxiliary power core: backup power for the saucer (Dec 1; the CIC is the battle bridge)' : 'Aft sensors and the comms array room', { key: 1, zone: 'eng' });
    D.room(box(110, 124, ...X(1.1, 5.4)), 'sys', 'Computer core, middle level', { zone: 'eng', skip: 1, big: 'CORE', bigSize: 1.2 });
    D.room(box(110, 124, ...X(5.5, 14)), 'sys', sd > 0 ? 'Core technicians’ workroom' : 'Computer core cooling plant', { zone: 'eng', key: 1, win: sd > 0 });
    const ms = [129.6, 134.8, 140, 145.2, 150.4, 155.6, 160.8, 166];
    for (let i = 0; i < ms.length - 1; i++) D.room(box(ms[i] + 0.05, ms[i + 1] - 0.05, ...X(6.6, 14)), 'cab', 'Engineering crew cabin (2 berths, own head)', { zone: 'eng', win: true, tag: 'C' });
    D.room(box(166.1, 178, ...X(1.1, 14)), 'store', sd > 0 ? 'Engineering stores' : 'Spares and tool crib', { zone: 'eng', key: 1 });
  });
  D.room(box(131.8, 166, -4.4, 4.4), 'sys', 'Aft shield generators (the forward pair are on Deck 3)', { zone: 'eng', key: 1, big: 'AFT SHIELDS' });
  D.corr2(box(129.5, 131.7, -4.4, 4.4), E);
  D.room(box(124, 129.5, -14, -2.9), 'wc', 'Restrooms, refuse and a damage-control locker by Lift 2', { zone: 'eng', tag: 'WC' });
  D.room(LIFT2, 'lift', 'Lift 2 (Decks 3-9)', { zone: 'eng', tag: 'L2' });
  D.room(box(124, 129.5, 4.1, 14), 'sys', 'Power distribution (EPS) room', { zone: 'eng', key: 1 });
  D.corr2(box(166, 178, -1.1, 1.1), E);
  D.built = ['Crew lounge', 'Gym', 'Lift 1 landing', 'Air handling'];
  return D;
}

// ---------- Deck 5: berthing and the marines ----------
function deck5() {
  const D = Deck(5);
  rings(D, [[158, 202]]);
  [45, 90, 135, 225, 270, 315].forEach((a) => bandSpoke(D, a));
  // the bow: the forward torpedo room (two tubes in the saucer's leading edge), the magazine behind it
  D.room(arc((a) => edgeR(5, a), 158, 202).concat(arc((a) => ringR(a) - H, 202, 158)), 'wpn', 'Forward torpedo room: tubes 1 and 2 in the saucer’s leading edge', { key: 1, big: 'TORPEDO ROOM' });
  bandPart(D, 160, 200, 'in', 'out', 'wpn', 'Torpedo magazine (24 rounds) and workshop; a hoist down to torpedo loading on Deck 6', { key: 1, big: 'MAGAZINE' });
  // the rim: people, with window bays (Deck 5's hull leans out above it, so its windows sit over a deep window seat)
  rimRun(D, 23, 158, 5.0, 'quad', 'Crew quad: four berths (two bunks), lockers, a desk, a window seat', { win: true, tag: 'Q' }, [68, 112, 147]);
  const ms = rimRun(D, 202, 276, 5.0, 'mar', 'Marines’ quad: four berths', { win: true, tag: 'M' }, [240]);
  [['Platoon commander’s cabin (lieutenant)', 'M1'], ['Platoon sergeant’s cabin', 'M1'], ['Squad leaders and the senior medic (4 berths)', 'M']].forEach(([nm, t], i) => { ms[i].name = nm; ms[i].tag = t; });
  rimRun(D, 276, 337, 5.0, 'quad', 'Crew quad: four berths (two bunks), lockers, a desk, a window seat', { win: true, tag: 'Q' }, [306]);
  // the band: a shared washroom opposite each run of quads; science, stores and services between
  bandPart(D, 3, 22, 'in', 'out', 'rec', 'Gym 2: the berthing deck’s gym (cardio, weights, a stretching floor)', { key: 1, big: 'GYM 2' });
  bandPart(D, 22, 43.6, 'in', 'out', 'pub', 'Crew day room: tables, screens, a kitchenette', { key: 1 });
  bandPart(D, 46.4, 52, 'in', 'out', 'wash', 'Washroom: showers, toilets, basins (for the quads opposite)', { tag: 'W' });
  bandPart(D, 52, 72, 'in', 'out', 'sci', 'Science labs 1 and 2 (physics, materials)', { key: 1 });
  bandPart(D, 72, 77, 'in', 'out', 'wash', 'Washroom', { tag: 'W' });
  bandPart(D, 77, 87.6, 'in', 'out', 'sci', 'Science lab 3 (biology and medical research)', { key: 1 });
  bandPart(D, 92.4, 97.4, 'in', 'out', 'wash', 'Washroom', { tag: 'W' });
  bandPart(D, 97.4, 116, 'in', 'out', 'sci', 'Stellar cartography and sensor analysis', { key: 1, big: 'CARTOGRAPHY' });
  bandPart(D, 116, 121, 'in', 'out', 'wash', 'Washroom', { tag: 'W' });
  bandPart(D, 121, 133.6, 'in', 'out', 'store', 'Quartermaster: crew stores and gear issue', { key: 1 });
  bandPart(D, 136.4, 142, 'in', 'out', 'wash', 'Washroom', { tag: 'W' });
  bandPart(D, 142, 160, 'in', 'out', 'wpn', 'Phaser capacitor room, starboard (feeds the saucer’s forward arrays)', { key: 1 });
  bandPart(D, 200, 216, 'in', 'out', 'wpn', 'Phaser capacitor room, port', { key: 1 });
  // the marines' quarter (port forward): their rooms on the rim, everything a platoon needs round their spoke
  bandPart(D, 216, 223.6, 'in', 'out', 'mar', 'Marines’ washroom and showers', { tag: 'W' });
  bandPart(D, 226.4, 236, 'in', 'out', 'mar', 'Marine detachment office: commander and platoon HQ', { key: 1 });
  bandPart(D, 236, 246, 'in', 'out', 'mar', 'Marines’ ready room: briefings and mission planning', { key: 1 });
  bandPart(D, 246, 256, 'in', 'out', 'mar', 'Marines’ armory: weapons vault and maintenance bench', { key: 1 });
  bandPart(D, 256, 268.6, 'in', 'out', 'mar', 'Equipment room: armour, field packs, EVA suits', { key: 1 });
  bandPart(D, 271.4, 276, 'in', 'out', 'wash', 'Washroom', { tag: 'W' });
  bandPart(D, 276, 296, 'in', 'out', 'store', 'Ship’s laundry', { key: 1 });
  bandPart(D, 296, 301, 'in', 'out', 'wash', 'Washroom', { tag: 'W' });
  bandPart(D, 301, 313.6, 'in', 'out', 'refuse', 'Refuse and recycling', { tag: 'R' });
  bandPart(D, 316.4, 322, 'in', 'out', 'wash', 'Washroom', { tag: 'W' });
  bandPart(D, 322, 343, 'in', 'out', 'store', 'Supply stores', { key: 1 });
  bandPart(D, 343, 357, 'in', 'out', 'sys', 'Air handling and power distribution', { key: 1 });
  // inside the inner ring
  innerCommon(D);
  D.room(box(33, 49.8, -15, 15), 'rec', 'Sports hall: a full basketball court, two decks tall; also the marines’ drill hall', { key: 1, big: 'SPORTS HALL · COURT' });
  D.room(boxIn(28, 32.9, 1.2, 15), 'store', 'Court equipment store', { key: 1 }); D.room(boxIn(28, 32.9, -15, -1.2), 'wc', 'Restrooms (sports hall)', { tag: 'WC' });
  D.room(boxIn(33, 51.4, 15.4, 29.8), 'wash', 'Court changing rooms', { key: 1 });
  D.room(boxIn(33, 42, -29.8, -15.4), 'mar', 'Marines’ aid station: two beds, a treatment bay, a medic on duty', { key: 1 });
  D.room(boxIn(42.1, 51.4, -29.8, -15.4), 'mar', 'Marines’ gym: combat mats, bags and weights', { key: 1 });
  D.room(box(52.2, 69.6, -10.5, 10.5), 'bay', 'Fighter hangar, upper level: the crane gallery (its floor and belly doors are on Deck 6)', { key: 1, big: 'HANGAR (OPEN BELOW)' });
  [1, -1].forEach((sd) => D.corr2(box(52, 85.6, ...(sd > 0 ? [10.6, 12.8] : [-12.8, -10.6]))));
  D.room(box(52.2, 75, 13, 23.8), 'sys', 'Pool plant room: the pool’s tank overhead, pumps, filters, heaters', { key: 1 });
  D.room(box(52.2, 75, -23.8, -13), 'mar', 'Firing range: six lanes, 20 m', { key: 1, big: 'FIRING RANGE' });
  D.room(boxIn(64.6, 75, 24.2, 29.8), 'store', 'Pool chemical store', { key: 1 }); D.room(boxIn(64.6, 75, -29.8, -24.2), 'mar', 'Range armoury and target store', { key: 1 });
  D.room(boxIn(75.2, 90, -29.8, -13), 'mar', 'Assault transporter: transporter room 2, a squad at a time', { key: 1 });
  D.room(boxIn(75.2, 90, 13, 29.8), 'sys', 'Deck 5 repair party station (damage control)', { key: 1 });
  D.room(LIFT1, 'lift', 'Lift 1', { tag: 'L1' }); D.corr2(box(69.8, 72.6, -1.2, 10.6)); D.corr2(box(72.6, 89, -1.1, 1.1));
  D.room(box(72.7, 86, -10.5, -1.2), 'wpn', 'Ship’s security office and main armory', { key: 1 });
  D.room(box(72.7, 77.5, 1.2, 10.5), 'wc', 'Restrooms by Lift 1', { tag: 'WC' }); D.room(box(77.6, 86, 1.2, 10.5), 'store', 'Mail and parcel room', { key: 1 });
  // the engineering hull
  D.corr2(box(MX, MX + 2.2, -40, 40), { free: 1 });
  D.room(box(101.1, 110, -40, 40), 'bay', 'Cargo bay 1: cargo transporter, a freight lift to Deck 6', { zone: 'eng', key: 1, big: 'CARGO BAY 1' });
  D.corr2(box(110, 124, -1.1, 1.1), E); D.corr2(box(124, 129.5, -2.8, 1.2), E);
  [1, -1].forEach((sd) => { const X = (a, b) => sd > 0 ? [a, b] : [-b, -a];
    D.room(box(110, 124, ...X(1.1, 5.4)), 'sys', 'Computer core, lower level', { zone: 'eng', skip: 1, big: 'CORE', bigSize: 1.2 });
    D.room(box(110, 124, ...X(5.5, 14)), sd > 0 ? 'sys' : 'store', sd > 0 ? 'Computer core power and cooling' : 'Cargo bay 1 stores', { zone: 'eng', key: 1 });
    D.room(box(156.1, 186, ...X(1.2, 14)), 'eng', sd > 0 ? 'Nacelle coil workshop' : 'Fabrication shop: replicator-forge and machine tools', { zone: 'eng', key: 1, win: true });
  });
  D.corr2(box(156, 186, -1.1, 1.1), E);
  D.room(box(124, 129.5, -14, -2.9), 'wc', 'Restrooms and refuse by Lift 2', { zone: 'eng', tag: 'WC' });
  D.room(LIFT2, 'lift', 'Lift 2', { zone: 'eng', tag: 'L2' });
  D.room(box(124, 129.5, 4.1, 14), 'sys', 'Damage-control locker, power distribution', { zone: 'eng', tag: 'DC' });
  D.room(box(186.1, 200, -14, 14), 'eng', 'Impulse engines (upper level; two decks)', { zone: 'eng', key: 1, big: 'IMPULSE' });
  D.built = ['Engineering offices', 'Main engineering, upper gallery', 'Engineering passage', 'Lift 2 lobby'];
  return D;
}

// ---------- Deck 6: the belly (life support, food, the hangar floor) and the engineering hull ----------
function deck6() {
  const D = Deck(6);
  const r6 = (a) => edgeR(6, a) + 0.4;
  D.corr2(sector(16.9, 19.1, 0, 360));
  D.corr2(spoke(180, 19.1, 21.5)); D.corr2(spoke(0, 19.1, 32));
  D.corr2(box(56.8, 59.2, 19, 24)); D.corr2(box(56.8, 59.2, -24, -19));
  D.room(LIFT3, 'lift', 'Lift 3', { tag: 'L3' }); D.room(LIFT4, 'lift', 'Lift 4', { tag: 'L4' });
  // inside the ring: the fighter hangar's floor over its belly doors, ordnance and the pilots' ready room forward,
  // maintenance and stores along its sides, launch control beside Lift 1
  D.room(box(52.4, 69.6, -10.5, 10.5), 'bay', 'Fighter hangar: four fighters on launch cradles over the belly doors (two decks tall)', { key: 1, big: 'FIGHTER HANGAR' });
  D.room(boxIn(41.2, 52.2, -14, 14, 16.8), 'wpn', 'Hangar ordnance and the pilots’ ready room', { key: 1 });
  D.room(boxIn(52.4, 69.6, 10.7, 17, 16.8), 'bay', 'Fighter maintenance bay', { key: 1 }); D.room(boxIn(52.4, 69.6, -17, -10.7, 16.8), 'store', 'Hangar stores and fuel', { key: 1 });
  D.room(boxIn(69.8, 76, 1.3, 14, 16.8), 'cmd', 'Hangar launch control', { key: 1 });
  D.room(LIFT1, 'lift', 'Lift 1 (lowest stop)', { tag: 'L1' }); D.corr2(box(69.8, 75.2, -1.2, 1.2)); D.corr2(box(72.6, 75.2, -4.7, -1.2));
  D.room(boxIn(69.8, 76, -14, -4.9, 16.8), 'wc', 'Restrooms by Lift 1', { tag: 'WC' });
  // outside the ring, from the bow round to starboard and back by port
  const band = (a0, a1, cat, name, o = {}) => D.room(arc(r6, a0, a1).concat(arc(19.1, a1, a0)), cat, name, o);
  band(158, 202, 'wpn', 'Torpedo loading: the magazine hoist and warhead store', { key: 1, big: 'TORPEDO LOADING' });
  band(136, 158, 'sci', 'Lower sensor array room', { key: 1 });
  band(100, 136, 'green', 'Hydroponics: food and air (two bays)', { key: 1, big: 'HYDROPONICS' });
  band(94.5, 100, 'wc', 'Restrooms', { tag: 'WC' }); band(78, 85.5, 'refuse', 'Refuse chute room', { tag: 'R' });
  band(56, 78, 'green', 'Hydroponics seed lab and food stores', { key: 1 });
  band(3, 56, 'refuse', 'Reclamation plant: refuse becomes replicator stock', { key: 1, big: 'RECLAMATION' });
  band(202, 224, 'sys', 'Belly air handling and power', { key: 1 });
  band(224, 260, 'sys', 'Life support: the atmosphere plant (scrubbing, oxygen, pressure)', { key: 1, big: 'LIFE SUPPORT' });
  band(260, 265.5, 'wc', 'Restrooms', { tag: 'WC' }); band(274.5, 282, 'sys', 'Damage-control locker', { tag: 'DC' });
  band(282, 304, 'water', 'Water reclamation', { key: 1 });
  band(304, 357, 'store', 'Bulk stores (food, parts, medical) and cargo bay 2', { key: 1, big: 'BULK STORES' });
  for (let a = 15; a < 360; a += 22.5) if (a < 170 || a > 190) D.pods.push(pt(r6(a) - 1.1, a));
  // the engineering hull
  D.corr2(box(93, 112.2, -1.1, 1.1), E); D.corr2(box(110, 124, -9.6, -7.4), E); D.corr2(box(110, 112.2, -7.4, -1.1), E); D.corr2(box(122.4, 124, -7.4, -2.8), E);
  D.room(box(95, 110, 1.2, 14), 'pod', 'Escape pod bay: eight pods, launched down through the keel', { zone: 'eng', key: 1 });
  D.room(box(95, 110, -14, -1.2), 'sys', 'EVA prep: suits and an airlock to the hull', { zone: 'eng', key: 1 });
  D.room(box(112.2, 124, 7.2, 14), 'wc', 'Restrooms and refuse', { zone: 'eng', tag: 'WC' });
  D.room(box(112.2, 124, -14, -9.7), 'sys', 'Damage-control locker', { zone: 'eng', tag: 'DC' });
  D.room(box(124, 129.5, 4.1, 14), 'sys', 'Power distribution (EPS)', { zone: 'eng', tag: 'DC' });
  D.room(box(166.1, 186, -14, 14), 'eng', 'Fusion plant: the ship’s “boilers” (auxiliary power)', { zone: 'eng', key: 1, big: 'FUSION PLANT' });
  D.room(box(186.1, 200, -14, 14), 'eng', 'Impulse engines (lower level)', { zone: 'eng', key: 1, big: 'IMPULSE' });
  D.built = ['Transporter room', 'Lift 2 lobby', 'Lift 2', 'Main engineering'];
  return D;
}

// ---------- Decks 7-9: the engineering hull ----------
function deck7() {
  const D = Deck(7);
  D.room(box(95, 108, -14, 14), 'eng', 'Main deflector: generator, upper level (three decks, 7-9)', { zone: 'eng', key: 1, big: 'DEFLECTOR' });
  D.room(box(108.1, 112, -9, 9), 'cmd', 'Deflector control', { zone: 'eng', key: 1 });
  D.corr2(box(108.1, 124, -11.4, -9.2), E); D.corr2(box(122.4, 124, -9.2, -2.8), E);
  D.room(box(112.2, 124, 9.2, 14), 'sys', 'CIC equipment room', { zone: 'eng', key: 1 });
  D.room(box(124, 129.5, -14, -2.9), 'wc', 'Restrooms, refuse, damage-control locker', { zone: 'eng', tag: 'WC' });
  D.room(box(124, 129.5, 4.1, 14), 'sys', 'EPS power room', { zone: 'eng', tag: 'DC' });
  D.built = ['Combat information center', 'Lift 2 lobby', 'Lift 2', 'Main engineering and warp core', 'Shuttlebay, gallery level'];
  return D;
}
function deck8() {
  const D = Deck(8);
  D.room(box(99, 104, -14, 14), 'eng', 'Main deflector, middle level', { zone: 'eng', key: 1 });
  D.corr2(box(104, 124.6, -1.1, 1.1), E); D.corr2(box(124, 129.5, -4.6, 1.2), E);
  D.corr2(box(129.5, 166, -6.9, -4.6), E); D.corr2(box(129.5, 166, 4.6, 6.9), E); D.corr2(box(129.5, 131.7, -4.6, 4.6), E);
  D.room(box(104, 124.6, 1.2, 14), 'wpn', 'Ventral phaser array: emitter room', { zone: 'eng', key: 1 });
  D.room(box(104, 116, -14, -1.2), 'wpn', 'Phaser capacitor banks', { zone: 'eng', key: 1 });
  D.room(box(116, 124, -14, -1.2), 'wc', 'Restrooms, refuse, damage-control locker', { zone: 'eng', tag: 'WC' });
  D.room(LIFT2, 'lift', 'Lift 2', { zone: 'eng', tag: 'L2' });
  D.room(box(124, 129.5, -14, -4.7), 'sys', 'Damage-control locker', { zone: 'eng', tag: 'DC' }); D.room(box(124, 129.5, 4.1, 14), 'sys', 'Power distribution (EPS)', { zone: 'eng', tag: 'DC' });
  D.room(box(131.7, 166, -4.5, 4.5), 'eng', 'Warp core shaft, lower: core access gallery', { zone: 'eng', key: 1 });
  D.room(box(129.5, 147, -14, -6.9), 'eng', 'Matter injection: deuterium feed', { zone: 'eng', key: 1, win: true });
  D.room(box(129.5, 147, 6.9, 14), 'eng', 'Antimatter injection', { zone: 'eng', key: 1, win: true });
  D.room(box(147.1, 166, -14, -6.9), 'eng', 'Nacelle field control, port', { zone: 'eng', key: 1, win: true });
  D.room(box(147.1, 166, 6.9, 14), 'eng', 'Nacelle field control, starboard', { zone: 'eng', key: 1, win: true });
  D.built = ['Shuttlebay'];
  return D;
}
function deck9() {
  const D = Deck(9);
  D.room(box(102, 110, -14, 14), 'eng', 'Main deflector, base: field emitters', { zone: 'eng', key: 1 });
  D.corr2(box(110, 124.6, -1.1, 1.1), E); D.corr2(box(124, 129.5, -4.6, 1.2), E); D.corr2(box(129.5, 192, -5.2, -3.0), E);
  D.room(box(110, 124, 1.2, 14), 'wpn', 'Brig: six cells and a guard post', { zone: 'eng', key: 1, big: 'BRIG' });
  D.room(box(110, 117, -14, -1.2), 'wpn', 'Security processing: prisoners come and go by the docking collar without crossing the ship', { zone: 'eng', key: 1 });
  D.room(box(117.1, 124, -14, -1.2), 'sys', 'Keel access: the ladder down to Deck 10 and the ventral docking collar', { zone: 'eng', key: 1 });
  D.room(LIFT2, 'lift', 'Lift 2 (lowest stop)', { zone: 'eng', tag: 'L2' });
  D.room(box(124, 129.5, -14, -4.7), 'wc', 'Restrooms, refuse, damage-control locker', { zone: 'eng', tag: 'WC' });
  D.room(box(124, 129.5, 4.1, 14), 'sys', 'Power distribution (EPS)', { zone: 'eng', tag: 'DC' });
  D.room(box(129.5, 140, -2.9, 14), 'eng', 'Deuterium tanks', { zone: 'eng', key: 1 });
  D.room(box(140, 152, -2.9, 14), 'eng', 'Warp core base: where the antimatter feed enters the core', { zone: 'eng', key: 1 });
  D.room(box(152, 174, -2.9, 14), 'wpn', 'Antimatter storage pods (ejection chutes through the keel crawlway)', { zone: 'eng', key: 1, big: 'ANTIMATTER' });
  D.room(box(174, 192, -2.9, 14), 'bay', 'Shuttle maintenance (a cargo lift up to the bay floor)', { zone: 'eng', key: 1, win: true });
  D.room(box(129.5, 192, -14, -5.3), 'jt', 'Jefferies trunk: conduits and the crawlway along the keel', { zone: 'eng', tag: 'JT' });
  return D;
}

// ---------- drawing ----------
function draw(D, view) {
  const n = D.n, Ol = D.O, F = G.shipFloorPlan(n), { m0, m1, w: wmax, width } = view, s = width / (m1 - m0), top = 52;
  const X = (m) => (m - m0) * s, Y = (x) => top + (wmax - x) * s, Ht = Y(-wmax) + 10;
  const P = (q) => 'M' + q.map(([m, x]) => X(m).toFixed(1) + ' ' + Y(x).toFixed(1)).join(' L') + ' Z';
  const id = 'g' + n + view.tag, inView = (c) => { const b = bb(c.poly); return b[1] > m0 && b[0] < m1; };
  const engBox = n <= 5 ? box(MX + 2.2, 205, -60, 60) : box(91.5, 205, -40, 40);
  let g = `<defs><clipPath id="${id}r">${Ol.poly.room.map((q) => `<path d="${P(q)}"/>`).join('')}</clipPath>`
    + `<clipPath id="${id}s"><path clip-rule="evenodd" d="${P(box(-10, 210, -80, 80))} ${P(engBox)}"/></clipPath><clipPath id="${id}e"><path d="${P(engBox)}"/></clipPath>`
    + `<pattern id="${id}h" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="#120d12"/><line x1="0" y1="0" x2="0" y2="6" stroke="#2B2229" stroke-width="2.4"/></pattern></defs>`;
  const PL = G.shipPlan(X, (z) => Y(-z));
  g += `<path d="${PL.hull}" fill="none" stroke="#9A8678" stroke-width="1" stroke-dasharray="3 4" opacity=".5"/>`;
  g += Ol.poly.floor.map((q) => `<path d="${P(q)}" fill="url(#${id}h)" stroke="#9A8678" stroke-width="1"/>`).join('');
  g += Ol.poly.room.map((q) => `<path d="${P(q)}" fill="#1d161c"/>`).join('');
  const sw = Math.max(1.2, s * 0.14).toFixed(1);
  for (const z of ['saucer', 'eng']) {
    g += `<g clip-path="url(#${id}r)"><g clip-path="url(#${id}${z === 'eng' ? 'e' : 's'})">`;
    g += D.cells.filter((c) => (c.zone === z || c.free) && c.poly.length > 2).map((c) => `<path d="${P(c.poly)}" fill="${CAT[c.cat]}" fill-opacity="${c.cat === 'lift' ? 0.95 : 0.72}" stroke="#000" stroke-width="${sw}"/>`).join('');
    g += D.corr.filter((c) => (c.zone === z || (c.free && z === 'saucer')) && c.poly.length > 2).map((c) => `<path d="${P(c.poly)}" fill="#F5E6CF" fill-opacity=".45"/>`).join('');
    g += `</g></g>`;
  }
  // built rooms kept as they are: drawn solid with a cream outline
  if (F) g += F.spaces.filter((sp) => D.built && D.built.some((b) => sp.n.startsWith(b))).map((sp) => `<path d="${P(sp.poly)}" fill="${sp.t === 'c' ? '#F5E6CF' : sp.t === 'lift' ? '#F5E6CF' : sp.k === 'e' ? CAT.eng : sp.k === 'x' ? CAT.wpn : sp.k === 'l' ? CAT.rec : sp.k === 's' ? CAT.sys : CAT.pub}" fill-opacity="${sp.t === 'c' ? 0.6 : 0.95}" stroke="#F5E6CF" stroke-width="${Math.max(1.4, s * 0.16).toFixed(1)}"/>`).join('');
  { const L = G.shipEngineeringLayout(n); if (L) { g += L.holes.map((h) => `<path d="${P(h)}" fill="#000" fill-opacity=".7"/>`).join(''); g += `<circle cx="${X(L.core.c[0])}" cy="${Y(L.core.c[1])}" r="${L.core.r * s}" fill="#8ECFD0"/>`; } }
  if (n >= 8) g += `<circle cx="${X(146)}" cy="${Y(0)}" r="${1.7 * s}" fill="#8ECFD0"/>`;
  // windows: the hull side of every windowed room, ice blue (Deck 5's sit in bays above a window seat: dashed)
  const segs = [];
  // engineering-hull rooms: along the outline on their side, where the hull is steep enough for windows
  D.cells.filter((c) => c.win && c.zone === 'eng' && inView(c)).forEach((c) => { const b = bb(c.poly), sd = Math.sign(centroid(c.poly)[1]) || 1, q = [];
    for (let m = b[0]; m <= b[1] + 1e-6; m += 0.5) { const ok = Ol.win.some(([a, z]) => m >= a && m <= z) && Ol.at(m, 2) > 0.5 && Ol.at(m, 2) <= Math.max(Math.abs(b[2]), Math.abs(b[3])) + 0.2;
      if (ok) q.push([m, sd * Ol.at(m, 2)]); else { if (q.length > 1) segs.push(q.splice(0)); else q.length = 0; } } if (q.length > 1) segs.push(q); });
  D.cells.filter((c) => c.win && c.zone !== 'eng' && inView(c)).forEach((c) => { const run = []; c.poly.forEach(([m, x]) => { const k = Math.abs(x) > 0 ? Math.abs(x) : 0, h = Ol.at(Math.max(0, Math.min(200, m)), 2), ok = Math.abs(k - h) < 0.8 || (c.zone === 'saucer' && Math.hypot(m - C0[0], x) > ringR(Math.atan2(x, m - C0[0]) / RAD) + 3);
    if (ok && (c.zone !== 'eng' || Math.abs(x) > 3)) run.push([m, x]); else { if (run.length > 1) segs.push(run.splice(0)); else run.length = 0; } }); if (run.length > 1) segs.push(run); });
  g += segs.map((q) => `<path d="M${q.map(([m, x]) => X(m).toFixed(1) + ' ' + Y(x).toFixed(1)).join(' L')}" fill="none" stroke="#8ECFD0" stroke-width="${Math.max(2.5, s * 0.55).toFixed(1)}" stroke-linecap="round"${n === 5 ? ` stroke-dasharray="${(s * 1.2).toFixed(1)} ${(s * 0.5).toFixed(1)}"` : ''}/>`).join('');
  g += D.pods.filter(([m]) => m > m0 && m < m1).map(([m, x]) => `<rect x="${(X(m) - s * 0.55).toFixed(1)}" y="${(Y(x) - s * 0.55).toFixed(1)}" width="${(s * 1.1).toFixed(1)}" height="${(s * 1.1).toFixed(1)}" fill="#F5E6CF" stroke="#000" stroke-width="1"/>`).join('');
  // names: big labels, short tags, numbers (keyed below the picture)
  const txt = (m, x, t, size, fill = '#F5E6CF') => { const fs = (size * s).toFixed(1); return `<text x="${X(m).toFixed(1)}" y="${(Y(x) + size * s * 0.35).toFixed(1)}" font-size="${fs}" text-anchor="middle" fill="${fill}" stroke="#000" stroke-width="${(size * s * 0.2).toFixed(1)}" paint-order="stroke">${t}</text>`; };
  D.cells.filter((c) => inView(c) && c.poly.length > 2).forEach((c) => { const [cm, cx] = centroid(c.poly);
    if (c.big) g += txt(cm, cx, c.big, c.bigSize || (s > 8 ? 1.5 : 1.9));
    else if (c.tag) g += txt(cm, cx, c.tag, c.tag.length > 1 ? 1.0 : 1.2, '#fff');
    if (c.key) { const no = c.no; g += `<circle cx="${X(cm).toFixed(1)}" cy="${(Y(cx) + (c.big ? 1.9 * s : 0)).toFixed(1)}" r="${(1.25 * s).toFixed(1)}" fill="#000" stroke="#F5E6CF" stroke-width="1.2"/>` + txt(cm, cx - (c.big ? 1.9 : 0), String(no), 1.35, '#F5E6CF'); } });
  g += D.labels.filter((l) => l.m > m0 && l.m < m1).map((l) => txt(l.m, l.x, l.t, l.size)).join('');
  g += `<text x="8" y="36" font-size="30" fill="#F5E6CF">DECK ${n}</text><text x="${width - 8}" y="36" font-size="18" text-anchor="end" fill="#9A8678">${view.note || ''}</text>`;
  g += `<text x="8" y="${Ht - 6}" font-size="13" fill="#9A8678">◂ BOW · STARBOARD UP · 10 M</text><line x1="190" y1="${Ht - 10}" x2="${190 + 10 * s}" y2="${Ht - 10}" stroke="#F5E6CF" stroke-width="2"/>`;
  return { svg: g, w: width, h: Ht };
}
function write(name, part) { fs.writeFileSync(path.join(out, name + '.svg'), `<svg xmlns="http://www.w3.org/2000/svg" width="${part.w}" height="${part.h}" viewBox="0 0 ${part.w} ${part.h}" font-family="Antonio, 'Arial Narrow', sans-serif" font-weight="600"><rect width="${part.w}" height="${part.h}" fill="#000"/>${part.svg}</svg>`); }

const decks = { 4: deck4(), 5: deck5(), 6: deck6(), 7: deck7(), 8: deck8(), 9: deck9() }, keys = {};
for (const [n, D] of Object.entries(decks)) {
  if (+n <= 5) clipSaucer(D);
  // engineering-hull rooms drawn as boxes wider than the hull: cut them to the widest the outline gets over their length
  D.cells.filter((c) => c.zone === 'eng').forEach((c) => { const b = bb(c.poly); let h = 0; for (let m = Math.max(0, b[0]); m <= Math.min(200, b[1]); m += 0.5) h = Math.max(h, D.O.at(m, 2));
    c.poly = clipHalf(clipHalf(c.poly, ([, x]) => h - x), ([, x]) => x + h); });
  // number the keyed rooms: saucer first (from the bow round to starboard, then port), then the engineering hull fore to aft
  const ks = D.cells.filter((c) => c.key && c.poly.length > 2).map((c) => { const [m, x] = centroid(c.poly); return { c, m, x, a: c.zone === 'eng' ? 1000 + m : ((Math.atan2(x, m - 58) / RAD + 540 - 180) % 360) }; }).sort((p, q) => p.a - q.a);
  ks.forEach((k, i) => { k.c.no = i + 1; });
  // the repeated rooms, counted
  const count = (f) => D.cells.filter((c) => f(c) && c.poly.length > 2 && area(c.poly) > 4).length;
  keys[n] = { rooms: ks.map((k) => [k.c.no, k.c.name]), tags: {}, counts: { cabins: count((c) => c.tag === 'C'), quads: count((c) => c.tag === 'Q'), marineQuads: count((c) => c.tag === 'M'), guests: count((c) => c.tag === 'G'), washrooms: count((c) => c.tag === 'W'), restrooms: count((c) => c.tag === 'WC'), pods: D.pods.length } };
}
const V = { saucer: { m0: 0, m1: 104, w: 52, width: 1080, tag: 'S' }, eng: { m0: 92, m1: 202, w: 16, width: 1080, tag: 'E' }, eng6: { m0: 24, m1: 202, w: 31, width: 1080, tag: 'B' } };
write('draft-deck4-saucer', draw(decks[4], Object.assign({ note: 'THE CREW’S DECK · SAUCER' }, V.saucer)));
write('draft-deck4-eng', draw(decks[4], Object.assign({ note: 'ENGINEERING HULL' }, V.eng)));
write('draft-deck5-saucer', draw(decks[5], Object.assign({ note: 'BERTHING AND THE MARINES · SAUCER' }, V.saucer)));
write('draft-deck5-eng', draw(decks[5], Object.assign({ note: 'ENGINEERING HULL' }, V.eng)));
write('draft-deck6', draw(decks[6], Object.assign({ note: 'BELLY AND ENGINEERING HULL' }, V.eng6)));
for (const n of [7, 8, 9]) write('draft-deck' + n, draw(decks[n], Object.assign({ note: 'ENGINEERING HULL' }, V.eng)));
fs.writeFileSync(path.join(out, 'keys.json'), JSON.stringify(keys, null, 1));
console.log(Object.entries(keys).map(([n, k]) => `D${n}: ${k.rooms.length} numbered, ${JSON.stringify(k.counts)}`).join('\n'));
