// USS Santa Fe · perf.js
// A small performance readout, opened with the P key (or a #perf address): frames per second, frame time (average
// and the slowest frame each second), the graphics chip and the render size, plus switches for the expensive parts of
// the picture so their cost can be seen live on the machine at hand. Choices are remembered in this browser.
// Files share one global scope and load in order (see index.html); this one loads last.
'use strict';
(function () {
  const KEY = 'defiance-perf', DPR = Math.min(window.devicePixelRatio || 1, 2);
  const opt = Object.assign({ res: 'standard', ao: false, aa: true, screens: 'normal', auto: true }, (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } })());
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(opt)); } catch (e) { /* storage may be unavailable */ } };
  // settings version 2 (Nov 27): edge smoothing on by default. It costs little frame rate on a desktop and looks much
  // better, so a choice saved under the old settings (often switched off while testing) is reset to on, once.
  if ((opt.v || 1) < 2) { opt.aa = true; opt.v = 2; save(); }
  // settings version 3 (Nov 29, Designer): on a phone the defaults are his tested settings: sharp (x2), soft contact shadows
  // and edge smoothing on, normal display updates, the bridge viewscreen paused, auto resolution on (60 fps on his
  // iPhone on Deck 4). Applied once over whatever a phone had saved; desktops keep theirs.
  const PHONE = { quality: 'phone', res: 'full', ao: true, aaM: true, screens: 'normal', view: false, auto: true };
  // (not in automated test browsers, whose narrow windows count as phones: there the light settings stay, so the checks'
  // timings measure the build, not a software renderer doing contact shadows)
  if ((opt.v || 1) < 3) { if (isMobile && !navigator.webdriver) { Object.assign(opt, PHONE); QUALITY.tier = 'phone'; } opt.v = 3; save(); }
  const RES = { full: DPR, standard: 1, low: 0.75, lower: 0.5 };
  // edge smoothing is kept per kind of device: on a phone it starts off (opt.aaM), whatever a desktop saved
  const AA = isMobile ? 'aaM' : 'aa'; if (opt.aaM === undefined) opt.aaM = false;
  // auto resolution (speed pass, Nov 28): if a second's frames average slower than about 38 a second, draw at 15% fewer
  // pixels (down to 60% of the setting); after easy seconds in a row, step back up. At most one change every six
  // seconds, and never over a second with a long pause in it (a deck being built), so it follows the scene, not hitches.
  const dyn = { k: 1, easy: 0, slow: 0, lastChange: 0, testing: false };
  function dynStep(avg, worst, now) {
    if (!opt.auto || dyn.testing || document.hidden || worst > 250 || now - dyn.lastChange < 6000 || (navigator.webdriver && !dyn.force)) return; // (automated test browsers are slow: renders and checks stay at full size unless a check asks)
    // (Nov 29, Designer: the screen flickered every 15-25 s on a phone: each change rebuilds the picture's buffers, and with
    // the old margins it see-sawed. Now it steps down only after two slow seconds in a row, steps up only after eight
    // easy ones well inside the budget, and waits at least six seconds between changes.)
    if (avg > 26 && dyn.k > 0.6) { if (++dyn.slow < 2) return; dyn.k = Math.max(0.6, dyn.k * 0.85); dyn.easy = dyn.slow = 0; }
    else if (avg < 15 && dyn.k < 1) { dyn.slow = 0; if (++dyn.easy < 8) return; dyn.k = Math.min(1, dyn.k * 1.12); dyn.easy = 0; }
    else { dyn.easy = dyn.slow = 0; return; }
    dyn.lastChange = now; apply(); if (!el.hidden) info();
  }
  // Quality presets (roadmap F5). Phone and Desktop are the settings each already had; Cinematic turns everything up and
  // uses the full exterior model outside Deck 2's windows. The switches below still fine-tune a preset.
  const TIERS = {
    phone: { res: 'full', ao: true, aa: true, screens: 'normal', view: false },
    desktop: { res: 'standard', ao: false, aa: true, screens: 'normal' },
    cinematic: { res: 'full', ao: true, aa: true, screens: 'smooth' },
  };
  opt.quality = QUALITY.tier;
  function setTier(t) { QUALITY.tier = opt.quality = t; Object.assign(opt, TIERS[t]); opt.aaM = TIERS[t].aa; if (typeof extRebuild === 'function') extRebuild(); }
  function apply() {
    // edge smoothing first: changing it rebuilds the composer's buffers, and resize() re-flags the new ones
    if (composer && 'multisampling' in composer) { const ms = opt[AA] ? 4 : 0; if (composer.multisampling !== ms) composer.multisampling = ms; }
    if (aoPass) aoPass.enabled = !!opt.ao;
    renderer.setPixelRatio(Math.min(RES[opt.res] || DPR, DPR) * (opt.auto ? dyn.k : 1)); resize();
    PERF_OPT.screens = opt.screens === 'smooth' ? (isMobile ? 4 : 8) : (isMobile ? 2 : 4); PERF_OPT.viewscreen = opt.view !== false;
  }
  apply();

  // the panel
  const css = document.createElement('style');
  css.textContent = `#perf{position:fixed;left:12px;top:12px;z-index:50;background:rgba(0,0,0,.82);color:#F2E6D0;font:13px/1.35 system-ui,sans-serif;border:2px solid #E8A06A;border-radius:14px;padding:10px 12px;width:300px;max-width:calc(100vw - 24px);max-height:calc(100dvh - 24px - env(safe-area-inset-top,0px));overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;touch-action:pan-y;box-sizing:border-box;margin-top:env(safe-area-inset-top,0px);-webkit-user-select:none;user-select:none}
@media (max-width:480px){#perf{left:8px;top:8px;width:calc(100vw - 16px);max-width:none}#perf button{min-height:40px;padding:0 12px}}
#perf[hidden]{display:none}#perf h2{margin:0 0 4px;font:600 15px Antonio,'Arial Narrow',sans-serif;letter-spacing:.06em;color:#E8A06A}#perf .big{font:600 30px Antonio,'Arial Narrow',sans-serif;color:#F2C88F}
#perf .row{display:flex;gap:6px;align-items:center;margin-top:6px;flex-wrap:wrap}#perf .row span{flex:1 0 100%;color:#D9B07E}#perf button{min-height:36px;padding:0 10px;border-radius:18px;border:0;background:#3a2f44;color:#F2E6D0;font:inherit;cursor:pointer}
#perf button.on{background:#E8A06A;color:#000}#perf small{color:#b9a98f;display:block;margin-top:6px;word-break:break-word}#perf table{width:100%;border-collapse:collapse;margin-top:6px;font-size:12px}#perf td{padding:2px 4px;border-top:1px solid #3a2f44}#perf td+td{text-align:right}#perf .x{position:sticky;float:right;top:0;min-height:36px;min-width:36px;background:#3a2f44;color:#E8A06A;margin:-4px -6px 0 6px}`;
  document.head.appendChild(css);
  const el = document.createElement('div'); el.id = 'perf'; el.hidden = true; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Performance');
  el.innerHTML = `<button class="x" aria-label="Close">✕</button><h2>PERFORMANCE${isTouch ? '' : ' · P TO CLOSE'}</h2><div><span class="big" id="pf-fps">--</span> fps &nbsp; <span id="pf-ms">--</span></div><div id="pf-calls">--</div>
<div class="row"><span>Quality</span></div><div class="row" data-k="quality"></div>
<div class="row"><span>Resolution</span></div><div class="row" data-k="res"></div>
<div class="row"><span>Soft contact shadows</span></div><div class="row" data-k="ao"></div>
<div class="row"><span>Edge smoothing</span></div><div class="row" data-k="aa"></div>
<div class="row"><span>Display updates</span></div><div class="row" data-k="screens"></div>
<div class="row"><span>Bridge viewscreen</span></div><div class="row" data-k="view"></div>
<div class="row"><span>Auto resolution (drops a little when frames run slow)</span></div><div class="row" data-k="auto"></div>
<div class="row"><button id="pf-test">Run speed test (stand still, ~20 s)</button></div><div id="pf-res"></div><small id="pf-info"></small>`;
  document.body.appendChild(el);
  const CH = {
    quality: [['phone', 'Phone'], ['desktop', 'Desktop'], ['cinematic', 'Cinematic']],
    res: [['full', `Sharp ×${DPR}`], ['standard', 'Standard ×1'], ['low', 'Low ×0.75'], ['lower', 'Lowest ×0.5']],
    ao: [[true, 'On'], [false, 'Off']], aa: [[true, 'On'], [false, 'Off']], screens: [['normal', 'Normal'], ['smooth', 'Smoother']], auto: [[true, 'On'], [false, 'Off']], view: [[true, 'Live'], [false, 'Paused']],
  };
  const draw = () => el.querySelectorAll('.row[data-k]').forEach((r) => { const k = r.dataset.k; r.replaceChildren(...CH[k].map(([v, t]) => {
    const b = document.createElement('button'); b.textContent = t; const cur = k === 'aa' ? opt[AA] : k === 'view' ? opt.view !== false : opt[k]; b.className = cur === v ? 'on' : ''; b.disabled = (k === 'ao' && !aoPass) || (k === 'aa' && !(composer && 'multisampling' in composer));
    b.addEventListener('click', () => { if (k === 'quality') setTier(v); else opt[k === 'aa' ? AA : k] = v; save(); apply(); draw(); info(); canvas.focus({ preventScroll: true }); }); return b; })); });
  const gpu = (() => { try { const gl = renderer.getContext(), x = gl.getExtension('WEBGL_debug_renderer_info'); return x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER); } catch (e) { return 'unknown'; } })();
  const info = () => { const pr = renderer.getPixelRatio(); $('pf-info').textContent = `Graphics: ${gpu} · window ${innerWidth}×${innerHeight} · drawing ${Math.round(innerWidth * pr)}×${Math.round(innerHeight * pr)}${opt.auto && dyn.k < 0.999 ? ` (auto: ${Math.round(dyn.k * 100)}%)` : ''} · post: ${POST.kind}`; };
  draw(); info();
  const toggle = (on) => { el.hidden = on === undefined ? !el.hidden : !on; if (!el.hidden) { info(); if (typeof unlockLook === 'function') unlockLook(); } };
  el.querySelector('.x').addEventListener('click', () => toggle(false));
  window.addEventListener('keydown', (e) => { if (e.code === 'KeyP' && !e.repeat && !(e.target && /INPUT|TEXTAREA/.test(e.target.tagName))) toggle(); });
  if (location.hash === '#perf') toggle(true);

  // frame timing: frames per second and the average and slowest frame over the last second
  // draw calls and triangles per frame: the renderer's counters add up over a whole frame (every pass, the viewscreen,
  // the screens) and are read and cleared here once a frame
  renderer.info.autoReset = false;
  let last = performance.now(), n = 0, sum = 0, worst = 0, acc = 0, cpuSum = 0, calls = 0, tris = 0;
  const tick = () => { const now = performance.now(), dt = now - last; last = now; n++; sum += dt; cpuSum += PERF_OPT.cpu; worst = Math.max(worst, dt); acc += dt;
    calls += renderer.info.render.calls; tris += renderer.info.render.triangles; renderer.info.reset();
    if (acc >= 1000) dynStep(sum / n, worst, now);
    if (acc >= 1000) { if (!el.hidden) { $('pf-fps').textContent = Math.round(n * 1000 / acc); $('pf-ms').textContent = `${(sum / n).toFixed(1)} ms avg · ${worst.toFixed(0)} ms slowest · processor ${(cpuSum / n).toFixed(1)} ms`; $('pf-calls').textContent = `${Math.round(calls / n)} draw calls · ${Math.round(tris / n / 1000)}k triangles a frame · Deck ${LIFT.deck}`; } cpuSum = 0; calls = 0; tris = 0; n = 0; sum = 0; worst = 0; acc = 0; }
    requestAnimationFrame(tick); };
  requestAnimationFrame(tick);

  // speed test: measure a couple of seconds with each expensive part switched off in turn, so the slow part shows itself.
  // Frame rates snap to the screen's refresh steps (60, 30, 20...), so a part that frees just enough time jumps a step.
  const measure = (ms) => new Promise((res) => { let t0 = 0, k = 0, s = 0, w = 0, c = 0, prev = 0;
    const f = (now) => { if (!t0) { t0 = prev = now; } else { const d = now - prev; prev = now; k++; s += d; w = Math.max(w, d); c += PERF_OPT.cpu; }
      if (now - t0 < ms) requestAnimationFrame(f); else res({ fps: k * 1000 / (now - t0), avg: s / k, worst: w, cpu: c / k }); };
    requestAnimationFrame(f); });
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  async function speedTest() {
    const btn = $('pf-test'); btn.disabled = true; dyn.testing = true; const keep = Object.assign({}, opt), out = [];
    const cases = [
      ['Your settings', () => {}],
      ['Edge smoothing off', () => { opt.aa = false; }],
      ['Viewscreen paused', () => { PERF_OPT.viewscreen = false; }],
      ['Displays paused', () => { PERF_OPT.screens = 0; }],
      ['Low ×0.75', () => { opt.res = 'low'; }],
      ['All four', () => { opt.aa = false; opt.res = 'low'; PERF_OPT.viewscreen = false; PERF_OPT.screens = 0; }],
    ];
    for (const [name, set] of cases) {
      btn.textContent = `Testing: ${name}…`; Object.assign(opt, keep); apply(); set(); if (name !== 'Your settings') { const v = PERF_OPT.viewscreen, sc = PERF_OPT.screens; apply(); PERF_OPT.viewscreen = v; if (sc === 0) PERF_OPT.screens = 0; }
      await wait(800); out.push([name, await measure(2200)]);
    }
    Object.assign(opt, keep); apply(); save();
    $('pf-res').innerHTML = '<table><tr><td>Test</td><td>fps</td><td>ms</td><td>proc.</td></tr>' + out.map(([nm, r]) => `<tr><td>${nm}</td><td>${Math.round(r.fps)}</td><td>${r.avg.toFixed(1)}</td><td>${r.cpu.toFixed(1)}</td></tr>`).join('') + '</table>';
    btn.textContent = 'Run speed test again'; btn.disabled = false; dyn.testing = false; info();
    window.DEFIANCE_PERF.last = out;
  }
  $('pf-test').addEventListener('click', speedTest);
  window.DEFIANCE_PERF = { opt, apply, speedTest, dyn, dynStep, toggle, el };
})();
