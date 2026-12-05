// USS Santa Fe · decknav.js
// A quick way about the ship (Designer, Nov 28): a "Decks" button under the locator in the top bar opens a small menu of
// every deck that's fitted out; choosing one puts you straight there (at its lift lobby, or on the shuttlebay floor for
// Deck 8), with no lift ride. The menu also opens the performance panel (perf.js), so it can be reached on a phone,
// which has no P key. A deck visited for the first time is built and lit there and then (a few seconds; a note says so first).
// Files share one global scope and load in order (see index.html); this one loads after perf.js.
'use strict';
(function () {
  // where each deck puts you: [lift shaft, x, z, yaw] (yaw 0 looks forward, toward the bow)
  const SPOT = {
    1: [1, 3.1, 3.9, 0.38], 2: [1, 1.3, 3.6, Math.PI], 3: [1, 0.4, 4.0, Math.PI], 4: [1, -2.6, 5.4, 0],
    5: [2, -0.8, 63.0, Math.PI], 6: [2, -0.8, 63.0, Math.PI], 7: [2, -0.8, 63.0, Math.PI], 8: [2, 0, 103.6, Math.PI], 9: [2, -0.8, 63.0, Math.PI],
  };
  const NAMES = { 1: 'Bridge', 2: 'Officers', 3: 'Medical', 4: 'Crew', 5: 'Eng gallery', 6: 'Transporter', 7: 'Engineering', 8: 'Shuttlebay', 9: 'Keel' };
  const css = document.createElement('style');
  css.textContent = `.deck-btn{margin-top:6px;pointer-events:auto;cursor:pointer;font:600 12px var(--f-display);letter-spacing:.12em;text-transform:uppercase;color:#000;background:var(--tan);border:0;border-radius:13px;padding:0 12px;min-height:28px}
.deck-btn:focus-visible{outline:2px solid var(--signal);outline-offset:2px}
#decknav{position:fixed;z-index:40;left:max(12px,env(safe-area-inset-left,0px));top:calc(env(safe-area-inset-top,0px) + 76px);background:rgba(0,0,0,.88);border:2px solid var(--signal);border-radius:14px;padding:10px;width:280px;max-width:calc(100vw - 24px);box-sizing:border-box;max-height:calc(100dvh - 96px);overflow-y:auto;overscroll-behavior:contain;touch-action:pan-y}
#decknav[hidden]{display:none}#decknav h2{margin:0 0 8px;font:600 14px var(--f-display);letter-spacing:.1em;color:var(--signal)}
#decknav .g{display:grid;grid-template-columns:1fr 1fr;gap:6px}#decknav button{min-height:44px;border:0;border-radius:22px;background:#3a2f44;color:#F2E6D0;font:600 13px var(--f-display);letter-spacing:.06em;cursor:pointer;text-align:left;padding:0 12px}
#decknav button b{display:inline-block;min-width:16px;color:var(--signal)}#decknav button.here{background:var(--signal);color:#000}#decknav button.here b{color:#000}#decknav button:disabled{opacity:.35;cursor:default}
.start-decks{margin-top:14px}.start-decks p{margin:0 0 8px;font:600 12px var(--f-display);letter-spacing:.14em;text-transform:uppercase;color:var(--ink-dim)}.start-decks div{display:flex;flex-wrap:wrap;gap:6px}.start-decks button{min-height:44px;border:0;border-radius:22px;background:#3a2f44;color:#F2E6D0;font:600 13px var(--f-display);letter-spacing:.06em;cursor:pointer;padding:0 14px}.start-decks button b{color:var(--signal);margin-right:4px}.start-decks button:focus-visible{outline:2px solid var(--signal);outline-offset:2px}
#decknav .perf{margin-top:8px;width:100%;background:#2a2430;text-align:center}.orbiting .deck-btn,.orbiting #decknav{visibility:hidden}`;
  document.head.appendChild(css);
  const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'deck-btn'; btn.id = 'deck-btn'; btn.textContent = 'Go ▾'; btn.setAttribute('aria-haspopup', 'true'); btn.setAttribute('aria-expanded', 'false');
  document.querySelector('.locator').insertAdjacentElement('afterend', btn);
  const el = document.createElement('div'); el.id = 'decknav'; el.hidden = true; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Go anywhere on the ship');
  document.body.appendChild(el);
  const built = (n) => deckOf(n) && deckOf(n).built && SPOT[n];
  function draw() {
    el.innerHTML = '<h2>GO TO A PLACE</h2><div class="g p"></div><h2 style="margin-top:12px">GO TO A DECK</h2><div class="g d"></div><button class="perf" type="button">Performance settings</button>';
    const gp = el.querySelector('.g.p'); PLACES.forEach(([n, id, name]) => { const b = document.createElement('button'); b.type = 'button'; b.innerHTML = `<b>${n}</b> ${name}`;
      b.addEventListener('click', () => goPlace(n, id, name)); gp.appendChild(b); });
    const g = el.querySelector('.g.d');
    for (let n = 1; n <= 10; n++) { if (!SPOT[n]) continue; const b = document.createElement('button'); b.type = 'button'; b.innerHTML = `<b>${n}</b> ${NAMES[n]}`;
      b.disabled = !built(n); if (n === LIFT.deck && !LIFT.inside) b.className = 'here'; b.addEventListener('click', () => go(n)); g.appendChild(b); }
    el.querySelector('.perf').addEventListener('click', () => { open(false); if (window.SANTA_FE_PERF) window.SANTA_FE_PERF.toggle(true); });
  }
  function open(on) { el.hidden = !on; btn.setAttribute('aria-expanded', String(on)); if (on) { draw(); if (typeof unlockLook === 'function') unlockLook(); } }
  btn.addEventListener('click', (e) => { e.stopPropagation(); open(el.hidden); });
  document.addEventListener('pointerdown', (e) => { if (!el.hidden && !el.contains(e.target) && e.target !== btn) open(false); });
  window.addEventListener('keydown', (e) => { if (e.code === 'Escape' && !el.hidden) open(false); });

  function go(n, at) {
    if (LIFT.phase !== 'idle') { toast('Wait for the lift to stop first.', 'Decks'); return; }
    open(false);
    if (!$('intro').hidden) { $('intro').hidden = true; if (typeof attract !== 'undefined') attract = false; }
    if (state.sitting) stand(); if (state.open) closePanel();
    const [s, x, z, yaw] = SPOT[n], first = !deckOf(n >= 5 && n <= 8 ? 7 : n).made && !(n >= 5 && n <= 8 && ENG.built);
    if (first) toast(`Deck ${n} is being fitted out for the first time: a few seconds…`, 'Decks');
    // let the note draw, then build the deck if need be and move there
    setTimeout(() => {
      liftPlace(s);
      liftSetDeck(n);
      player.x = at ? at.x : x; player.z = at ? at.z : z; player.yaw = at ? at.yaw : yaw; player.pitch = -0.05; if (typeof walk !== 'undefined') walk.vx = walk.vz = 0;
      player.y = floorH(player.x, player.z) + EYE; for (const k in keys) keys[k] = false;
      if (typeof canvas !== 'undefined') canvas.focus({ preventScroll: true });
    }, first ? 60 : 0);
  }
  // the ship's showpieces (Designer, Dec 4: "get anywhere on the ship fast"): [deck, room id or name, label]. A room is
  // reached at its door, standing in the corridor and facing it (the door opens as you walk up); decks 1, 2 and 8 have
  // no corridor plan and use their deck's arrival spot. A room the plan can't find falls back to its deck.
  const PLACES = [[1, null, 'Main bridge'], [2, null, 'Officers’ deck'], [3, 'Sickbay', 'Sickbay'], [4, '4-mess', 'Mess hall'],
    [4, '4-arbor', 'Arboretum'], [4, '4-lounge', 'Crew lounge'], [4, '4-tport1', 'Transporter 1'], [4, '4-pool', 'Pool'],
    [4, '4-theatre', 'Theatre'], [5, '5-sports', 'Sports hall'], [5, '5-carto', 'Cartography'], [6, '6-hangar', 'Fighter hangar'],
    [7, '7-eng', 'Engineering'], [7, '7-cic', 'Battle bridge'], [8, null, 'Shuttlebay']];
  // where to stand for a door node on deck n's corridor plan (nav.js navGraph): 1.3 m out from the door, facing it
  function doorSpot(n, node) {
    const N = typeof navGraph === 'function' ? navGraph(n) : null; if (!N) return null; const nd = N.G.nodes[node]; if (!nd) return null;
    const nb = (N.adj[node] || []).map(([v]) => N.G.nodes[v]).find((q) => q && q.k !== 'door'); const d = N.W(nd.p);
    let dx = 0, dz = 1; if (nb) { const c = N.W(nb.p); dx = d[0] - c[0]; dz = d[1] - c[1]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; }
    return { x: d[0] - dx * 1.3, z: d[1] - dz * 1.3, yaw: Math.atan2(-dx, -dz) };
  }
  function goPlace(n, id, name) {
    if (!id) return go(n); const N = typeof navGraph === 'function' ? navGraph(n) : null;
    const i = N ? N.G.nodes.findIndex((nd) => nd.k === 'door' && (nd.room === id || (N.F.spaces.find((q) => (q.id || q.n) === nd.room) || {}).n === id)) : -1;
    const at = i >= 0 ? doorSpot(n, i) : null; if (!at) toast(`Taking you to Deck ${n}: find ${name} with the map (M).`, 'Go');
    go(n, at || undefined);
  }
  // the landing screen (Designer, Dec 1): start on any fitted-out deck, not only the bridge (the bridge is the heaviest place to
  // draw); the decks you leave give their memory back (decks.js deckEvict)
  { const row = document.createElement('div'); row.className = 'start-decks'; row.innerHTML = '<p>Or start on a deck</p><div></div>';
    const g = row.lastChild;
    [2, 3, 4, 7, 8].filter((n) => SPOT[n]).forEach((n) => { const b = document.createElement('button'); b.type = 'button'; b.innerHTML = `<b>${n}</b> ${NAMES[n]}`;
      b.addEventListener('click', () => { if (!built(n)) return; if (typeof hideIntro === 'function') hideIntro(); go(n); }); g.appendChild(b); });
    $('board-btn').insertAdjacentElement('afterend', row); }
  window.SANTA_FE_DECKS = { go, open, SPOT, goPlace, doorSpot, PLACES };
})();
