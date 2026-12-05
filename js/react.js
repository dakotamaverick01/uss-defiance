// USS Santa Fe · react.js
// The ship reacts as one (Fable, feel track part 3). One place that knows what the ship is doing right now (her alert
// state, a combat drill, a transport) and what last happened, so every room can answer in sound and on its boards.
// - shipNow(): the one small function for everyone else (the corridors' strips and signs can read it later). It
//   returns the same object every time, kept up to date once a frame:
//     alert      'green' | 'yellow' | 'red'
//     drill      null, or { left: seconds to run, hits: hits taken so far }
//     transport  null, or { kind: 'pads' | 'cargo', p: 0..1 through the cycle, k: 0..1 the beam's strength }
//     busy       0..1, how stirred up the ship is (green and quiet 0, a transport 0.3, yellow 0.4, a drill 0.8, red 1)
//     line       what a board should say now: { text, kind: 'red' | 'amber' | 'ice' | 'dim', flash } or null
//     notes      the last few things that happened, newest first: { at (elapsed seconds), kind, text }
// - reactFrame(dt): once a frame from render.js. Watches state.alert, sim.drill and the transporter for changes; posts
//   a note for each, and plays the ship-wide sounds through feel.js's rig (a call on the PA for a drill, for yellow
//   alert and for standing down; a thud through the hull for each hit in a drill; a tick as the boards update).
// - reactBoard(g, where, t): paints the line on a live board's canvas. Called from the end of engineering's, the CIC's
//   and the transporter room's live drawing (one line in each of engdisp.js, cic.js, tport.js).
// Files share one global scope and load in order (see index.html).
'use strict';

const REACT = { now: { alert: 'green', drill: null, transport: null, busy: 0, line: null, notes: [] }, was: { alert: null, drill: false, hits: 0, tp: false, tpKind: '' }, shake: 0,
  // where the line goes on each live board's canvas: x, y, width, height, text size, colours [red, amber, ice, dim, ink]
  at: { eng: [150, 42, 354, 20, 13, ['#ff4a3a', '#F29A3C', '#6FB4FF', '#C9683A', '#04060a']], cic: [300, 603, 424, 26, 15, ['#FF4A3A', '#F29A3C', '#6FB4FF', '#C9683A', '#060304']],
    tport: [620, 262, 392, 30, 17, ['#FF5A4A', '#F29A3C', '#7FD0FF', '#4D9AD0', '#03060a']] } };
function shipNow() { return REACT.now; }
function reactNote(kind, text) { const N = REACT.now.notes; N.unshift({ at: elapsed, kind, text }); if (N.length > 6) N.length = 6;
  const R = typeof FEEL !== 'undefined' && FEEL.rig, k = R && typeof soundOn !== 'undefined' && soundOn && FEEL.key; if (k === 'eng' || k === 'cic' || k === 'tport' || k === 'bridge') R.data(0.012, 0); } // the boards tick as they update
function reactFrame(dt) {
  const N = REACT.now, W = REACT.was, R = typeof FEEL !== 'undefined' && FEEL.rig && typeof soundOn !== 'undefined' && soundOn && FEEL.rig.ctx.state === 'running' ? FEEL.rig : null;
  if (REACT.shake > 0.001) REACT.shake *= Math.exp(-(dt || 0.016) * 7.5); else REACT.shake = 0;
  const a = state.alert, dr = !!(sim && sim.drill && sim.drill.on), go = typeof TPORT !== 'undefined' && TPORT.go ? TPORT.go : null;
  if (W.alert === null) { W.alert = a; W.drill = dr; W.hits = dr ? sim.drill.hits : 0; W.tp = !!go; } // the first frame: nothing has "happened" yet
  if (a !== W.alert) { reactNote(a === 'red' ? 'red' : a === 'yellow' ? 'amber' : 'dim', a === 'red' ? 'CONDITION RED · ALL HANDS TO STATIONS' : a === 'yellow' ? 'YELLOW ALERT · STAND BY' : 'SECURE FROM ALERT · CONDITION GREEN');
    if (R && a === 'yellow') R.call('yellow'); if (R && a === 'green') R.call('secure'); W.alert = a; } // (red has its klaxon, ui.js)
  if (dr !== W.drill) { if (dr) { reactNote('red', 'COMBAT DRILL · SIMULATED FIRE'); if (R) R.call('drill'); W.hits = sim.drill.hits; }
    else { reactNote('dim', 'DRILL COMPLETE · ' + sim.drill.hits + (sim.drill.hits === 1 ? ' HIT' : ' HITS') + ' · HULL ' + Math.round(hullIntegrity()) + '%'); if (R && a !== 'red') R.call('secure'); } W.drill = dr; }
  if (dr && sim.drill.hits > W.hits) { W.hits = sim.drill.hits; REACT.shake = 1.0; if (R) R.thud(0.3, Math.random() * 1.6 - 0.8); } // each simulated hit, felt through the hull
  if (!!go !== W.tp) { if (go) { W.tpKind = go.kind; reactNote('amber', 'TRANSPORTER ROOM 3 · ENERGIZING' + (go.kind === 'cargo' ? ' · CARGO' : '')); } else reactNote('ice', 'TRANSPORT COMPLETE · ' + (W.tpKind === 'cargo' ? 'CARGO PAD' : 'PADS CLEAR')); W.tp = !!go; }
  N.alert = a; N.drill = dr ? { left: Math.max(0, sim.drill.t), hits: sim.drill.hits } : null; N.transport = go ? { kind: go.kind, p: go.p || 0, k: TPORT.k || 0 } : null;
  N.busy = Math.max(a === 'red' ? 1 : a === 'yellow' ? 0.4 : 0, dr ? 0.8 : 0, go ? 0.3 : 0);
  const last = N.notes[0], age = last ? elapsed - last.at : 1e9;
  N.line = go ? { text: 'TRANSPORT · ROOM 3 · ENERGIZING', kind: 'amber', flash: false, own: 'tport' }
    : dr ? { text: 'COMBAT DRILL · ' + Math.ceil(sim.drill.t) + ' S · ' + sim.drill.hits + (sim.drill.hits === 1 ? ' HIT' : ' HITS'), kind: 'red', flash: true }
    : age < 150 ? { text: last.text + (age < 45 ? '' : ' · ' + Math.round(age / 60) + ' MIN AGO'), kind: age < 12 ? last.kind : last.kind === 'red' && a !== 'red' ? 'dim' : last.kind, flash: age < 6 && last.kind === 'red' }
    : a === 'red' ? { text: 'CONDITION RED · ALL HANDS TO STATIONS', kind: 'red', flash: false } : a === 'yellow' ? { text: 'YELLOW ALERT · STAND BY', kind: 'amber', flash: false } : null;
}
function reactBoard(g, where, t) {
  const L = REACT.now.line, A = REACT.at[where]; if (!L || !A || L.own === where) return;
  const [x, y, w, h, sz, C] = A, c = C[{ red: 0, amber: 1, ice: 2, dim: 3 }[L.kind] || 0], on = !L.flash || Math.floor(t * 3) % 2 === 0;
  const capW = h * 1.18, tailW = Math.max(8, h * 0.45);
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1;
  g.fillStyle = C[4]; g.beginPath(); g.roundRect(x - 3, y - 3, w + 6, h + 6, 4); g.fill();
  // curved LCARS left cap + status pip + right rounded endcap
  g.fillStyle = c; g.beginPath(); g.roundRect(x, y, capW, h, [h / 2, 2, 2, h / 2]); g.fill();
  g.fillStyle = C[4]; g.beginPath(); g.arc(x + capW * 0.46, y + h / 2, Math.max(2, h * 0.14), 0, 7); g.fill();
  g.globalAlpha = on ? 0.92 : 0.35;
  g.fillStyle = c; g.beginPath(); g.roundRect(x + w - tailW, y, tailW, h, [2, h / 2, h / 2, 2]); g.fill();
  g.fillRect(x + capW + 4, y + h - 2.5, w - capW - tailW - 8, 2.5);
  g.globalAlpha = on ? 0.14 : 0.04; g.fillRect(x + capW + 4, y, w - capW - tailW - 8, h - 3);
  g.globalAlpha = on ? 1 : 0.45; g.fillStyle = c;
  g.font = `700 ${sz}px ${DISP}`; g.textAlign = 'left'; g.textBaseline = 'middle';
  let s = sz; while (s > 9 && g.measureText(L.text).width > w - capW - tailW - 18) { s--; g.font = `700 ${s}px ${DISP}`; }
  g.fillText(L.text, x + capW + 10, y + h / 2 - 0.5); g.restore();
}
