// USS Santa Fe · decks.js
// The deck registry: one entry per deck saying what the rest of the ship needs to know about it, so collision, the
// floor height, deck switching and the location readout ask the registry instead of special-casing each deck.
// Each entry's functions are read when called (the decks themselves are built by later files), so this loads early.
//   n, y          deck number and floor height (deckY, core.js)
//   built         false: the lift opens onto the sealed placeholder lobby (lift.js) instead of a deck of its own
//   root()        the deck's group (shown only while you are on it), or null
//   segs(), obs() collision lines and round obstacles on this deck
//   rooms()       named rectangles { label, x0, x1, z0, z1 } for the location readout
//   floor(x, z)   extra floor height at a point (the bridge's dais)
//   light()       optional: the deck works out its own light (bake.js bakeComputed) instead of a Blender bake
//   door()        the deck's own Lift 1 landing doors { L, Rr } once built (lift.js slides them with the car's)
//   door2()       its Lift 2 landing doors, the same way
//   door3(), door4()  its Lift 3 and Lift 4 landing doors (Decks 3-6), the same way
//   zone          decks sharing one group and one light (main engineering, Decks 5-7): the deck whose light they use
//   lightOut      { boxes }: outside that light's probe grid, and inside any of boxes (up to 6, [min, max] world), the even fallback
//                 (deckshell.js SHELL_EVEN; Deck 5's saucer and spine)
//   build()       builds the deck's geometry; run once, by deckBuild, the first time the lift heads there (the doors are
//                 shut and the car is moving, so nobody sees it happen). Deck 1 is built at start-up.
// Each built deck has its own light bake in bake/d<n>/ (bake.js), so changing one deck never re-bakes another.
// Files share one global scope and load in order (see index.html).
'use strict';

const DECKS = {};
function deckDef(n, o) {
  DECKS[n] = Object.assign({ n, y: deckY(n), built: false, root: () => null, segs: () => LIFT.stubSegs, obs: () => [], rooms: () => [], floor: () => 0 }, o);
}
const deckOf = (n) => DECKS[n];
// Deck 1, the bridge deck: its parts are gathered into one group the first time you leave it (lift.js)
//   envAt         where on the deck its reflection snapshot is taken (x, height above the floor, z)
deckDef(1, { built: true, made: true, envAt: [0, 1.75, 0.6], root: () => LIFT.deck1 || null, segs: () => WALL_SEGS, obs: () => obstacles,
  floor: (x, z) => (Math.hypot(x - DAIS.x, z - DAIS.z) < DAIS.r + 0.02 ? DAIS.h : 0) });
// Deck 2, the officers' deck (deck2.js)
deckDef(2, { built: true, envAt: [1.3, 1.6, 9.0], root: () => DECK2, segs: () => D2.segs, obs: () => D2.obs, rooms: () => D2.rooms, door: () => D2.door, build: () => buildDeck2() });
// Deck 3, medical and officers (deck3.js): corridors open, rooms sealed until fitted out
deckDef(3, { built: true, envAt: [-2.6, 1.6, 4.2], root: () => DECK3, segs: () => D3.segs, obs: () => D3.obs, rooms: () => D3.rooms, door: () => D3.door, door2: () => D3.door2 || null, door3: () => D3.door3 || null, door4: () => D3.door4 || null, light: () => d3Light(), lightAsync: () => d3LightAsync(), build: () => buildDeck3() });
// Decks 4 to 10: not fitted out yet (Decks 5 to 7's main engineering is registered by eng.js)
for (let n = 4; n <= 10; n++) deckDef(n, {});

// Build a deck the first time it is needed: its geometry, its light-map layout, merged objects (batch.js), then its baked
// light once that has loaded (start-up fetches every built deck's light files; bake.js applies them here or on arrival).
function deckBuild(n, async) {
  const d = DECKS[n]; if (!d || !d.built || d.made || !d.build) return; d.made = true;
  const t0 = performance.now();
  // decks that share one group (main engineering's three, eng.js) build and merge it once; each still gets its light
  const twin = Object.values(DECKS).some((e) => e !== d && e.made && e.n !== 1 && e.root() === d.root());
  if (!twin) { d.build(); scene.updateMatrixWorld(true); }
  buildAtlas(n);
  if (!twin) batchDeck(d.root());
  // riding the lift (async): the deck's light is worked out in a background thread and its shaders prepared, and the
  // lift holds its doors until it's ready (lift.js); otherwise (start-up, checks) all of it now
  if (async && d.lightAsync && BAKE.ok && !BKD[n]) { d.ready = false; d.lightAsync().then(() => deckFinish(n, true)); }
  else deckFinish(n, false);
  if (typeof redrawAll === 'function') redrawAll(); // draw the new deck's screens once
  d.buildMs = Math.round(performance.now() - t0);
}

// the rest of a deck's arrival: its light applied, and (after a ride) its shaders compiled ahead of the doors opening,
// then the light and reflections switched to it if you're there
const deckZone = (n) => (DECKS[n] && DECKS[n].zone) || n;
function deckFinish(n, late) {
  const d = DECKS[n]; if (bakeApply(n)) batchLightmapped(n);
  const here = () => typeof LIFT !== 'undefined' && deckZone(LIFT.deck) === deckZone(n);
  if (late && here()) bakeUse(LIFT.deck);
  const done = () => { d.ready = true; if (late && here()) bakeEnv(); };
  if (late && renderer.compileAsync) renderer.compileAsync(d.root(), camera, scene).then(done, done); else done();
}
// Run a self-contained function (it may use only its argument: no globals, nothing from around it) in a background
// thread, so a deck's light is worked out while the lift rides instead of freezing the picture (speed pass, Nov 28).
// If the page isn't allowed workers, or one doesn't answer, it runs here instead.
function runInWorker(fn, data) {
  return new Promise((ok) => {
    let done = false; const finish = (r) => { if (!done) { done = true; ok(r); } }, here = () => { runInWorker.last = 'here'; finish(fn(data)); };
    try {
      const url = URL.createObjectURL(new Blob(['const calc = ' + fn.toString() + ';\nonmessage = (e) => { const r = calc(e.data); postMessage(r, r && r.data && r.data.buffer ? [r.data.buffer] : []); };'], { type: 'text/javascript' }));
      const w = new Worker(url); const end = () => { w.terminate(); URL.revokeObjectURL(url); };
      w.onmessage = (e) => { end(); runInWorker.last = 'worker'; finish(e.data); }; w.onerror = (e) => { if (e.preventDefault) e.preventDefault(); end(); if (!done) here(); };
      setTimeout(() => { if (!done) { end(); here(); } }, 8000); w.postMessage(data); // a worker that never answers (a page blocking them quietly): do it here after 8 s
    } catch (e) { here(); }
  });
}

// ---------- giving memory back (Dec 1: Designer's iPhone reloading the page) ----------
// iOS closes a page that holds too much memory, and it looks like a crash and a reload. Every deck you had visited used
// to stay fully in memory: on a phone, after the bridge, Deck 2, Deck 4 and engineering, about 85 MB of shapes and over
// 400 MB of drawn images (screens, signs, labels). Now, a few seconds after you arrive somewhere, the decks you've left
// give back their graphics memory: their shapes and images are released from the graphics chip (three.js uploads them
// again by itself the next time they're drawn, which happens while the lift doors are still shut), and their screens'
// drawing canvases shrink to nothing (redrawn when you come back). Anything the deck you're on, the lift or the ship
// outside also uses is kept. DECKMEM counts what was given back (the performance panel and the checks read it).
const DECKMEM = { timer: 0, runs: 0, geo: 0, tex: 0, parked: 0, unparked: 0 };
const deckMats = (o) => (Array.isArray(o.material) ? o.material : o.material ? [o.material] : []);
function deckTexOf(m) {
  const out = []; for (const k in m) { const v = m[k]; if (v && v.isTexture) out.push(v); }
  if (m.uniforms) for (const k in m.uniforms) { const v = m.uniforms[k] && m.uniforms[k].value; if (v && v.isTexture) out.push(v); }
  return out;
}
const deckUnder = (o, r) => { for (let p = o; p; p = p.parent) if (p === r) return true; return false; };
function deckEvict() {
  if (typeof LIFT === 'undefined' || typeof scene === 'undefined') return;
  const here = deckZone(LIFT.deck), roots = new Set(Object.values(DECKS).map((d) => d.root()).filter(Boolean));
  const keep = new Set(Object.values(DECKS).filter((d) => deckZone(d.n) === here).map((d) => d.root()).filter(Boolean));
  const away = [...roots].filter((r) => !keep.has(r) && !r.visible);
  if (!away.length) return;
  // everything still in use: the deck you're on, the lift, the stub lobby, the exterior, the sky
  const used = new Set(), walk = (o) => { if (roots.has(o) && !keep.has(o)) return; if (o.geometry) used.add(o.geometry); deckMats(o).forEach((m) => deckTexOf(m).forEach((t) => used.add(t))); o.children.forEach(walk); };
  walk(scene); [scene.environment, scene.background].forEach((t) => { if (t && t.isTexture) used.add(t); });
  const gone = new Set();
  away.forEach((r) => r.traverse((o) => {
    if (o.geometry && !used.has(o.geometry) && !gone.has(o.geometry)) { gone.add(o.geometry); o.geometry.dispose(); DECKMEM.geo++; }
    deckMats(o).forEach((m) => deckTexOf(m).forEach((t) => { if (!used.has(t) && !gone.has(t) && !t.isRenderTargetTexture) { gone.add(t); t.dispose(); DECKMEM.tex++; } }));
  }));
  if (typeof screens !== 'undefined') screens.forEach((s) => { if (s.parked || !away.some((r) => deckUnder(s.mesh, r))) return; s.c.width = 1; s.c.height = 1; s.parked = true; DECKMEM.parked++; });
  // the big drawn images (corridor signs and wall kit, door labels, the corridor screens, engineering's, the CIC's and the
  // transporter room's display art): packed into a compressed image and the canvas shrunk to nothing; unpacked on return
  const keepC = new Set(); used.forEach((t) => { const c = deckCanvasOf(t); if (c) keepC.add(c); });
  const screenC = new Set(typeof screens !== 'undefined' ? screens.map((x) => x.c) : []);
  // the rooms' shared image keeps copies of its screen panels for red alert (roomkit.js rkAlertScreens): never packed
  const noPack = new Set((typeof RK !== 'undefined' && RK.A ? [RK.A.c, RK.A.e] : []).concat(typeof ovC !== 'undefined' ? [ovC] : [], typeof vsVigC !== 'undefined' ? [vsVigC] : []));
  away.forEach((r) => { const owner = deckOwner(r); r.traverse((o) => deckMats(o).forEach((m) => deckTexOf(m).forEach((t) => { const c = deckCanvasOf(t);
    if (!c || keepC.has(c) || screenC.has(c) || noPack.has(c) || c.width * c.height < DECKMEM_PACK_PX) return;
    let f = DECKFROZEN.get(c); if (!f) { f = { w: c.width, h: c.height, tex: new Set(), blob: null, gen: 0, root: owner }; DECKFROZEN.set(c, f); deckPack(c, f); }
    f.tex.add(t); }))); });
  DECKMEM.runs++;
}
// a canvas behind a texture: the full-size one tex() keeps (core.js), else the image itself (not a phone's half-size copy)
const deckCanvasOf = (t) => (t.userData && t.userData.canvas) || (t.image && t.image.getContext && !(t.userData && t.userData.half) ? t.image : null);
const deckOwner = (r) => Object.values(DECKS).find((d) => d.root() === r);
const DECKFROZEN = new Map(), DECKMEM_PACK_PX = 512 * 512;
// a canvas's real size, even while it's packed away
function deckCanvasSize(c) { const f = DECKFROZEN.get(c); return f && f.state === 'packed' ? [f.w, f.h] : [c.width, c.height]; }
// pack: the canvas as a PNG (flat LCARS art compresses many times over), then shrink it; nothing happens if the deck comes
// back before the PNG is ready
function deckPack(c, f) {
  const gen = ++f.gen; f.state = 'packing';
  const done = (b) => { if (f.gen !== gen || !b) { if (f.gen === gen) DECKFROZEN.delete(c); return; }
    f.blob = b; f.state = 'packed'; c.width = 1; c.height = 1; DECKMEM.packed = (DECKMEM.packed || 0) + 1; DECKMEM.packedMB = Math.round(((DECKMEM.packedMB || 0) + f.w * f.h * 4 / 1048576) * 10) / 10; };
  try { if (c.toBlob) c.toBlob(done, 'image/png'); else if (c.convertToBlob) c.convertToBlob({ type: 'image/png' }).then(done, () => done(null)); else done(null); } catch (e) { done(null); }
}
// unpack every packed canvas of a deck that's back (a promise: the deck is shown once they're all in)
function deckUnpack(root) {
  const jobs = [];
  DECKFROZEN.forEach((f, c) => { if (!f.root || f.root.root() !== root) return;
    f.gen++; DECKFROZEN.delete(c);
    if (f.state !== 'packed') return; // still packing: the canvas was never shrunk
    jobs.push(createImageBitmap(f.blob).then((bm) => { c.width = f.w; c.height = f.h; c.getContext('2d').drawImage(bm, 0, 0); if (bm.close) bm.close(); f.tex.forEach((t) => { t.needsUpdate = true; }); DECKMEM.unpacked = (DECKMEM.unpacked || 0) + 1; })
      .catch(() => { c.width = f.w; c.height = f.h; })); });
  // live display art (engineering, the CIC, the transporter room) repaints at its next check instead of waiting for a change
  if (jobs.length) [typeof ED !== 'undefined' && ED, typeof CIC !== 'undefined' && CIC, typeof TPORT !== 'undefined' && TPORT].forEach((X) => { if (X) { X.sig = null; X.last = -99; } });
  return Promise.all(jobs);
}
// a deck coming back into view: its screens get their canvases back and are drawn again
function deckUnpark(root) {
  if (!root || typeof screens === 'undefined') return;
  screens.forEach((s) => { if (!s.parked || !deckUnder(s.mesh, root)) return; s.c.width = s.w; s.c.height = s.h; s.parked = false; DECKMEM.unparked++;
    if (typeof drawScreen === 'function') drawScreen(s); s.tex.needsUpdate = true; });
}
// called by lift.js each time the deck changes: bring the new deck's screens back now, let the others go a little later
// (riding straight back costs nothing)
// drawn-once images on a phone (kitAtlas's signs and door labels, the corridor kit): the graphics chip has the half-size
// copy and core.js's texHalf keeps it, so once uploaded the full-size canvas is let go for good
function deckDropStatic() {
  if (typeof TEX_HALF === 'undefined' || !TEX_HALF || typeof renderer === 'undefined') return;
  scene.traverse((o) => deckMats(o).forEach((m) => deckTexOf(m).forEach((t) => { const c = t.userData && t.userData.canvas;
    if (!t.userData.static || !t.userData.half || !c || c.width <= 1) return;
    void t.source.data; // (reading it makes sure the half-size copy is drawn first)
    DECKMEM.dropMB = Math.round(((DECKMEM.dropMB || 0) + c.width * c.height * 4 / 1048576) * 10) / 10; c.width = 1; c.height = 1; DECKMEM.dropped = (DECKMEM.dropped || 0) + 1; })));
}
function deckMemChanged(root) {
  deckUnpark(root); clearTimeout(DECKMEM.timer);
  if (root) { const p = deckUnpack(root); if (DECKMEM.waiting !== root) { DECKMEM.waiting = root; root.visible = false; p.then(() => { if (DECKMEM.waiting === root) DECKMEM.waiting = null; root.visible = typeof LIFT !== 'undefined' && deckOf(LIFT.deck) && deckOf(LIFT.deck).root() === root; }); } }
  DECKMEM.timer = setTimeout(() => { deckEvict(); deckDropStatic(); }, window.SANTA_FE_EVICT_MS || 8000);
}
