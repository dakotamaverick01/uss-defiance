// USS Santa Fe · crewlive.js
// Crew stage 3 (Dec 1): the ship's company drawn from the ledger (crewsim.js). The ledger runs all 200 people as plain
// bookkeeping; this file draws only the people near you on the deck you're on: walkers on the corridors (keeping to the
// right, fading through doors and into lifts), the watch on the bridge at their stations, and people inside the standard
// (kit) rooms that are being drawn: asleep in their bunks, at the desk, or standing about. Hero rooms keep their static
// crews this pass. Everyone is one of four instanced meshes (stand, sit, walk, lie) kept in `scene`, not under a deck's
// root (and marked keep, so lift.js doesn't sweep them into Deck 1's group), so the memory fix (decks.js deckEvict) never frees them; the walk swing and the fade run on the graphics card.
// The ledger is built off the critical path: the corridor graphs of Decks 3-9 are worked out in a worker (or a deck per
// idle moment here), then the six-hour warm-up runs a few milliseconds a frame; until then nobody is drawn and the
// ship's clock (core.js shipDate) is the real one.
'use strict';

const CREWLIVE = { S: null, state: 'idle', frames: 0, shown: 0, counts: { stand: 0, sit: 0, walk: 0, lie: 0 }, err: null, graphMs: 0, warmMs: 0, how: '' };
window.CREWLIVE = CREWLIVE;
const CL_MAX = 48, CL_NEAR = 40, CL_POSES = ['stand', 'sit', 'walk', 'lie'];
const CL = { occ: {}, mesh: {}, phase: new Map(), spot: new Map(), alert: null, last: 0, t0: 0, doors: {}, col: new Map() };
const CL_W = (p) => [p[1], p[0] - 64]; // plan [m, x] -> world [x, z]

// ---------- building the ledger ----------
function crewLiveBoot() {
  CREWLIVE.state = 'graph'; const t0 = performance.now(), G = {};
  const done = () => { CREWLIVE.graphMs = Math.round(performance.now() - t0);
    try {
      const map = crewSimMap((d) => G[d] || null);
      CREWLIVE.S = crewSimCreate({ map, warm: 'slice', seed: window.DEFIANCE_CREW_SEED !== undefined ? window.DEFIANCE_CREW_SEED : (Math.random() * 1e9) >>> 0, start: window.DEFIANCE_CREW_START }); // (the checks pin both) CREWLIVE.state = 'warm'; CL.t0 = performance.now();
    } catch (e) { CREWLIVE.state = 'failed'; CREWLIVE.err = String(e); console.warn('crew: ledger failed', e); } };
  // here, a deck per idle moment (100-220 ms each)
  const here = () => { CREWLIVE.how = 'here'; let d = 3; const next = () => { if (d > 9) return done(); try { const g = shipCorridorGraph(d); if (g) G[d] = g; } catch (e) { console.warn('crew: graph', d, e); } d++; (window.requestIdleCallback || setTimeout)(next); }; next(); };
  try {
    const src = 'importScripts(' + JSON.stringify(new URL('js/shipgeo.js', document.baseURI).href) + ');\nconst out = {}; for (let d = 3; d <= 9; d++) { const G = shipCorridorGraph(d); if (G) out[d] = { nodes: G.nodes.map((q) => ({ p: q.p, room: q.room, lift: q.lift, k: q.k })), edges: G.edges }; }\npostMessage(out);';
    const url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' })), w = new Worker(url); let fin = false;
    const end = () => { fin = true; w.terminate(); URL.revokeObjectURL(url); };
    w.onmessage = (e) => { if (fin) return; end(); CREWLIVE.how = 'worker'; Object.assign(G, e.data); done(); };
    w.onerror = (e) => { if (e.preventDefault) e.preventDefault(); if (!fin) { end(); here(); } };
    setTimeout(() => { if (!fin) { end(); here(); } }, 10000);
  } catch (e) { here(); }
}

// ---------- the four meshes ----------
function crewLiveMeshes() {
  const mat = crewLiveMat();
  CL_POSES.forEach((pose) => {
    const g = crewLiveGeo(pose);
    [['iSkin', 3], ['iHair', 3], ['iBand', 3], ['iWalk', 2], ['iFade', 1]].forEach(([k, n]) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(CL_MAX * n), n); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); });
    const m = new THREE.InstancedMesh(g, mat, CL_MAX); m.name = 'crew (' + pose + ')'; m.frustumCulled = false; m.raycast = () => {}; m.count = 0; m.visible = false;
    m.userData.noBatch = true; m.userData.keep = true; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(m); CL.mesh[pose] = m;
  });
}
const _clM = new THREE.Matrix4(), _clQ = new THREE.Quaternion(), _clV = new THREE.Vector3(), _clS = new THREE.Vector3(1, 1, 1), _clUp = new THREE.Vector3(0, 1, 0);
function clColours(p) {
  let c = CL.col.get(p.id); if (c) return c;
  const R = CREWLIVE.S.roster, band = new THREE.Color(R.colours[R.depts[p.r.dept].col]), skin = new THREE.Color().setHex(CREW_SKIN[p.r.skin % CREW_SKIN.length]), hair = new THREE.Color().setHex(CREW_HAIR[p.r.hair % CREW_HAIR.length]);
  c = { band, skin, hair }; CL.col.set(p.id, c); return c;
}

// ---------- where the people near you are ----------
const clHash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
function clShown(deck, wx, wz) { // is the sector at this world point being drawn?
  const S = typeof SHELL !== 'undefined' && SHELL[deck]; if (!S || !S.sec || !S.sec.groups) return true;
  const g = S.sec.groups.get(SECTOR_KEY(wz + 64, wx)); return !g || g.visible;
}
function clDoorOf(deck, room) { // the kit-room door a walker opens
  const D = typeof RK !== 'undefined' && RK.decks[deck]; if (!D) return null;
  let m = CL.doors[deck]; if (!m || m.n !== D.rooms.length) { m = CL.doors[deck] = { n: D.rooms.length, by: new Map(D.rooms.map((R) => [R.s.id, R])) }; }
  return m.by.get(room) || null;
}
// the bridge: seats by post, the standing table and guards, extras standing aft
const CL_SEAT_FWD = 0.15; // seated bridge crew sit this far forward of the seat point, nearer their consoles (Designer, Dec 1)
const CL_BRIDGE_STAND = { table: [{ x: 0, z: 4.75, ry: Math.PI }], guard: [{ x: -3.6, z: 5.75, ry: Math.PI }, { x: -1.6, z: 5.75, ry: Math.PI }] };
const CL_BRIDGE_AFT = [{ x: 2.2, z: 4.4 }, { x: -2.6, z: 4.3 }, { x: 3.2, z: 3.6 }, { x: -3.4, z: 3.5 }, { x: 1.2, z: 5.4 }];
function clBridge(out) {
  const S = CREWLIVE.S, here = S.people.filter((p) => !p.trip && p.room === '1-bridge'), POST = {}; S.roster.posts.forEach((q) => { POST[q.id] = q; });
  const taken = new Map(), extra = []; let ai = 0;
  // the one counted at a post takes its place; anyone else (a relief standing by, a steward) stands aft
  here.sort((a, b) => (a.counted === a.at ? 0 : 1) - (b.counted === b.at ? 0 : 1) || (a.id < b.id ? -1 : 1));
  here.forEach((p) => {
    const q = POST[p.counted || p.at], spot = q && q.room === '1-bridge' ? q.spot : null, n = taken.get(spot) || 0;
    if (spot && BRIDGE_SEATS[spot] && !n) { taken.set(spot, 1); const s = BRIDGE_SEATS[spot];
      if (spot === 'command' && state.sitting) out.push({ p, pose: 'stand', x: 0.8, y: DAIS.h, z: 0.95, ry: Math.PI, obs: true }); // you're in the chair: the officer of the watch stands beside it
      else out.push({ p, pose: 'sit', x: s.x + Math.sin(s.ry) * CL_SEAT_FWD, y: s.y || 0, z: s.z + Math.cos(s.ry) * CL_SEAT_FWD, ry: s.ry }); return; }
    if (spot && CL_BRIDGE_STAND[spot] && n < CL_BRIDGE_STAND[spot].length) { taken.set(spot, n + 1); const s = CL_BRIDGE_STAND[spot][n]; out.push({ p, pose: 'stand', x: s.x, y: 0, z: s.z, ry: s.ry, obs: true }); return; }
    extra.push(p);
  });
  // (Designer, Dec 2: "a bunch of extra staff standing around the rear of the bridge": at most two stand aft; the rest are
  // taken to be waiting in the passage off the bridge)
  extra.slice(0, 2).forEach((p) => { const s = CL_BRIDGE_AFT[ai++ % CL_BRIDGE_AFT.length]; out.push({ p, pose: 'stand', x: s.x, y: 0, z: s.z, ry: Math.atan2(-s.x, -s.z), obs: true }); });
}
// inside a kit room: sleepers in the beds (bunks: lower then upper), one at the desk chair, the rest standing about
function clRoom(R, list, out) {
  const s = R.s; let lay = R.clLay; if (lay === undefined) lay = R.clLay = s.b ? shipRoomLayout(s) : null;
  const beds = []; if (lay) lay.items.forEach((it) => { if (it.k !== 'bed' && it.k !== 'bunk') return; const c = lay.at((it.u0 + it.u1) / 2, (it.v0 + it.v1) / 2), [x, z] = CL_W(c), h = CL_W([c[0] + lay.uy[0], c[1] + lay.uy[1]]);
    const ry = Math.atan2(-(h[0] - x), -(h[1] - z)); beds.push({ x, z, y: 0.53, ry }); if (it.k === 'bunk') beds.push({ x, z, y: 1.59, ry }); });
  const chair = lay && lay.items.find((it) => it.k === 'chair'), desk = lay && lay.items.find((it) => it.k === 'desk');
  list.sort((a, b) => (a.id < b.id ? -1 : 1)); let bi = 0, sat = false;
  list.forEach((p) => {
    const key = R.s.id + '|' + (p.act === 'sleep' ? 's' : 'a'); let sp = CL.spot.get(p.id);
    if (!sp || sp.key !== key) {
      sp = { key, t: elapsed };
      if (p.act === 'sleep' && bi < beds.length) Object.assign(sp, beds[bi++], { pose: 'lie' });
      else if (!sat && chair && desk) { sat = true; const c = CL_W(lay.at((chair.u0 + chair.u1) / 2, (chair.v0 + chair.v1) / 2)), d = CL_W(lay.at((desk.u0 + desk.u1) / 2, (desk.v0 + desk.v1) / 2)); Object.assign(sp, { pose: 'sit', x: c[0], y: 0, z: c[1], ry: Math.atan2(d[0] - c[0], d[1] - c[1]) }); }
      else { const rng = mulberry(clHash(p.id + R.s.id)), b = R.bb, taken = out.filter((o) => o.R === R); let best = null;
        for (let k = 0; k < 40 && !best; k++) { const x = b[0] + 0.4 + rng() * (b[1] - b[0] - 0.8), z = b[2] + 0.4 + rng() * (b[3] - b[2] - 0.8);
          if (!rkInPoly(R.wp, x, z) || Math.hypot(x - R.x, z - R.z) < 1.1 || (R.obs || []).some((o) => Math.hypot(o.x - x, o.z - z) < o.r + 0.4) || taken.some((o) => Math.hypot(o.x - x, o.z - z) < 0.7)) continue;
          best = { x, z }; }
        if (!best) return;
        let tx = (b[0] + b[1]) / 2, tz = (b[2] + b[3]) / 2;
        if (desk) { const dc = CL_W(lay.at((desk.u0 + desk.u1) / 2, (desk.v0 + desk.v1) / 2)); tx = dc[0]; tz = dc[1]; }
        else if (R.wp && R.wp.length) { tx = 0; tz = 0; R.wp.forEach((pt) => { tx += pt[0]; tz += pt[1]; }); tx /= R.wp.length; tz /= R.wp.length; }
        Object.assign(sp, { pose: 'stand', x: best.x, y: 0, z: best.z, ry: Math.atan2(tx - best.x, tz - best.z) + (rng() - 0.5) * 0.9, obs: true }); }
      CL.spot.set(p.id, sp);
    } else if (sp.pose === 'lie') bi++; else if (sp.pose === 'sit') sat = true;
    out.push({ p, R, pose: sp.pose, x: sp.x, y: sp.y, z: sp.z, ry: sp.ry, obs: sp.obs, fade: Math.min(1, (elapsed - sp.t) / 0.5) });
  });
}
// a hero room (crew.js CREW_HERO, from its builder): people take its spots in order (posts first), keep their spot while
// they stay, fade in on arrival; drawn only while the room's group is shown. More people than spots: the rest aren't drawn.
const _clW = new THREE.Vector3();
function clVis(o) { for (let q = o; q; q = q.parent) { if (!q.visible) return false; if (q === scene) return true; } return false; }
function clHero(room, list, out, y0) {
  const H = CREW_HERO[room];
  const occ = CL.occ[room] || (CL.occ[room] = new Map()), here = new Set(list.map((p) => p.id));
  for (const id of [...occ.keys()]) if (!here.has(id)) occ.delete(id);
  const used = new Set([...occ.values()].map((a) => a[0] + ':' + a[1]));
  list.sort((a, b) => (a.counted ? 0 : 1) - (b.counted ? 0 : 1) || (a.id < b.id ? -1 : 1));
  for (const p of list) {
    let a = occ.get(p.id);
    if (!a) { // someone on duty here takes a post spot (behind the mess's serving line) where the room has them; nobody else does
      const duty = !!p.counted, posts = H.some((h) => h.spots.some((q) => q.post));
      for (let pass = 0; pass < 2 && !a; pass++) for (let h = 0; h < H.length && !a; h++) { const N = H[h].spots.length, o = N > 20 ? clHash(p.id) % N : 0; for (let j = 0; j < N; j++) { const i = (o + j) % N, sp = H[h].spots[i]; if (posts && (pass ? sp.post && !duty : !!sp.post !== duty)) continue; if (!used.has(h + ':' + i)) { a = [h, i, elapsed]; break; } } } // (on duty: a post spot first, then any) // (a big room: people spread out)
      if (!a) continue; occ.set(p.id, a); used.add(a[0] + ':' + a[1]); }
    const h = H[a[0]], r = typeof h.root === 'function' ? h.root() : h.root; if (!r || !clVis(r)) continue;
    const sp = h.spots[a[1]]; r.getWorldPosition(_clW);
    out.push({ p, R: room, pose: sp.pose, x: sp.x, y: _clW.y - y0 + sp.y, z: sp.z, ry: sp.ry, obs: sp.pose === 'stand', fade: Math.min(1, (elapsed - a[2]) / 0.5) });
  }
}
// a walker: position along the leg (kept right, tapered at doors and lifts), heading, swing, fade
function clWalker(p, out, red) {
  const S = CREWLIVE.S, L = S.leg(p); if (!L) return; const dk = LIFT.deck; if (L.a.d !== dk) return;
  const [ax, az] = CL_W(L.a.p), [bx, bz] = CL_W(L.b.p);
  if (L.lift) { // waiting at the lift door (a lift leg) until the doors take them
    if (L.since >= L.wait) return; const pn = L.k > 0 ? S.map.nodes[p.trip.g[L.k - 1]] : null; let fx = 0, fz = 1;
    if (pn) { const [px, pz] = CL_W(pn.p), l = Math.hypot(ax - px, az - pz); if (l > 0.01) { fx = (ax - px) / l; fz = (az - pz) / l; } }
    out.push({ p, pose: 'stand', x: ax - fx * 0.55, y: 0, z: az - fz * 0.55, ry: Math.atan2(fx, fz), fade: Math.min(1, (L.wait - L.since) / 0.6, L.afterLift ? L.since / 0.5 : 1) }); return; }
  const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz) || 1, fx = dx / len, fz = dz / len, f = L.f, d0 = f * len, d1 = len - d0;
  const ends = (n) => !!(n.room || n.lift), taper = Math.min(1, ends(L.a) ? d0 / 1.5 : 1, ends(L.b) ? d1 / 1.5 : 1), off = 0.45 * Math.max(0, taper);
  const x = ax + dx * f - fz * off, z = az + dz * f + fx * off;
  let fade = 1; if (L.first || L.afterLift) fade = Math.min(fade, L.since / 0.45); if (L.last) fade = Math.min(fade, L.left / 0.45);
  // doors: a kit room's door opens for someone leaving or about to go in
  if (L.first && L.from && L.since < 1.6) { const R = clDoorOf(dk, L.from); if (R) R.door.crewT = elapsed + 0.6; }
  if (L.last && L.to && d1 < 2.2) { const R = clDoorOf(dk, L.to); if (R) R.door.crewT = elapsed + 0.6; }
  const v = len / Math.max(0.1, L.t1 - L.t0); out.push({ p, pose: 'walk', x, y: 0, z, ry: Math.atan2(fx, fz), walkV: v, swing: v > 2 ? 0.75 : red ? 0.6 : 0.45, fade: Math.max(0, fade) });
}

// ---------- each frame ----------
function crewLiveFrame(dt) {
  CREWLIVE.frames++;
  if (CREWLIVE.state === 'idle') { if (CREWLIVE.frames > 20 && (typeof BAKE === 'undefined' || !BAKE.ready || CL.baked)) crewLiveBoot(); else if (!CL.waiting && typeof BAKE !== 'undefined' && BAKE.ready) { CL.waiting = true; BAKE.ready.then(() => { CL.baked = true; }, () => { CL.baked = true; }); } return; }
  const S = CREWLIVE.S; if (!S) return;
  if (!S.ready) { S.warmStep(6); if (S.ready) { CREWLIVE.warmMs = Math.round(performance.now() - CL.t0); CREWLIVE.state = 'ready'; } else return; }
  if (!CL.mesh.walk) crewLiveMeshes();
  // the ledger runs on real time (like the ship model), whatever the frame rate
  const now = performance.now(), rdt = CL.last ? Math.min(5, (now - CL.last) / 1000) : 0; CL.last = now; S.step(rdt);
  if (state.alert !== CL.alert) { CL.alert = state.alert; S.setAlert(state.alert); }
  const dk = LIFT.deck, D = typeof DECKS !== 'undefined' && DECKS[dk], root = D && D.root && D.root(), out = [], red = state.alert === 'red';
  CREW_OBS.length = 0;
  if (!LIFT.stub.visible && (!root || root.visible)) {
    for (const p of S.people) if (p.trip) clWalker(p, out, red);
    if (dk === 1) clBridge(out);
    const K = typeof RK !== 'undefined' && RK.decks[dk];
    const by = new Map(), hero = new Map(), HR = typeof CREW_HERO !== 'undefined' ? CREW_HERO : {};
    for (const k in HR) for (const h of HR[k]) if (h.statics.length) { h.statics.forEach((m) => { m.visible = false; if (m.isInstancedMesh) m.count = 0; }); h.statics = []; } // the posed crews give way
    for (const p of S.people) if (!p.trip && p.room) {
      if (HR[p.room]) { const rd = S.roster.rooms[p.room]; if (rd && rd.d === dk) (hero.get(p.room) || hero.set(p.room, []).get(p.room)).push(p); continue; }
      const R = K && clDoorOf(dk, p.room); if (R && R.g && R.g.visible && !RK.hero[R.s.id]) (by.get(R) || by.set(R, []).get(R)).push(p); }
    by.forEach((list, R) => clRoom(R, list, out)); hero.forEach((list, room) => clHero(room, list, out, deckY(dk)));
  }
  // the nearest 40 in drawn sectors
  const cx = camera.position.x, cz = camera.position.z, y0 = deckY(dk);
  const vis = out.filter((o) => o.R || dk <= 2 || clShown(dk, o.x, o.z)); vis.forEach((o) => { o.d = Math.hypot(o.x - cx, o.z - cz); }); vis.sort((a, b) => a.d - b.d); vis.length = Math.min(vis.length, CL_NEAR);
  const n = { stand: 0, sit: 0, walk: 0, lie: 0 };
  for (const o of vis) {
    const m = CL.mesh[o.pose], i = n[o.pose]; if (i >= CL_MAX) continue; n[o.pose]++;
    _clQ.setFromAxisAngle(_clUp, o.ry); _clV.set(o.x, y0 + (o.y || 0), o.z); _clM.compose(_clV, _clQ, _clS); m.setMatrixAt(i, _clM);
    const c = clColours(o.p), g = m.geometry.attributes; g.iSkin.setXYZ(i, c.skin.r, c.skin.g, c.skin.b); g.iHair.setXYZ(i, c.hair.r, c.hair.g, c.hair.b); g.iBand.setXYZ(i, c.band.r, c.band.g, c.band.b);
    let ph = 0, sw = 0;
    if (o.pose === 'walk') { ph = (CL.phase.get(o.p.id) || (clHash(o.p.id) % 628) / 100) + dt * o.walkV / 1.5 * Math.PI * 2; CL.phase.set(o.p.id, ph % (Math.PI * 2)); sw = o.swing; }
    else if (o.pose === 'stand' || o.pose === 'sit') { ph = elapsed * 1.15 + (clHash(o.p.id) % 628) / 100; sw = o.pose === 'sit' ? -0.048 : -0.036; }
    g.iWalk.setXY(i, ph, sw); g.iFade.setX(i, o.fade === undefined ? 1 : Math.max(0, Math.min(1, o.fade)));
    if (o.obs && o.d < 8) CREW_OBS.push({ x: o.x, z: o.z, r: 0.25 });
  }
  CL_POSES.forEach((k) => { const m = CL.mesh[k]; m.count = n[k]; m.visible = n[k] > 0 && !CREWLIVE.hide; if (n[k]) { m.instanceMatrix.needsUpdate = true; const g = m.geometry.attributes; ['iSkin', 'iHair', 'iBand', 'iWalk', 'iFade'].forEach((a) => { g[a].needsUpdate = true; }); } });
  CREWLIVE.counts = n; CREWLIVE.shown = vis.length; CREWLIVE.out = out.length; CREWLIVE.vis = vis;
  crewLookFrame(dt);
}

// ---------- crew stage 4: look at someone (Dec 1) ----------
// Aim the centre of the screen at a crew member within 8 m (not through a wall): a small card above the aim shows their
// name, rank, job, quarters and what they're doing now. Checked five times a second; the same on phone and desktop.
const CL_LOOK = { el: null, t: 0, id: '', ray: new THREE.Raycaster(), v: new THREE.Vector3() };
function crewLookUI() {
  const css = document.createElement('style');
  css.textContent = `#crewtag{position:fixed;left:50%;top:50%;transform:translate(-50%,calc(-100% - 26px));z-index:3;pointer-events:none;background:var(--glass,rgba(12,10,9,.82));border:1px solid rgba(232,160,106,.5);border-left:6px solid var(--dc,#E8A06A);padding:7px 11px;max-width:min(78vw,340px);font:13px/1.35 system-ui,sans-serif;color:#F5E6CF}
#crewtag b{display:block;font:600 16px Antonio,'Arial Narrow',sans-serif;letter-spacing:.05em;color:#F2C88F}#crewtag i{font-style:normal;color:#D9B07E}`;
  document.head.appendChild(css); const el = document.createElement('div'); el.id = 'crewtag'; el.hidden = true; document.body.appendChild(el); CL_LOOK.el = el;
}
// the person under the aim: each figure as a few spheres (head, chest, legs; lying: along the bed)
function crewLookAt() {
  if (!CREWLIVE.vis || !CREWLIVE.vis.length) return null;
  const R = CL_LOOK.ray; R.setFromCamera({ x: 0, y: 0 }, camera); const o = R.ray.origin, d = R.ray.direction, y0 = deckY(LIFT.deck);
  let best = null, bt = 8;
  const hit = (cx, cy, cz, r) => { const ox = cx - o.x, oy = cy - o.y, oz = cz - o.z, t = ox * d.x + oy * d.y + oz * d.z; if (t < 0.2 || t > bt) return -1;
    const px = ox - d.x * t, py = oy - d.y * t, pz = oz - d.z * t; return px * px + py * py + pz * pz < r * r ? t : -1; };
  for (const f of CREWLIVE.vis) { if (f.fade !== undefined && f.fade < 0.5) continue; const by = y0 + (f.y || 0);
    const pts = f.pose === 'lie' ? [[0, 0.25, -0.6], [0, 0.25, 0], [0, 0.25, 0.6]] : f.pose === 'sit' ? [[0, 1.2, 0], [0, 0.85, 0], [0, 0.5, 0.25]] : [[0, 1.6, 0], [0, 1.15, 0], [0, 0.6, 0]];
    const c = Math.cos(f.ry), s = Math.sin(f.ry);
    for (const [lx, ly, lz] of pts) { const t = hit(f.x + lx * c + lz * s, by + ly, f.z - lx * s + lz * c, 0.3); if (t > 0 && t < bt) { bt = t; best = f; } } }
  if (!best) return null;
  const wall = R.intersectObjects(OCCLUDERS, false).filter((h) => shown(h.object)); if (wall.length && wall[0].distance < bt) return null;
  return best;
}
function crewLookFrame(dt) {
  if (!CL_LOOK.el) crewLookUI(); if ((CL_LOOK.t -= dt) > 0) return; CL_LOOK.t = 0.2;
  const S = CREWLIVE.S, f = S && S.ready && $('intro').hidden && !state.open && !(typeof NAV !== 'undefined' && NAV.el && !NAV.el.hidden) ? crewLookAt() : null;
  if (!f) { if (!CL_LOOK.el.hidden) CL_LOOK.el.hidden = true; CL_LOOK.id = ''; return; }
  const p = f.p, r = p.r, rk = S.roster.ranks[r.rank], q = S.roster.rooms[r.quarters], esc = (x) => String(x).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const html = `<b>${esc(r.name)}</b>${esc(rk ? rk[0] : r.rank)} · ${esc(r.job)}<br><i>Quarters</i> ${esc(q ? q.n + ' · Deck ' + q.d : r.quarters)}<br><i>Now</i> ${esc(S.doing(p))}`;
  if (CL_LOOK.id !== p.id || CL_LOOK.el.innerHTML !== html) { CL_LOOK.el.innerHTML = html; CL_LOOK.id = p.id; CL_LOOK.el.style.setProperty('--dc', S.roster.colours[S.roster.depts[r.dept].col]); }
  CL_LOOK.el.hidden = false;
}
