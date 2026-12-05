// USS Santa Fe · nav.js
// The navigator (corridor pass part 3, Nov 29; Designer: "navigating around the ship is a challenge right now ... make them
// interactive and more functional"). Every corridor wall display and map panel is a terminal (corrkit.js gives each a
// hit area, station 'nav'): walk up, tap or press E, and a full-screen deck map opens with you and the way you face. Pick a
// lift or a room on any planned deck (3-9): the route is worked out along the corridor graph (shipCorridorGraph), drawn on
// the map with its turns written out, and "Guide me" lays a lit trail of chevrons on the floor that runs toward it. A room
// on another deck routes you to the best lift that serves both decks, and the trail picks up again when you step out on
// the other deck. Walk well off the trail and it re-routes; reach the door and it clears.
// Files share one global scope and load in order (see index.html).
'use strict';

const NAV = { el: null, deck: null, cat: 'lifts', q: '', sel: null, plan: null, legs: null, li: 0, guide: null, guideKey: '', lastCheck: 0, pending: null };

// ---------- the corridors as a graph you can route along ----------
const NAVG = {};
function navGraph(n) {
  if (NAVG[n]) return NAVG[n]; const F = typeof shipFloorPlan === 'function' && SHIPGEO.plans && SHIPGEO.plans[n] ? shipFloorPlan(n) : null; if (!F) return null;
  const G = shipCorridorGraph(n), pcs = F.corr.pieces, [cm, cx] = F.P.c, W = (p) => [p[1], p[0] - 64];
  const inPl = (Q, m, x) => { let c = false; for (let i = 0, j = Q.length - 1; i < Q.length; j = i++) { const A = Q[i], B = Q[j]; if ((A[1] > x) !== (B[1] > x) && m < (B[0] - A[0]) * (x - A[1]) / (B[1] - A[1]) + A[0]) c = !c; } return c; };
  const inQ = (q, m, x) => { const bb = q.bb; if (m < bb[0] - 0.01 || m > bb[1] + 0.01 || x < bb[2] - 0.01 || x > bb[3] + 0.01) return false; if (q.ring) { const r = Math.hypot(m - cm, x - cx); return r >= q.ring[0] && r <= q.ring[1]; } return inPl(q.poly, m, x); };
  // a plan point's place along a piece's centreline: { t (m along it), d (m off it) }
  const proj = (q, p) => { const L = q.line; let best = { t: 0, d: 1e9 }; for (let i = 0; i + 1 < L.length; i++) { const a = L[i], b = L[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1e-9;
      const u = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / l2)), d = Math.hypot(p[0] - a[0] - dx * u, p[1] - a[1] - dz * u); if (d < best.d) best = { t: q.cum[i] + u * Math.sqrt(l2), d }; } return best; };
  const on = pcs.map(() => []); G.nodes.forEach((nd, i) => { if (nd.k === 'door') return; pcs.forEach((q, j) => { if (!q.line) return; const r = proj(q, nd.p); if (r.d < 0.4) on[j].push([r.t, i]); }); });
  on.forEach((L) => L.sort((a, b) => a[0] - b[0]));
  const adj = G.nodes.map(() => []); G.edges.forEach(([a, b, L]) => { adj[a].push([b, L]); adj[b].push([a, L]); });
  const deg = G.nodes.map((nd, i) => adj[i].filter(([v]) => G.nodes[v].k !== 'door').length);
  return (NAVG[n] = { n, F, G, pcs, on, adj, deg, W, inQ, proj });
}
// points (plan) along a piece's centreline from t0 to t1, every half metre (a closed one the shorter way round)
function navSub(q, t0, t1) {
  const L = q.line, c = q.cum, len = q.len, closed = !!q.closed; let d = t1 - t0; if (closed) { if (d > len / 2) d -= len; if (d < -len / 2) d += len; }
  const at = (t) => { if (closed) t = ((t % len) + len) % len; t = Math.max(0, Math.min(len, t)); let i = 0; while (i < L.length - 2 && c[i + 1] < t) i++; const f = (t - c[i]) / ((c[i + 1] - c[i]) || 1);
    return [L[i][0] + (L[i + 1][0] - L[i][0]) * f, L[i][1] + (L[i + 1][1] - L[i][1]) * f]; };
  const N = Math.max(1, Math.ceil(Math.abs(d) / 0.5)), o = []; for (let k = 0; k <= N; k++) o.push(at(t0 + d * k / N)); return o;
}
// a route on deck n from a world point to a node: { pts (world), len, nodes }
function navPath(n, fromW, to) {
  const N = navGraph(n); if (!N) return null; const { G, pcs, on, adj, W, inQ, proj } = N, from = [fromW[1] + 64, fromW[0]];
  // where you are: the corridor piece you stand in (else the nearest), your place on its line, the nodes either side
  let best = null; pcs.forEach((q, j) => { if (!q.line || !on[j].length) return; const r = proj(q, from), sc = r.d + (inQ(q, from[0], from[1]) ? 0 : 6); if (!best || sc < best.sc) best = { j, r, sc }; });
  if (!best) return null; const q0 = pcs[best.j], t = best.r.t, L0 = on[best.j], D = new Float64Array(G.nodes.length).fill(1e9), prev = new Int32Array(G.nodes.length).fill(-1), done = new Uint8Array(G.nodes.length);
  const gap = (a) => { let d = Math.abs(a - t); if (q0.closed) d = Math.min(d, q0.len - d); return d; };
  let lo = null, hi = null; L0.forEach((e) => { if (e[0] <= t && (!lo || e[0] > lo[0])) lo = e; if (e[0] >= t && (!hi || e[0] < hi[0])) hi = e; });
  if (q0.closed) { if (!lo) lo = L0[L0.length - 1]; if (!hi) hi = L0[0]; }
  [lo, hi].forEach((e) => { if (e && gap(e[0]) < D[e[1]]) D[e[1]] = gap(e[0]); });
  for (;;) { let u = -1, bd = 1e9; for (let i = 0; i < D.length; i++) if (!done[i] && D[i] < bd) { bd = D[i]; u = i; } if (u < 0 || u === to) break; done[u] = 1;
    if (G.nodes[u].k === 'door') continue; adj[u].forEach(([v, Lv]) => { if (D[u] + Lv < D[v]) { D[v] = D[u] + Lv; prev[v] = u; } }); }
  if (D[to] >= 1e9) return null;
  const nodes = []; for (let v = to; v >= 0; v = prev[v]) nodes.unshift(v);
  // the line through it: you, your corridor's centreline to the first node, then each edge along its corridor
  const pts = [], tS = L0.find((e) => e[1] === nodes[0]);
  navSub(q0, t, tS ? tS[0] : t).forEach((p) => pts.push(p));
  for (let k = 0; k + 1 < nodes.length; k++) { const a = nodes[k], b = nodes[k + 1], A = G.nodes[a], B = G.nodes[b];
    let seg = null; if (A.k !== 'door' && B.k !== 'door') { let bestL = 1e9; on.forEach((Lq, j) => { const ea = Lq.find((e) => e[1] === a), eb = Lq.find((e) => e[1] === b); if (!ea || !eb) return;
      const s = navSub(pcs[j], ea[0], eb[0]), l = s.reduce((acc, p, i) => i ? acc + Math.hypot(p[0] - s[i - 1][0], p[1] - s[i - 1][1]) : 0, 0); if (l < bestL) { bestL = l; seg = s; } }); } // (the edge along the corridor it runs down)
    (seg || [A.p, B.p]).forEach((p) => pts.push(p)); }
  const w = pts.map(W).filter((p, i, a) => !i || Math.hypot(p[0] - a[i - 1][0], p[1] - a[i - 1][1]) > 0.05); w.unshift(fromW.slice());
  let len = 0; for (let i = 1; i < w.length; i++) len += Math.hypot(w[i][0] - w[i - 1][0], w[i][1] - w[i - 1][1]);
  return { pts: w, len, nodes, n };
}
// the turns along a route: [{ s (m along), kind: 'left' | 'right' }], at corridor junctions where it bends
function navTurns(r) {
  const N = navGraph(r.n), s = [0]; for (let i = 1; i < r.pts.length; i++) s.push(s[i - 1] + Math.hypot(r.pts[i][0] - r.pts[i - 1][0], r.pts[i][1] - r.pts[i - 1][1]));
  const at = (d) => { d = Math.max(0, Math.min(s[s.length - 1], d)); let i = 0; while (i < s.length - 2 && s[i + 1] < d) i++; const f = (d - s[i]) / ((s[i + 1] - s[i]) || 1); return [r.pts[i][0] + (r.pts[i + 1][0] - r.pts[i][0]) * f, r.pts[i][1] + (r.pts[i + 1][1] - r.pts[i][1]) * f]; };
  const out = []; r.nodes.forEach((v) => { if (N.G.nodes[v].k === 'door' || N.deg[v] < 3) return; const p = N.W(N.G.nodes[v].p); let k = 0, bd = 1e9; r.pts.forEach((q, i) => { const d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (d < bd) { bd = d; k = i; } });
    const a = at(s[k] - 2), b = at(s[k]), c = at(s[k] + 2), fi = [b[0] - a[0], b[1] - a[1]], fo = [c[0] - b[0], c[1] - b[1]], li = Math.hypot(...fi) || 1, lo = Math.hypot(...fo) || 1;
    const cr = (fi[0] * fo[1] - fi[1] * fo[0]) / li / lo, dt = (fi[0] * fo[0] + fi[1] * fo[1]) / li / lo; if (dt < 0.75 && s[k] > 1) out.push({ s: s[k], kind: cr > 0 ? 'right' : 'left' }); });
  return { turns: out, len: s[s.length - 1] };
}
// the destinations on a deck: its lifts (those that open on it) and its rooms
function navTargets(n) {
  const N = navGraph(n); if (!N) return []; const out = [];
  N.G.nodes.forEach((nd, i) => { if (nd.k !== 'door') return; const sp = N.F.spaces.find((q) => (q.id || q.n) === nd.room); if (!sp) return;
    if (nd.lift) { const no = +(String(sp.id || '').match(/L(\d)$/) || [0, 0])[1]; if (no && SHAFTS[no] && SHAFTS[no].open.includes(n)) out.push({ n, node: i, name: 'Lift ' + no, kind: 'lift', lift: no }); return; }
    const num = sp.id && /-[A-Z]+\d+$/.test(sp.id) ? ' ' + sp.id.split('-')[1] : ''; out.push({ n, node: i, name: sp.n + num, kind: sp.type === 'hero' ? 'main' : 'room' }); });
  return out.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
}
// the plan to a destination: one leg on this deck, or two by way of a lift. From a deck with no corridor plan (the bridge,
// Deck 2) the first leg is just a lift ride ("Take Lift 1 to Deck 4"; liftOnly, no trail) and the plan goes on from that
// lift's landing; each extra leg costs 60 m, so the fewest rides win.
function navPlanFrom(cur, me, tg) {
  if (tg.n === cur) { const r = navPath(cur, me, tg.node); return r ? [{ n: cur, to: tg.node, name: tg.name, r }] : null; }
  let best = null;
  Object.values(SHAFTS).forEach((S) => { if (!S.open.includes(cur) || !S.open.includes(tg.n)) return;
    const A = navGraph(cur), B = navGraph(tg.n); if (!A || !B) return; const ia = A.G.nodes.findIndex((nd) => nd.lift && nd.room === cur + '-L' + S.n), ib = B.G.nodes.findIndex((nd) => nd.lift && nd.room === tg.n + '-L' + S.n); if (ia < 0 || ib < 0) return;
    const r1 = navPath(cur, me, ia), r2 = navPath(tg.n, B.W(B.G.nodes[ib].p), tg.node); if (!r1 || !r2) return; const c = r1.len + r2.len;
    if (!best || c < best.c) best = { c, legs: [{ n: cur, to: ia, name: S.name, then: `Take ${S.name} to Deck ${tg.n}`, r: r1, lift: S.n }, { n: tg.n, to: tg.node, name: tg.name, r: r2 }] }; });
  return best ? best.legs : null;
}
const navCost = (legs) => legs.reduce((a, L) => a + (L.r ? L.r.len : 0) + 60, 0);
function navPlanTo(tg) {
  const cur = LIFT.deck; if (navGraph(cur)) return navPlanFrom(cur, [player.x, player.z], tg);
  let best = null;
  Object.values(SHAFTS).forEach((S) => { if (!S.open.includes(cur)) return;
    S.open.forEach((m) => { const A = navGraph(m); if (!A || m === cur) return; const ia = A.G.nodes.findIndex((nd) => nd.lift && nd.room === m + '-L' + S.n); if (ia < 0) return;
      const sub = navPlanFrom(m, A.W(A.G.nodes[ia].p), tg); if (!sub) return;
      const legs = [{ n: cur, liftOnly: true, name: S.name, then: `Take ${S.name} to Deck ${m}`, lift: S.n, r: null }, ...sub], c = navCost(legs);
      if (!best || c < best.c) best = { c, legs }; }); });
  return best ? best.legs : null;
}

// ---------- the trail on the floor: chevrons running toward where you're going ----------
const NAV_TRAIL = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  uniforms: { uT: typeof CK_T !== 'undefined' ? CK_T : { value: 0 }, uC: { value: new THREE.Color(0xf2c88f) } },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform float uT; uniform vec3 uC; varying vec2 vUv;
    void main() { float ac = abs(vUv.y - 0.5) * 2.0, ch = fract((vUv.x - (1.0 - ac) * 0.3) * 1.1 - uT * 1.2);
      float a = smoothstep(0.0, 0.06, ch) * (1.0 - smoothstep(0.34, 0.42, ch)), edge = 1.0 - smoothstep(0.8, 1.0, ac);
      gl_FragColor = vec4(uC * (0.75 + 0.6 * a), (0.18 + 0.72 * a) * edge); }` });
function navTrail(r) {
  navTrailClear(); const p = r.pts, P = [], U = [], I = []; let s = 0, wv = 0.26;
  for (let i = 0; i < p.length; i++) { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, nx = -dz / l, nz = dx / l;
    if (i) s += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
    P.push(p[i][0] + nx * wv / 2, 0, p[i][1] + nz * wv / 2, p[i][0] - nx * wv / 2, 0, p[i][1] - nz * wv / 2); U.push(s, 0, s, 1);
    if (i) { const k = i * 2; I.push(k - 2, k - 1, k, k - 1, k + 1, k); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I);
  const m = new THREE.Mesh(g, NAV_TRAIL); m.position.y = deckY(r.n) + 0.03; m.userData.keep = true; m.renderOrder = 2; m.frustumCulled = false; scene.add(m); NAV.guide = { m, n: r.n, r };
}
function navTrailClear() { if (NAV.guide) { scene.remove(NAV.guide.m); NAV.guide.m.geometry.dispose(); NAV.guide = null; } }
function navStop(msg) { navTrailClear(); NAV.legs = null; NAV.li = 0; if (msg) toast(msg, 'Navigation'); }
// each frame (render.js): show the trail on its own deck, outside the lift car; re-route if you wander; arrive
function navFrame() {
  if (!NAV.legs) return; let L = NAV.legs[NAV.li];
  if (L.liftOnly) { navTrailClear(); const nx = NAV.legs[NAV.li + 1]; if (!nx || LIFT.deck !== nx.n || LIFT.inside) return; NAV.li++; L = nx; }
  const here = LIFT.deck === L.n && !LIFT.inside;
  if (NAV.guide) NAV.guide.m.visible = here;
  if (!here) return; const now = performance.now();
  if (!NAV.guide) { const r = L.r && L.r.n === L.n && NAV.li === 0 ? L.r : navPath(L.n, [player.x, player.z], L.to); if (!r) return navStop('No route from here.'); L.r = r; navTrail(r); }
  const end = L.r.pts[L.r.pts.length - 1];
  if (Math.hypot(player.x - end[0], player.z - end[1]) < 1.9) { if (NAV.li < NAV.legs.length - 1) { toast(L.then + '.', 'Navigation'); NAV.li++; navTrailClear(); } else navStop('You have arrived: ' + L.name + '.'); return; }
  if (now - NAV.lastCheck > 1500) { NAV.lastCheck = now; let d = 1e9; L.r.pts.forEach((q) => { d = Math.min(d, Math.hypot(q[0] - player.x, q[1] - player.z)); });
    if (d > 5) { const r = navPath(L.n, [player.x, player.z], L.to); if (r) { L.r = r; navTrail(r); } } }
}

// ---------- the navigator screen ----------
const NAV_PAL = { a: '#E8A06A', b: '#D9B07E', c: '#B693C4', d: '#7E5C8E', e: '#F2C88F', t: '#F5E6CF', dim: '#9A8678', map2: '#8a7598' };
function navBuildUI() {
  const css = document.createElement('style');
  css.textContent = `#nav{position:fixed;inset:0;z-index:45;background:rgba(0,0,0,.94);color:#F5E6CF;font:15px/1.3 system-ui,sans-serif;display:flex;flex-direction:column;padding:12px;box-sizing:border-box}
#nav[hidden]{display:none}#nav .nh{display:flex;align-items:center;gap:10px;margin-bottom:10px}#nav .nh i{flex:none;width:64px;height:30px;background:#E8A06A;border-radius:22px 0 0 0}#nav .nh span{flex:1;min-width:10px;height:14px;background:#D9B07E;border-radius:0 7px 7px 0}
#nav h2{margin:0;min-width:0;overflow:hidden;text-overflow:ellipsis;font:600 22px Antonio,'Arial Narrow',sans-serif;letter-spacing:.06em;color:#E8A06A;white-space:nowrap}#nav .nx{flex:none;min-width:48px;min-height:44px;border:0;border-radius:22px;background:#B693C4;color:#000;font:700 20px system-ui}
#nav .nb{flex:1;display:flex;gap:12px;min-height:0}#nav canvas{flex:1.2;min-width:0;min-height:0;width:100%;height:100%;background:#000;border-radius:14px}#nav .ns{flex:1;display:flex;flex-direction:column;gap:8px;min-width:0;min-height:0}
#nav .row{display:flex;flex-wrap:wrap;gap:6px}#nav button.c{min-height:40px;padding:0 14px;border:0;border-radius:20px;background:#3a2f44;color:#F5E6CF;font:600 15px Antonio,'Arial Narrow',sans-serif;letter-spacing:.04em}#nav button.c.on{background:#E8A06A;color:#000}
#nav input{min-height:40px;border-radius:20px;border:1px solid #5a4638;background:#0d0b0f;color:#F5E6CF;padding:0 14px;font:15px system-ui}#nav .nl{flex:1;overflow:auto;display:flex;flex-direction:column;gap:4px;min-height:80px}
#nav .nl button{text-align:left;min-height:40px;border:0;border-radius:0 20px 20px 0;background:#1d1822;color:#F5E6CF;padding:0 12px;font:15px system-ui;border-left:6px solid #B693C4}#nav .nl button.lift{border-left-color:#E8A06A}#nav .nl button.on{background:#3a2f44}
#nav .nr{background:#141018;border-radius:12px;padding:10px 12px;font-size:14px;min-height:20px}#nav .nr b{color:#F2C88F}#nav .go{min-height:48px;border:0;border-radius:24px;background:#F2C88F;color:#000;font:700 17px Antonio,'Arial Narrow',sans-serif;letter-spacing:.06em}#nav .go:disabled{opacity:.4}
#nav .nl>*{flex:none}
@media (max-width:700px),(orientation:portrait){#nav .nh i{width:34px}#nav h2{font-size:18px}#nav .nb{flex-direction:column;overflow-y:auto;-webkit-overflow-scrolling:touch}#nav canvas{flex:none;height:40vh}#nav.crew canvas{height:24vh}#nav .ns{flex:none}#nav .nl{flex:none;overflow:visible}}`;
  document.head.appendChild(css);
  const el = document.createElement('div'); el.id = 'nav'; el.hidden = true; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Deck map and routes');
  el.innerHTML = `<div class="nh"><i></i><h2 id="nv-t">NAVIGATION</h2><span></span><button class="nx" aria-label="Close">×</button></div>
<div class="nb"><canvas id="nv-map"></canvas><div class="ns"><div class="row" id="nv-decks"></div><div class="row" id="nv-cats"></div><input id="nv-q" placeholder="Find a room" autocomplete="off">
<div class="nl" id="nv-list"></div><div class="nr" id="nv-route">Pick a lift or a room to see the way.</div><div class="row"><button class="go" id="nv-jump" disabled>GO THERE NOW</button><button class="go" id="nv-go" disabled>GUIDE ME</button><button class="c" id="nv-clear">CLEAR ROUTE</button></div></div></div>`;
  document.body.appendChild(el); NAV.el = el;
  el.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.code === 'Escape' || (e.code === 'KeyM' && !/INPUT|TEXTAREA/.test(e.target.tagName))) navClose(); });
  el.querySelector('.nx').addEventListener('click', navClose);
  $('nv-q').addEventListener('input', (e) => { NAV.q = e.target.value.trim().toLowerCase(); navList(); });
  $('nv-go').addEventListener('click', () => { if (!NAV.plan) return; NAV.legs = NAV.plan; NAV.li = 0; navTrailClear(); beep([880, 1320], 0.05, 0.035); navClose();
    toast(NAV.legs[0].liftOnly ? `${NAV.legs[0].then}; the lights pick up when you step out.` : NAV.legs.length > 1 ? `Follow the lights to ${NAV.legs[0].name}, then Deck ${NAV.legs[1].n}.` : `Follow the lights to ${NAV.legs[0].name}.`, 'Navigation'); });
  // straight there (Dec 4): to the chosen room's door or lift lobby, no walk (decknav.js doorSpot / go)
  $('nv-jump').addEventListener('click', () => { const t = NAV.sel, D = window.SANTA_FE_DECKS; if (!t || t.kind === 'crew' || !D) return; const at = D.doorSpot(t.n, t.node);
    NAV.sel = null; NAV.plan = null; navStop(); navClose(); D.go(t.n, at || undefined); });
  $('nv-clear').addEventListener('click', () => { NAV.sel = null; NAV.plan = null; navStop(); navList(); navRouteText(); navDraw(); });
  window.addEventListener('resize', () => { if (!el.hidden) navDraw(); });
}
function navOpen() {
  if (!NAV.el) navBuildUI(); if (typeof unlockLook === 'function') unlockLook(); Object.keys(keys).forEach((k) => { keys[k] = false; });
  NAV.deck = navGraph(LIFT.deck) ? LIFT.deck : 4; NAV.el.hidden = false; beep([880, 1175], 0.05, 0.035);
  $('nv-t').textContent = `DECK ${LIFT.deck} · ${(liftDeck(LIFT.deck) || {}).name || ''}`.toUpperCase();
  navTabs(); navList(); navRouteText(); requestAnimationFrame(navDraw);
}
function navClose() { if (NAV.el) NAV.el.hidden = true; if (typeof lockLook === 'function') lockLook(); }
function navTabs() {
  $('nv-decks').replaceChildren(...[3, 4, 5, 6, 7, 8, 9].map((n) => { const b = document.createElement('button'); b.className = 'c' + (n === NAV.deck ? ' on' : ''); b.textContent = 'DECK ' + n;
    b.addEventListener('click', () => { NAV.deck = n; navTabs(); navList(); navDraw(); }); return b; }));
  $('nv-cats').replaceChildren(...[['lifts', 'LIFTS'], ['main', 'MAIN ROOMS'], ['all', 'ALL ROOMS']].map(([k, t]) => { const b = document.createElement('button'); b.className = 'c' + (k === NAV.cat ? ' on' : ''); b.textContent = t;
    b.addEventListener('click', () => { NAV.cat = k; navTabs(); navList(); }); return b; }));
  NAV.el.classList.toggle('crew', NAV.cat === 'crew'); $('nv-q').placeholder = NAV.cat === 'crew' ? 'Find someone (name, job, rank)' : 'Find a room';
}
function navList() {
  if (NAV.cat === 'crew') return navCrewList();
  const all = navTargets(NAV.deck), q = NAV.q, list = all.filter((t) => (q ? t.name.toLowerCase().includes(q) : NAV.cat === 'all' || (NAV.cat === 'lifts' ? t.kind === 'lift' : t.kind === 'main')));
  $('nv-list').replaceChildren(...list.slice(0, 200).map((t) => { const b = document.createElement('button'); b.className = (t.kind === 'lift' ? 'lift' : '') + (NAV.sel && NAV.sel.n === t.n && NAV.sel.node === t.node ? ' on' : ''); b.textContent = t.name;
    b.addEventListener('click', () => { NAV.sel = t; NAV.plan = navPlanTo(t); navList(); navRouteText(); navDraw(); }); return b; }));
  if (!list.length) { const d = document.createElement('div'); d.textContent = 'Nothing here by that name.'; d.style.color = '#9A8678'; $('nv-list').replaceChildren(d); }
}
// ---------- crew stage 4: the crew tab (Dec 1) ----------
// Everyone aboard by department (search by name, job or rank), where they are right now; tap one for the route to
// where they are at that moment (they may move on: tap again to update).
function navCrewWhere(S, p) {
  const w = S.where(p), rn = (r) => (S.roster.rooms[r] ? S.roster.rooms[r].n : r);
  if (w.riding) return { deck: w.toDeck, text: 'In Lift ' + w.lift + ', going to Deck ' + w.toDeck };
  return { deck: w.deck, w, text: 'Deck ' + w.deck + ' · ' + (w.room ? rn(w.room) : w.lift ? 'Lift ' + w.lift : 'corridor') };
}
function navCrewTarget(S, p) {
  const at = navCrewWhere(S, p), n = at.deck, N = navGraph(n), name = p.r.name;
  if (!N) return { none: true, n, name, msg: name + ' is on Deck ' + n + ', which has no corridor map: ' + (n === 1 ? 'take Lift 1 to the bridge.' : 'take Lift 1 to Deck ' + n + '.') };
  const w = at.w || S.where(p); let node = -1;
  if (w && w.room) node = N.G.nodes.findIndex((nd) => nd.k === 'door' && nd.room === w.room);
  if (node < 0 && w && w.p) { let bd = 1e9; N.G.nodes.forEach((nd, i) => { if (nd.k === 'door') return; const d = Math.hypot(nd.p[0] - w.p[0], nd.p[1] - w.p[1]); if (d < bd) { bd = d; node = i; } }); }
  if (node < 0 && w && w.to) node = N.G.nodes.findIndex((nd) => nd.k === 'door' && nd.room === w.to);
  return node < 0 ? { none: true, n, name, msg: 'Can\u2019t find a way to ' + name + ' right now.' } : { n, node, name, kind: 'crew', crew: p.id };
}
function navCrewList() {
  const L = $('nv-list'), S = typeof CREWLIVE !== 'undefined' && CREWLIVE.S && CREWLIVE.S.ready ? CREWLIVE.S : null;
  if (!S) { const d = document.createElement('div'); d.textContent = 'The crew is still coming aboard: try again in a moment.'; d.style.color = '#9A8678'; L.replaceChildren(d); return; }
  const R = S.roster, q = NAV.q, order = Object.keys(R.depts);
  const list = S.people.filter((p) => !q || (p.r.name + ' ' + p.r.job + ' ' + p.r.title + ' ' + R.depts[p.r.dept].n).toLowerCase().includes(q))
    .sort((a, b) => order.indexOf(a.r.dept) - order.indexOf(b.r.dept) || R.ranks[a.r.rank][3] - R.ranks[b.r.rank][3] || a.r.family.localeCompare(b.r.family));
  let dept = ''; const els = [];
  list.slice(0, 200).forEach((p) => {
    if (p.r.dept !== dept) { dept = p.r.dept; const h = document.createElement('div'); h.textContent = R.depts[dept].n.toUpperCase(); h.style.cssText = 'font:600 13px Antonio,"Arial Narrow",sans-serif;letter-spacing:.08em;color:#D9B07E;margin:6px 0 0'; els.push(h); }
    const b = document.createElement('button'), at = navCrewWhere(S, p); b.style.borderLeftColor = R.colours[R.depts[p.r.dept].col]; b.style.height = 'auto'; b.style.padding = '5px 12px';
    if (NAV.sel && NAV.sel.crew === p.id) b.className = 'on';
    const t = document.createElement('div'); t.textContent = p.r.title.replace(p.r.family, p.r.name).replace(p.r.name + ' ' + p.r.name, p.r.name) + ' · ' + p.r.job;
    const u = document.createElement('div'); u.textContent = at.text + ' · ' + S.doing(p); u.style.cssText = 'font-size:13px;color:#9A8678';
    b.append(t, u); b.addEventListener('click', () => { const tg = navCrewTarget(S, p); NAV.sel = tg; NAV.plan = tg.none ? null : navPlanTo(tg); if (tg.n >= 3) NAV.deck = tg.n; navTabs(); navCrewList(); navRouteText(); navDraw(); });
    els.push(b); });
  if (!list.length) { const d = document.createElement('div'); d.textContent = 'Nobody aboard by that name.'; d.style.color = '#9A8678'; els.push(d); }
  L.replaceChildren(...els);
}
function navRouteText() {
  const el = $('nv-route'), go = $('nv-go'); go.disabled = !NAV.plan; $('nv-jump').disabled = !(NAV.sel && !NAV.sel.none && NAV.sel.kind !== 'crew' && NAV.sel.n >= 3);
  if (!NAV.sel) { el.textContent = NAV.legs ? 'Guiding you to ' + NAV.legs[NAV.legs.length - 1].name + '. Pick another, or clear the route.' : 'Pick a lift or a room to see the way.'; return; }
  if (!NAV.plan) { el.textContent = NAV.sel.msg || 'No route from here to ' + NAV.sel.name + '.'; return; }
  const lines = []; NAV.plan.forEach((L, k) => { if (L.liftOnly) { lines.push(`Take <b>${L.name}</b> to Deck ${L.then.split('Deck ')[1]}.`); return; }
    const T = navTurns(L.r); let at = 0; if (k) lines.push(`<b>On Deck ${L.n}</b>, out of the lift:`);
    T.turns.forEach((t) => { const d = Math.round((t.s - at) / 5) * 5; lines.push(`${d >= 5 ? 'Ahead ' + d + ' m, then t' : 'T'}urn <b>${t.kind}</b>`); at = t.s; });
    const d = Math.max(5, Math.round((T.len - at) / 5) * 5); lines.push(`Ahead ${d} m to <b>${L.name}</b>` + (L.then ? `. ${L.then}.` : '.')); });
  const tot = Math.round(NAV.plan.reduce((a, L) => a + (L.r ? L.r.len : 0), 0) / 5) * 5; el.innerHTML = `<b>${NAV.sel.name}</b> · about ${tot} m<br>` + lines.join('<br>');
}
function navDraw() {
  const cv = $('nv-map'); if (!cv || NAV.el.hidden) return; const r = cv.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1); cv.width = Math.max(10, r.width * dpr); cv.height = Math.max(10, r.height * dpr);
  const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.fillStyle = '#000'; g.fillRect(0, 0, r.width, r.height);
  const n = NAV.deck, leg = NAV.plan && NAV.plan.find((L) => L.n === n && L.r), here = n === LIFT.deck, f = [-Math.sin(player.yaw), -Math.cos(player.yaw)];
  const hand = SHELL[n] && SHELL[n].hand ? SHELL[n].hand : [];
  ckDeckMap(g, 8, 26, r.width - 16, r.height - 34, n, NAV_PAL, { you: here ? { x: player.x, z: player.z, f } : null, route: leg && leg.r.pts, hand });
  g.fillStyle = '#F2C88F'; g.font = `600 15px ${DISP}`; g.textAlign = 'left'; g.textBaseline = 'top'; g.fillText(`DECK ${n} · BOW ▲`, 10, 4);
  if (here) { g.textAlign = 'right'; g.fillText('YOU ▲ FACING', r.width - 10, 4); }
}
STATIONS.nav = { title: 'Deck map and routes', role: '', panel: () => ({ read: [], acts: [] }), custom: navOpen };

// ---------- the navigator in your hand (Designer, Nov 29: "yes, add a button") ----------
// A map button in the top bar (beside the outside-view and help buttons) and the M key open the navigator anywhere on
// the ship, not just at a wall terminal; on the bridge or Deck 2 it starts with a lift ride.
function navCanOpen() { return $('intro').hidden && !(typeof ORBIT !== 'undefined' && ORBIT.on) && (!NAV.el || NAV.el.hidden); }
NAV.btn = (() => {
  const b = document.createElement('button'); b.className = 'icon-btn'; b.id = 'nav-btn'; b.type = 'button'; b.setAttribute('aria-label', 'Deck map and routes');
  b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 4 3 6.5v13.5L9 17.5l6 2.5 6-2.5V4l-6 2.5z"/><path d="M9 4v13.5M15 6.5V20"/></svg>';
  const help = $('help-btn'); if (help) help.parentNode.insertBefore(b, help);
  b.addEventListener('click', () => { if (navCanOpen()) navOpen(); });
  window.addEventListener('keydown', (e) => { if (e.code !== 'KeyM' || e.repeat || (e.target && /INPUT|TEXTAREA/.test(e.target.tagName))) return; if (NAV.el && !NAV.el.hidden) navClose(); else if (navCanOpen()) navOpen(); });
  return b;
})();
