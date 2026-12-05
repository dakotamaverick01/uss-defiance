// USS Santa Fe · sound.js
// Synthesised ambience and interface sounds (Web Audio, no files).
// Files share one global scope and load in order (see index.html).
'use strict';

// ---------- sound ----------
let AC = null, master = null, sndOut = null, soundOn = true, noiseBuf = null;
// The sound's wiring, in any audio context (the game's, or the one tools/feel_clips.py records from). `master` is the
// bus every one-shot sound plays into (beeps, footsteps, doors, the lift, the klaxon): it goes to `out`, and through the
// room's echo (feel.js). `out` is the volume and the sound button; a gentle limiter after it keeps loud moments clean.
// The standing sound of each space (hum, air, engines) is feel.js's rig, straight into `out`.
function soundGraph(ctx) {
  const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -9; lim.knee.value = 8; lim.ratio.value = 6; lim.attack.value = 0.004; lim.release.value = 0.25; lim.connect(ctx.destination);
  const out = ctx.createGain(); out.gain.value = soundOn ? 0.7 : 0; out.connect(lim);
  const bus = ctx.createGain(); bus.connect(out);
  const len = ctx.sampleRate * 4, noise = ctx.createBuffer(1, len, ctx.sampleRate), d = noise.getChannelData(0); let last = 0;
  for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; }
  let rig = null;
  if (typeof feelRig === 'function') rig = feelRig(ctx, bus, out, noise);
  else { // without feel.js: the plain hum and air the ship had before it
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 360; lp.connect(out);
    [[50, 0.055], [100.3, 0.024], [150.2, 0.009]].forEach(([f, gv]) => { const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f; const g = ctx.createGain(); g.gain.value = gv; o.connect(g); g.connect(lp); o.start(); });
    const n = ctx.createBufferSource(); n.buffer = noise; n.loop = true; const nf = ctx.createBiquadFilter(); nf.type = 'lowpass'; nf.frequency.value = 480; const ng = ctx.createGain(); ng.gain.value = 0.07;
    n.connect(nf); nf.connect(ng); ng.connect(out); n.start(); }
  return { bus, out, noise, rig };
}
function initAudio() {
  if (AC) { if (AC.state === 'suspended') AC.resume(); return; }
  const Ctx = window.AudioContext || window.webkitAudioContext; if (!Ctx) return;
  try {
    AC = new Ctx(); const W = soundGraph(AC); master = W.bus; sndOut = W.out; noiseBuf = W.noise; if (typeof FEEL !== 'undefined') FEEL.rig = W.rig;
    $('sound-btn').hidden = false;
  } catch (e) { AC = null; }
}
function beep(freqs, dur, vol) {
  if (!AC || !soundOn) return; const t0 = AC.currentTime; dur = dur || 0.07; vol = vol || 0.05;
  freqs.forEach((f, i) => {
    const ts = t0 + i * dur, te = ts + dur;
    const o = AC.createOscillator(), g = AC.createGain(); o.type = 'sine'; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, ts); g.gain.linearRampToValueAtTime(vol, ts + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, te);
    o.connect(g); g.connect(master); o.start(ts); o.stop(te + 0.03);
    // subtle 2nd harmonic shimmer for crisp Starfleet LCARS touch feedback
    const h = AC.createOscillator(), hg = AC.createGain(); h.type = 'sine'; h.frequency.value = f * 2;
    hg.gain.setValueAtTime(0.0001, ts); hg.gain.linearRampToValueAtTime(vol * 0.16, ts + 0.004); hg.gain.exponentialRampToValueAtTime(0.0001, ts + dur * 0.72);
    h.connect(hg); hg.connect(master); h.start(ts); h.stop(te + 0.02);
  });
}
function whoosh(up) {
  if (!AC || !soundOn || !noiseBuf) return; const t0 = AC.currentTime;
  const n = AC.createBufferSource(); n.buffer = noiseBuf; const bp = AC.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 2;
  bp.frequency.setValueAtTime(up ? 180 : 1800, t0); bp.frequency.exponentialRampToValueAtTime(up ? 2400 : 160, t0 + 1.4);
  const g = AC.createGain(); g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(0.5, t0 + 0.25); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.6);
  n.connect(bp); bp.connect(g); g.connect(master); n.start(t0); n.stop(t0 + 1.7);
}
// a footstep (roadmap 3): a soft low thud on carpet, a short bright tap on tile, a dull ring on deck plate; k is how
// fast you were walking (0..1). Quiet, and a little different each time.
function footstep(kind, k) {
  if (!AC || !soundOn || !noiseBuf) return; const t0 = AC.currentTime, v = (0.5 + 0.5 * k) * (0.85 + Math.random() * 0.3);
  const S = { carpet: [180, 0.8, 0.09, 0.06], tile: [2300, 1.4, 0.05, 0.035], plate: [700, 6, 0.06, 0.12] }[kind] || [180, 0.8, 0.09, 0.06];
  const n = AC.createBufferSource(); n.buffer = noiseBuf; const bp = AC.createBiquadFilter(); bp.type = kind === 'carpet' ? 'lowpass' : 'bandpass'; bp.frequency.value = S[0] * (0.9 + Math.random() * 0.2); bp.Q.value = S[1];
  const g = AC.createGain(); g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(S[2] * v * 4, t0 + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t0 + S[3] + 0.02);
  n.connect(bp); bp.connect(g); g.connect(master); n.start(t0, Math.random() * 3); n.stop(t0 + S[3] + 0.05);
  if (kind === 'plate') { const o = AC.createOscillator(), og = AC.createGain(); o.type = 'triangle'; o.frequency.value = 310 + Math.random() * 40;
    og.gain.setValueAtTime(0.0001, t0); og.gain.linearRampToValueAtTime(0.012 * v, t0 + 0.004); og.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.18); o.connect(og); og.connect(master); o.start(t0); o.stop(t0 + 0.2); }
}
$('sound-btn').addEventListener('click', () => {
  soundOn = !soundOn; if (sndOut) sndOut.gain.value = soundOn ? 0.7 : 0;
  $('sound-btn').setAttribute('aria-pressed', String(soundOn));
  if (soundOn) { $('snd-wave').removeAttribute('hidden'); $('snd-off').setAttribute('hidden', ''); } else { $('snd-wave').setAttribute('hidden', ''); $('snd-off').removeAttribute('hidden'); }
});

// ---------- red alert klaxon ----------
// Nov 30 (Designer: "listen to the ship's and build one similar", with the recording): measured from it, then made here
// from scratch. Two steady buzzing tones sounding together (about 237 Hz and 386 Hz; their strongest overtones near
// 710-770 Hz and 1.5-1.9 kHz, set with PeriodicWave), no pitch sweep, a flutter about 8 times a second, 0.68 s on in
// every 1.61 s, the higher tone stopping a moment before the lower, through a horn's edge and a short PA echo.
let klaxonNodes = [];
function klaxonStop() {
  if (!AC) return; const t = AC.currentTime;
  klaxonNodes.forEach((n) => { try { if (n.gain) { n.gain.cancelScheduledValues(t); n.gain.setTargetAtTime(0.0001, t, 0.05); } else n.stop(t + 0.3); } catch (e) { /* already stopped */ } });
  klaxonNodes = [];
}
function klaxon(cycles) {
  if (!AC || !soundOn) return; klaxonStop(); cycles = cycles || 4;
  const t0 = AC.currentTime + 0.05, per = 1.61, on = 0.68, end = t0 + cycles * per + 1.4;
  const out = AC.createGain(); out.gain.value = 0.24; out.connect(master);
  // the ship's PA: a short, slightly dark reverb from two cross-fed delays
  const wet = AC.createGain(); wet.gain.value = 0.13; const lpR = AC.createBiquadFilter(); lpR.type = 'lowpass'; lpR.frequency.value = 2600; wet.connect(out);
  const d1 = AC.createDelay(0.5), d2 = AC.createDelay(0.5), f1 = AC.createGain(), f2 = AC.createGain(); d1.delayTime.value = 0.067; d2.delayTime.value = 0.113; f1.gain.value = 0.42; f2.gain.value = 0.38;
  lpR.connect(d1); lpR.connect(d2); d1.connect(f1); f1.connect(d2); d2.connect(f2); f2.connect(d1); d1.connect(wet); d2.connect(wet);
  // two steady buzzing tones, their harmonics set to match (sine series, imag = sin terms)
  const wave = (h) => { const re = new Float32Array(h.length), im = new Float32Array(h); return AC.createPeriodicWave(re, im, { disableNormalization: true }); };
  const oA = AC.createOscillator(), oB = AC.createOscillator();
  oA.setPeriodicWave(wave([0, 0.18, 0.36, 1.0, 0.11, 0.04, 0.03, 0.05, 0.8])); oA.frequency.value = 237;
  oB.setPeriodicWave(wave([0, 0.04, 1.0, 0.05, 0.78, 0.45, 0.06])); oB.frequency.value = 386;
  const gA = AC.createGain(), gB = AC.createGain(); gA.gain.value = 0; gB.gain.value = 0;
  // the flutter: about 8 times a second, a little under half depth
  const am = AC.createGain(); am.gain.value = 0.62; const lfo = AC.createOscillator(), lfoG = AC.createGain(); lfo.frequency.value = 8.3; lfoG.gain.value = 0.28; lfo.connect(lfoG); lfoG.connect(am.gain);
  const sh = AC.createWaveShaper(), cv = new Float32Array(256); for (let i = 0; i < 256; i++) { const x = i / 128 - 1; cv[i] = Math.tanh(x * 1.6) / Math.tanh(1.6); } sh.curve = cv; // a horn's edge
  oA.connect(gA); oB.connect(gB); gA.connect(am); gB.connect(am); am.connect(sh); sh.connect(out); sh.connect(lpR);
  for (let c = 0; c < cycles; c++) { const s = t0 + c * per;
    [[gA, on, 0.48], [gB, on - 0.08, 0.68]].forEach(([g, len, v]) => { g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(v, s + 0.025); g.gain.setValueAtTime(v, s + len - 0.035); g.gain.linearRampToValueAtTime(0, s + len); }); }
  [oA, oB, lfo].forEach((o) => { o.start(t0); o.stop(end); });
  klaxonNodes = [oA, oB, lfo, gA, gB, out];
}
