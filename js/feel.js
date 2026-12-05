// USS Santa Fe · feel.js
// The ship's sound, space by space (Fable, feel track part 1). All of it is made here in code: no sound files.
// - feelRig(ctx, bus, out, noise): the standing layers (hull hum, air, vent hiss, engine thrum, the core, a room tone,
//   a shimmer), one shared echo for every one-shot sound, and the one-shots (console blips, relay ticks, a plot ping,
//   data chatter, a steam hiss, a pipe tick, a far voice, a glass, a monitor blip, the doors). It works in any audio
//   context, so tools/feel_clips.py can play the same code into a file.
// - FEEL_SPACES: how loud each layer is in each kind of space. feelMix() turns a space and where you are into levels.
// - feelSense(): which kind of space you are standing in, how far the warp core is, how open the nearest door is.
// - feelFrame(dt): once a frame from render.js. Sets the levels six times a second, plays the doors as they move, and
//   the small sounds each space makes.
// Files share one global scope and load in order (see index.html); sound.js makes the audio context and calls feelRig.
'use strict';

// hull: the low hum. air / airF: the air's rush and how bright it is (Hz). hiss: the vents. eng: how much of the engine
// thrum comes through. tone: [Hz, Hz, level] a standing tone of the room's machines. shim: a high shimmer. rev: how much
// echo the room gives footsteps, doors and voices. chat: which small sounds it makes (FEEL_CHAT). door: 1 if a door
// shuts it off from the corridor (so an open door lets the corridor in).
const FEEL_SPACES = {
  bridge: { hull: 1.0, air: 0.07, airF: 480, hiss: 0, eng: 0.5, tone: [60, 90, 0], shim: 0, rev: 0.08, chat: 'bridge' },
  corr: { hull: 0.8, air: 0.095, airF: 640, hiss: 0.016, eng: 1, tone: [60, 90, 0], shim: 0, rev: 0.12, chat: 'corr' },
  corrE: { hull: 1.1, air: 0.1, airF: 540, hiss: 0.019, eng: 1.3, tone: [60, 90, 0], shim: 0, rev: 0.2, chat: 'corrE' },
  cabin: { hull: 0.42, air: 0.028, airF: 300, hiss: 0.0025, eng: 0.55, tone: [60, 90, 0], shim: 0, rev: 0.03, chat: null, door: 1 },
  work: { hull: 0.6, air: 0.05, airF: 420, hiss: 0.006, eng: 0.7, tone: [60, 90, 0], shim: 0, rev: 0.06, chat: 'work', door: 1 },
  wash: { hull: 0.5, air: 0.06, airF: 800, hiss: 0.014, eng: 0.6, tone: [60, 90, 0], shim: 0, rev: 0.22, chat: null, door: 1 },
  mach: { hull: 1.2, air: 0.07, airF: 500, hiss: 0.008, eng: 1.0, tone: [120, 180.6, 0.016], shim: 0, rev: 0.16, chat: 'mach', door: 1 },
  lounge: { hull: 0.5, air: 0.045, airF: 400, hiss: 0.004, eng: 0.5, tone: [60, 90, 0], shim: 0, rev: 0.14, chat: 'lounge', door: 1 },
  ward: { hull: 0.5, air: 0.04, airF: 380, hiss: 0.003, eng: 0.5, tone: [60, 90, 0], shim: 0, rev: 0.1, chat: null, door: 1 },
  gym: { hull: 0.6, air: 0.07, airF: 700, hiss: 0.012, eng: 0.6, tone: [60, 90, 0], shim: 0, rev: 0.18, chat: null, door: 1 },
  med: { hull: 0.4, air: 0.04, airF: 380, hiss: 0.007, eng: 0.4, tone: [60, 90, 0], shim: 0.5, rev: 0.1, chat: 'med', door: 1 },
  eng: { hull: 1.3, air: 0.08, airF: 450, hiss: 0.009, eng: 1.7, tone: [60, 90, 0], shim: 0, rev: 0.34, chat: 'eng', door: 1 },
  cic: { hull: 0.9, air: 0.034, airF: 300, hiss: 0.0025, eng: 0.8, tone: [55, 82.7, 0.045], shim: 0, rev: 0.1, chat: 'cic', door: 1 },
  tport: { hull: 0.7, air: 0.04, airF: 380, hiss: 0.004, eng: 0.8, tone: [110, 165.4, 0.011], shim: 1, rev: 0.2, chat: 'tport', door: 1 },
  bay: { hull: 0.6, air: 0.03, airF: 420, hiss: 0.004, eng: 1.0, tone: [60, 90, 0], shim: 0, rev: 0.5, chat: null },
  lift: { hull: 0.5, air: 0.03, airF: 350, hiss: 0, eng: 0.6, tone: [60, 90, 0], shim: 0, rev: 0.02, chat: null },
  garden: { hull: 0.32, air: 0.05, airF: 700, hiss: 0.006, eng: 0.35, tone: [60, 90, 0], shim: 0, rev: 0.07, chat: 'garden', door: 1 }, // the arboretum (arbor.js): quiet, a breath of moving air
  pool: { hull: 0.48, air: 0.085, airF: 980, hiss: 0.015, eng: 0.45, tone: [60, 90, 0], shim: 0, rev: 0.36, chat: 'pool', door: 1 },
  chapel: { hull: 0.28, air: 0.022, airF: 320, hiss: 0.001, eng: 0.28, tone: [110, 165, 0.003], shim: 0.15, rev: 0.28, chat: null, door: 1 },
  library: { hull: 0.34, air: 0.025, airF: 300, hiss: 0.002, eng: 0.38, tone: [60, 90, 0], shim: 0, rev: 0.04, chat: 'library', door: 1 },
  sci: { hull: 0.52, air: 0.046, airF: 440, hiss: 0.007, eng: 0.55, tone: [92, 138.2, 0.008], shim: 0.32, rev: 0.11, chat: 'sci', door: 1 },
  hydro: { hull: 0.38, air: 0.062, airF: 780, hiss: 0.012, eng: 0.4, tone: [60, 90, 0], shim: 0.08, rev: 0.14, chat: 'hydro', door: 1 },
  theatre: { hull: 0.36, air: 0.028, airF: 280, hiss: 0.0015, eng: 0.35, tone: [60, 90, 0], shim: 0, rev: 0.05, chat: null, door: 1 },
  holo: { hull: 0.45, air: 0.032, airF: 520, hiss: 0.003, eng: 0.4, tone: [148, 222.4, 0.006], shim: 0.35, rev: 0.24, chat: 'tport', door: 1 },
};
// the small sounds of each space: [timer, shortest gap s, longest gap s, what to play (R is the rig, p a place left to right)]
const FEEL_CHAT = {
  bridge: [['b', 3, 9, (R) => { const b = 1200 + R.rnd() * 1200; R.blip(R.rnd() < 0.5 ? [b, b * 1.25] : [b], 0.045, 0.012, R.rnd() * 1.4 - 0.7); }]],
  corr: [['b', 11, 26, (R, p) => R.blip([1500 + R.rnd() * 500], 0.05, 0.01, p)]],
  corrE: [['b', 12, 26, (R, p) => R.blip([700 + R.rnd() * 300], 0.06, 0.012, p)], ['k', 7, 19, (R, p) => R.pipe(0.01, p)]],
  work: [['b', 6, 15, (R, p) => R.blip([1300 + R.rnd() * 700], 0.05, 0.01, p)]],
  mach: [['k', 4, 11, (R, p) => R.relay(0.034, p)], ['s', 14, 30, (R, p) => R.steam(0.012, p, 0.5)]],
  lounge: [['v', 1.2, 4.5, (R, p) => R.voice(0.08 + R.rnd() * 0.05, p)], ['g', 7, 20, (R, p) => R.clink(0.009, p)]],
  med: [['m', 1.5, 1.5, (R) => R.blip([988], 0.07, 0.012, -0.4)], ['b', 9, 20, (R, p) => R.blip([1568, 1318], 0.07, 0.008, p)]],
  eng: [['b', 4, 10, (R, p) => R.blip([520 + R.rnd() * 380], 0.07, 0.014, p)], ['k', 2.5, 8, (R, p) => R.relay(0.03, p)],
    ['s', 9, 22, (R, p) => R.steam(0.016, p, 0.4 + R.rnd() * 0.5)], ['p', 8, 20, (R, p) => R.pipe(0.011, p)]],
  cic: [['p', 7, 13, (R, p) => R.ping(0.016, p * 0.5)], ['d', 3, 9, (R, p) => R.data(0.018, p)], ['v', 9, 22, (R, p) => R.voice(0.011, p, 1)]],
  tport: [['b', 8, 18, (R, p) => R.blip([1318, 1760], 0.09, 0.008, p)], ['k', 6, 14, (R, p) => R.relay(0.014, p)]],
  garden: [['w', 2.5, 7, (R, p) => R.bird(0.014, p)], ['x', 6, 16, (R, p) => R.bird(0.009, -p, 1)], ['t', 3, 6, (R, p) => R.trickle(0.006, p * 0.4)]], // birdsong and the water
  pool: [['t', 2.2, 5.2, (R, p) => R.trickle(0.011, p)], ['w', 4.5, 11, (R, p) => R.trickle(0.007, -p * 0.7)]],
  library: [['b', 16, 34, (R, p) => R.blip([1175, 1480], 0.06, 0.005, p)]],
  sci: [['b', 5, 13, (R, p) => { const f = 1046 + R.rnd() * 780; R.blip(R.rnd() < 0.45 ? [f, f * 1.18] : [f], 0.055, 0.009, p); }], ['d', 11, 24, (R, p) => R.data(0.01, p)]],
  hydro: [['t', 3.5, 7.5, (R, p) => R.trickle(0.008, p * 0.6)], ['s', 14, 28, (R, p) => R.steam(0.006, p, 0.35)]],
};

// a short echo made from fading noise (two channels, a little different, so it has width); its strength is set so a
// send of 1 comes back about as loud as it went in
function feelIR(ctx, secs) {
  const sr = ctx.sampleRate, n = Math.floor(sr * secs), b = ctx.createBuffer(2, n, sr);
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let lp = 0, e = 0;
    for (let i = 0; i < n; i++) { const t = i / sr, w = Math.random() * 2 - 1, a = 1 - Math.exp(-t * 60); lp += (w - lp) * (0.75 * Math.exp(-t * 1.6) + 0.12); // it darkens as it fades
      d[i] = lp * a * (0.75 * Math.exp(-t / 0.22) + 0.25 * Math.exp(-t / 0.62)); e += d[i] * d[i]; }
    const k = 1 / Math.sqrt(e); for (let i = 0; i < n; i++) d[i] *= k; }
  return b;
}

function feelRig(ctx, bus, out, noise) {
  const R = { ctx, bus, out, next: {}, rnd: Math.random };
  const G = (v, to) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
  const F = (type, f, q, to) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; if (to) b.connect(to); return b; };
  const O = (type, f, to) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.connect(to); o.start(); return o; };
  const white = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); { const d = white.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const loop = (buf, to, off) => { const n = ctx.createBufferSource(); n.buffer = buf; n.loop = true; n.connect(to); n.start(0, off); return n; };
  // --- the standing layers ---
  R.hull = G(1, out); { const lp = F('lowpass', 360, 0.7, R.hull); [[50, 0.055], [100.3, 0.024], [150.2, 0.009]].forEach(([f, v]) => O('sine', f, G(v, lp))); }
  R.air = G(0.07, out); R.airF = F('lowpass', 480, 0.7, R.air); loop(noise, R.airF, 0);
  R.hiss = G(0, out); { const br = G(0.7, R.hiss); loop(white, F('bandpass', 2400, 0.45, F('lowpass', 5200, 0.7, br)), 0.7); O('sine', 0.11, G(0.3, br.gain)); } // the vents breathe
  // the engines: a low saw and its octave, pulsing, pushed through a soft clip so some of it reaches a phone's speaker
  R.eng = G(0, out); { const sh = ctx.createWaveShaper(), cv = new Float32Array(257); for (let i = 0; i < 257; i++) cv[i] = Math.tanh((i / 128 - 1) * 2.2); sh.curve = cv; sh.connect(R.eng);
    const am = G(0.62, sh), lp = F('lowpass', 230, 0.8, am); R.engLfo = O('sine', 1.5, G(0.36, am.gain));
    O('sawtooth', 41.2, G(0.5, lp)); O('sine', 82.6, G(0.34, lp)); O('sine', 123.4, G(0.16, lp)); O('sine', 164.4, G(0.07, lp)); }
  // the core itself, close to: two tones a hair apart that beat slowly, their octave below and a rush, swelling like its light
  R.core = G(0, out); { const sw = G(0.7, R.core), lp = F('lowpass', 900, 0.7, sw); O('sine', 0.35, G(0.3, sw.gain));
    O('sine', 196, G(0.42, lp)); O('sine', 197.5, G(0.42, lp)); O('triangle', 98.3, G(0.5, lp)); O('sine', 392.6, G(0.07, lp)); loop(noise, F('bandpass', 620, 0.6, G(2.5, sw)), 2.1); } // (and the rush of plasma in it)
  R.tone = G(0, out); { const lp = F('lowpass', 700, 0.7, R.tone); R.t1 = O('sine', 60, G(0.6, lp)); R.t2 = O('triangle', 90, G(0.4, lp)); }
  R.shim = G(0, out); [[2093, 0.5], [2099.5, 0.5], [3136, 0.16]].forEach(([f, v]) => O('sine', f, G(v, R.shim)));
  // the room's echo, for everything on the bus (footsteps, doors, beeps, the klaxon)
  R.send = G(0.1); bus.connect(R.send); { const cv = ctx.createConvolver(); cv.buffer = feelIR(ctx, 2.2); R.send.connect(cv); cv.connect(out); }
  R.set = (M, tc) => { const t = ctx.currentTime, s = (p, v, c) => p.setTargetAtTime(v, t, c || tc);
    s(R.hull.gain, M.hull); s(R.air.gain, M.air); s(R.airF.frequency, M.airF); s(R.hiss.gain, M.hiss); s(R.eng.gain, M.eng); s(R.engLfo.frequency, M.engRate, 1.5);
    s(R.core.gain, M.core); s(R.tone.gain, M.tone[2]); if (M.tone[2] > 0) { s(R.t1.frequency, M.tone[0], 0.05); s(R.t2.frequency, M.tone[1], 0.05); }
    s(R.shim.gain, M.shim); s(R.send.gain, M.rev); };
  // --- the one-shots: each goes to the bus through its own place left to right ---
  const at = (pan) => { if (!ctx.createStereoPanner) return bus; const p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan || 0)); p.connect(bus); return p; };
  const env = (to, t0, a, peak, dec) => { const g = G(0, to); g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(peak, t0 + a); g.gain.exponentialRampToValueAtTime(0.0001, t0 + a + dec); return g; };
  const tone = (type, f, to, t0, t1) => { const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t0); o.connect(to); o.start(t0); o.stop(t1); return o; };
  const burst = (buf, to, t0, t1) => { const n = ctx.createBufferSource(); n.buffer = buf; n.connect(to); n.start(t0, R.rnd() * 1.5); n.stop(t1); return n; };
  R.blip = (freqs, dur, vol, pan) => { const t0 = ctx.currentTime, P = at(pan); freqs.forEach((f, i) => tone('sine', f, env(P, t0 + i * dur, 0.008, vol, dur), t0 + i * dur, t0 + (i + 1) * dur + 0.04)); };
  R.relay = (vol, pan) => { const t0 = ctx.currentTime, P = at(pan); burst(white, F('bandpass', 1900 + R.rnd() * 900, 2.5, env(P, t0, 0.001, vol * 3, 0.018)), t0, t0 + 0.05);
    if (R.rnd() < 0.5) burst(white, F('bandpass', 1500, 2.5, env(P, t0 + 0.09, 0.001, vol * 2, 0.016)), t0 + 0.09, t0 + 0.14); };
  R.ping = (vol, pan) => { const t0 = ctx.currentTime, P = at(pan), o = tone('sine', 1245, env(P, t0, 0.006, vol, 1.5), t0, t0 + 1.7); o.frequency.exponentialRampToValueAtTime(1228, t0 + 1.5); };
  R.data = (vol, pan) => { const t0 = ctx.currentTime, P = at(pan), n = 5 + Math.floor(R.rnd() * 10), f = 2300 + R.rnd() * 900; let t = t0;
    for (let i = 0; i < n; i++) { tone('square', R.rnd() < 0.3 ? f * 1.19 : f, F('lowpass', 4200, 0.7, env(P, t, 0.002, vol, 0.014)), t, t + 0.03); t += 0.04 + (R.rnd() < 0.25 ? 0.07 : 0); } };
  R.steam = (vol, pan, dur) => { const t0 = ctx.currentTime, g = G(0, at(pan)); g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(vol, t0 + 0.05); g.gain.setValueAtTime(vol, t0 + dur); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur + 0.5);
    burst(white, F('highpass', 2600, 0.7, F('lowpass', 7000, 0.7, g)), t0, t0 + dur + 0.6); };
  R.pipe = (vol, pan) => { const t0 = ctx.currentTime, P = at(pan), k = 0.9 + R.rnd() * 0.25; [[1730, 1], [2950, 0.5], [4410, 0.2]].forEach(([f, v]) => tone('sine', f * k, env(P, t0, 0.002, vol * v, 0.16), t0, t0 + 0.2)); };
  // someone talking across the room, too far to follow: a buzz through two mouth-shaped filters, in syllables
  R.voice = (vol, pan, radio) => { const t0 = ctx.currentTime, P = at(pan), f0 = 95 + R.rnd() * 90, len = 0.7 + R.rnd() * 1.5, g = G(0, F('lowpass', radio ? 2600 : 1500, 0.7, P));
    const a = F('bandpass', (radio ? 700 : 480) + R.rnd() * 220, 4), b = F('bandpass', 1250 + R.rnd() * 500, 5), bg = G(0.5, g); a.connect(g); b.connect(bg);
    const o = tone('sawtooth', f0, a, t0, t0 + len + 0.2); o.connect(b); g.gain.setValueAtTime(0.0001, t0); let t = t0 + 0.03;
    while (t < t0 + len) { const s = 0.09 + R.rnd() * 0.16; g.gain.linearRampToValueAtTime(vol * (0.45 + R.rnd() * 0.55), t + 0.03); g.gain.linearRampToValueAtTime(vol * 0.06, t + s);
      o.frequency.setValueAtTime(f0 * (0.92 + R.rnd() * 0.2), t); a.frequency.setValueAtTime((radio ? 700 : 420) + R.rnd() * 380, t); t += s + (R.rnd() < 0.2 ? 0.12 : 0.01); }
    g.gain.linearRampToValueAtTime(0.0001, t + 0.05); };
  // a bird: a phrase of 2-6 quick whistled notes, each a short sweep (kind 1: a lower, slower call further off)
  R.bird = (vol, pan, kind) => { const t0 = ctx.currentTime, P = at(pan), n = 2 + Math.floor(R.rnd() * 5), base = kind ? 1700 + R.rnd() * 600 : 2600 + R.rnd() * 1500, gap = kind ? 0.22 : 0.11 + R.rnd() * 0.06;
    for (let i = 0; i < n; i++) { const t = t0 + i * gap, d = (kind ? 0.16 : 0.07) + R.rnd() * 0.04, f = base * (1 + (R.rnd() - 0.5) * 0.25), o = tone('sine', f, env(P, t, 0.008, vol, d), t, t + d + 0.03);
      o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * (R.rnd() < 0.5 ? 1.35 : 0.72), t + d); } };
  // water: a soft run of filtered noise, rising and falling
  R.trickle = (vol, pan) => { const t0 = ctx.currentTime, P = at(pan), d = 1.2 + R.rnd() * 1.6; burst(white, F('bandpass', 1100 + R.rnd() * 700, 1.4, env(P, t0, 0.4, vol, d)), t0, t0 + d + 0.6); };
  R.clink = (vol, pan) => { const t0 = ctx.currentTime, P = at(pan), k = 0.9 + R.rnd() * 0.3; [[2350, 1], [3870, 0.6], [5210, 0.3]].forEach(([f, v]) => tone('sine', f * k, env(P, t0, 0.002, vol * v, 0.35), t0, t0 + 0.4)); };
  // a door: air let go and a soft motor as it opens; the air again, then the leaves meeting, as it shuts. The
  // engineering hull's doors are heavier: lower, slower, with a latch.
  R.door = (opening, heavy, vol, pan) => { const t0 = ctx.currentTime, P = at(pan), d = heavy ? 0.42 : 0.3;
    const bp = F('bandpass', 1, heavy ? 1.1 : 1.4, env(P, t0, 0.02, vol * (opening ? 1.35 : 1), d)); bp.frequency.setValueAtTime(opening ? (heavy ? 900 : 1500) : (heavy ? 2600 : 4200), t0); bp.frequency.exponentialRampToValueAtTime(opening ? (heavy ? 2800 : 4600) : (heavy ? 800 : 1300), t0 + d);
    burst(white, bp, t0, t0 + d + 0.1);
    const m = tone('triangle', opening ? (heavy ? 120 : 190) : (heavy ? 170 : 270), env(P, t0, 0.04, vol * 0.22, d), t0, t0 + d + 0.1); m.frequency.linearRampToValueAtTime(opening ? (heavy ? 170 : 270) : (heavy ? 120 : 190), t0 + d);
    if (!opening) { const tc = t0 + d * 0.92; tone('sine', heavy ? 110 : 150, env(P, tc, 0.004, vol * (heavy ? 0.9 : 0.5), 0.1), tc, tc + 0.14).frequency.exponentialRampToValueAtTime(heavy ? 60 : 90, tc + 0.1);
      burst(white, F('lowpass', heavy ? 900 : 1400, 0.7, env(P, tc, 0.002, vol * 0.6, 0.03)), tc, tc + 0.06);
      if (heavy) [[640, 0.1], [1410, 0.05]].forEach(([f, v]) => tone('triangle', f, env(P, tc + 0.02, 0.003, vol * v, 0.22), tc + 0.02, tc + 0.28)); } };
  // the ship's PA (part 3, react.js): a short call through a speaker's narrow voice. drill: five quick pips and a long
  // one; yellow: two rising notes, twice; secure: three falling notes.
  R.call = (kind) => { const t0 = ctx.currentTime + 0.05, P = F('bandpass', 1300, 0.9, bus), N = { drill: [[1175, 0.07, 0.07], [1175, 0.07, 0.07], [1175, 0.07, 0.07], [1175, 0.07, 0.07], [1175, 0.07, 0.12], [880, 0.5, 0]],
      yellow: [[660, 0.16, 0.02], [880, 0.24, 0.2], [660, 0.16, 0.02], [880, 0.3, 0]], secure: [[988, 0.2, 0.03], [784, 0.2, 0.03], [587, 0.42, 0]] }[kind] || []; let t = t0;
    N.forEach(([f, on, gap]) => { const g = G(0, P); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.06, t + 0.012); g.gain.setValueAtTime(0.06, t + on - 0.03); g.gain.linearRampToValueAtTime(0.0001, t + on); tone('triangle', f, g, t, t + on + 0.02); t += on + gap; }); };
  // a hit taken in a drill, felt through the hull: a falling boom, a dull knock for small speakers, fittings rattling after
  R.thud = (vol, pan) => { const t0 = ctx.currentTime, P = at(pan); tone('sine', 88, env(P, t0, 0.008, vol, 0.7), t0, t0 + 0.8).frequency.exponentialRampToValueAtTime(36, t0 + 0.6);
    burst(noise, F('lowpass', 420, 0.7, env(P, t0, 0.004, vol * 2.2, 0.3)), t0, t0 + 0.4); burst(white, F('bandpass', 700, 1.2, env(P, t0, 0.003, vol * 0.6, 0.12)), t0, t0 + 0.2);
    [0.12, 0.21, 0.37].forEach((d, i) => { const k = 0.8 + R.rnd() * 0.5; [[1730, 1], [2950, 0.5]].forEach(([f, v]) => tone('sine', f * k, env(P, t0 + d, 0.002, vol * 0.05 * v / (i + 1), 0.12), t0 + d, t0 + d + 0.16)); }); };
  // the small sounds of a space, as time passes (dt seconds since the last call)
  R.chat = (key, dt) => { const C = FEEL_CHAT[key]; if (!C) return;
    C.forEach(([id, lo, hi, fn]) => { const k = key + id; if (R.next[k] == null) R.next[k] = lo * (0.3 + R.rnd() * 0.7); R.next[k] -= dt;
      if (R.next[k] <= 0) { R.next[k] = lo + R.rnd() * (hi - lo); fn(R, R.rnd() * 1.6 - 0.8); } }); };
  return R;
}

// the levels for a space. o: d (metres to the warp core, counting decks), core (0..1: how close inside main engineering),
// open (0..1: the nearest door of a shut-off room), outside (the space beyond that door), warp (0..1: the ship's speed),
// stir (0..1: how stirred up the ship is, react.js: the engines work harder, the vents hush), tp (0..1: a transport's beam)
function feelMix(key, o) {
  const S = FEEL_SPACES[key] || FEEL_SPACES.corr, X = FEEL_SPACES[o.outside || 'corr'], k = S.door ? 0.45 * (o.open || 0) : 0, mx = (a, b) => a + (b - a) * k;
  const near = Math.exp(-(o.d == null ? 60 : o.d) / 24), w = o.warp || 0, st = o.stir || 0, tp = o.tp || 0;
  return { hull: mx(S.hull, X.hull), air: mx(S.air, X.air), airF: mx(S.airF, X.airF), hiss: mx(S.hiss, X.hiss) * (1 - 0.5 * st), rev: mx(S.rev, X.rev),
    eng: mx(S.eng, X.eng) * (0.006 + 0.12 * near) * (1 + 0.5 * w) * (1 + 0.35 * st), engRate: 1.5 + 1.2 * w + 0.5 * st, core: key === 'eng' ? 0.085 * (0.25 + 0.75 * (o.core || 0)) * (1 + 0.3 * w) : 0,
    tone: tp ? [S.tone[0], S.tone[1], S.tone[2] * (1 + 2.5 * tp) + 0.006 * tp] : S.tone, shim: S.shim * 0.006 + 0.02 * tp };
}

// ---------- in the game ----------
const FEEL = { key: 'bridge', o: { d: 60, core: 0, open: 0, warp: 0, stir: 0, tp: 0 }, t: 0, doors: new Map(), rk: null, on: true };
const FEEL_LIVE = ['cabin', 'guest', 'quad', 'mquad'], FEEL_CORE = [0, 82]; // (ENG_CORE in eng.js)
// which kind of space a location name (or kit room) is (lastLoc from ui.js / render.js: "Crew lounge · Deck 4")
const FEEL_KIND = {
  pool: 'pool', chapel: 'chapel', library: 'library', theatre: 'theatre', hydro: 'hydro', holo: 'holo',
  aid: 'med', lab: 'sci', carto: 'sci', bar: 'lounge', cafe: 'lounge', arrivals: 'lounge', games: 'lounge',
  music: 'lounge', ready: 'ward', brief: 'ward', shop: 'mach', armory: 'mach', magazine: 'mach', torpedo: 'mach',
};
function feelKey(loc, n, x, z) {
  if (n === 1) return /Bridge/.test(loc) ? 'bridge' : 'ward';
  if (/Sickbay|Medical lab|Aid station|First aid/i.test(loc)) return 'med';
  if (/Crew lounge|Mess hall|\bBar\b|\bCafe\b|Arrivals|Games room|Music/i.test(loc)) return 'lounge';
  if (/^Arboretum/.test(loc)) return 'garden';
  if (/Swimming|Pool/i.test(loc)) return 'pool';
  if (/Chapel|Sanctuary/i.test(loc)) return 'chapel';
  if (/Library|Archive/i.test(loc)) return 'library';
  if (/Hydroponics/i.test(loc)) return 'hydro';
  if (/Theatre|Cinema/i.test(loc)) return 'theatre';
  if (/Holodeck|Holosuite/i.test(loc)) return 'holo';
  if (/wardroom|Observation lounge|Ready room|Briefing/i.test(loc)) return 'ward';
  if (/^Gym/.test(loc)) return 'gym';
  if (/^Main engineering/.test(loc)) return 'eng';
  if (/^Combat information/.test(loc)) return 'cic';
  if (/^Transporter/.test(loc)) return 'tport';
  if (/^Shuttlebay( gallery)? ·|^Flight control/.test(loc)) return 'bay';
  if (/Science|Cartography|Astrometrics|\bLab\b/i.test(loc)) return 'sci';
  if (/cabin|quarters/i.test(loc)) return 'cabin';
  if (/Computer core|shield generator|magazine|Damage control|Armour|Armory|Torpedo|Workshop/i.test(loc)) return 'mach';
  if (typeof RK !== 'undefined' && RK.decks[n]) {
    let R = FEEL.rk; if (!R || R.n !== n || !rkIn(R, x, z)) R = FEEL.rk = RK.decks[n].rooms.find((q) => rkIn(q, x, z)) || null;
    if (R) {
      if (R.kind && FEEL_KIND[R.kind]) return FEEL_KIND[R.kind];
      const ty = R.s.type;
      return FEEL_LIVE.includes(ty) ? 'cabin' : ty === 'machinery' || ty === 'refuse' ? 'mach' : ty === 'restroom' || ty === 'washroom' ? 'wash' : 'work';
    }
  }
  return z >= 36 && n >= 4 ? 'corrE' : 'corr'; // corridors, lobbies, stairs: the engineering hull's are the heavier kind
}
function feelSense() {
  const n = LIFT.deck, x = player.x, z = player.z, o = FEEL.o;
  FEEL.key = LIFT.inside ? 'lift' : feelKey(typeof lastLoc === 'string' ? lastLoc : '', n, x, z);
  const dh = Math.hypot(x - FEEL_CORE[0], z - FEEL_CORE[1]), dv = (n < 5 ? 5 - n : n > 7 ? n - 7 : 0) * 3.5 * 1.5;
  o.d = Math.hypot(dh, dv); o.core = Math.max(0, 1 - dh / 16); o.warp = Math.min(1, cur.speed / 420);
  o.outside = z >= 36 && n >= 4 ? 'corrE' : 'corr';
  const N = typeof shipNow === 'function' ? shipNow() : null; o.stir += ((N ? N.busy : 0) - o.stir) * 0.15; // (react.js)
  o.tp = N && N.transport ? N.transport.k * (FEEL.key === 'tport' ? 1 : n === 6 && z < 66 ? 0.3 : 0) : 0; // a transport: in the room, and faintly in its lobby
}
// the doors: a sound as each starts to open and as it starts to shut (the lifts' doors have their own in lift.js);
// and how open the nearest one is, for the room you are in
function feelDoors() {
  const n = LIFT.deck, x = player.x, z = player.z, sy = Math.sin(player.yaw), cy = Math.cos(player.yaw); let best = 49, open = 0;
  for (let i = 0; i < DOORS.length; i++) { const d = DOORS[i]; if (d.deck !== n || d.station === 'lift') continue;
    const dx = d.wx - x, dz = d.wz - z, r2 = dx * dx + dz * dz; if (r2 < best) { best = r2; open = d.open; }
    let st = FEEL.doors.get(d); if (st === undefined) { FEEL.doors.set(d, d.open > 0.5 ? 1 : 0); continue; }
    if (st === 0 && d.open > 0.04) st = 1; else if (st === 1 && d.open > 0.9) st = 2; else if (st === 2 && d.open < 0.86) st = 3; else if (st === 3 && d.open < 0.04) st = 0; else if (st === 3 && d.open > 0.9) st = 2; else if (st === 1 && d.open < 0.01) st = 0; else continue;
    FEEL.doors.set(d, st); if (st !== 1 && st !== 3) continue;
    const r = Math.sqrt(r2); if (r > 14) continue;
    FEEL.rig.door(st === 1, d.wz >= 36 && n >= 4, 0.15 / (1 + r * 0.35), (dx * cy - dz * sy) / Math.max(r, 0.7) * 0.7); }
  FEEL.o.open = best < 49 ? open : 0;
}
function feelFrame(dt) {
  if (!FEEL.rig || !FEEL.on || typeof soundOn === 'undefined' || !soundOn || FEEL.rig.ctx.state !== 'running') return;
  feelDoors();
  FEEL.t += dt; if (FEEL.t < 0.16) return; const was = FEEL.key;
  feelSense(); FEEL.rig.set(feelMix(FEEL.key, FEEL.o), FEEL.key === was ? 0.3 : 0.55); FEEL.rig.chat(FEEL.key, FEEL.t * (FEEL.key === 'eng' || FEEL.key === 'cic' ? 1 + 1.5 * FEEL.o.stir : 1)); FEEL.t = 0; // (busier boards when the ship is stirred up)
}
