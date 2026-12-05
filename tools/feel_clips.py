# Sound clips of the ship's spaces, played by the game's own sound code (js/sound.js soundGraph, js/feel.js) into
# files instead of the speakers, so the owner can hear a change before it goes in. (Fable, feel track.)
# Each clip is a short script: which space you are in over time, how far the warp core is, and what happens (steps,
# doors). Writes <outdir>/<name>.wav, and .mp3 if ffmpeg is there; prints each clip's level so a silent or clipped
# one shows up.   usage: python3 tools/feel_clips.py <site_dir> <outdir> [clip name ...]
import asyncio, sys, os, base64, struct, subprocess, shutil, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import check_stations
from check_stations import route, CHROME
from playwright.async_api import async_playwright
root = sys.argv[1]; check_stations.root = root; outdir = sys.argv[2]; only = sys.argv[3:]
# a clip: seconds long, then [time, what] rows. what: {key, d, core, open, warp, stir, tp} sets where you are (numbers glide to
# the next row's); {walk: 'carpet'|'tile'|'plate'|None} starts or stops footsteps; {door: [opening, heavy, vol, pan]};
# {alert: 'red'|'green'}, {call: 'js'} for anything else (part 3's ship-wide sounds).
CLIPS = {
  'corridor': [16, [0, {'key': 'corr', 'd': 92}], [1, {'walk': 'carpet'}], [6.2, {'door': [1, 0, 0.06, 0.6]}], [9.6, {'door': [0, 0, 0.05, 0.4]}], [11, {'walk': None}]],
  'engineering': [22, [0, {'key': 'corrE', 'd': 42}], [0.5, {'walk': 'plate'}], [6.5, {'key': 'corrE', 'd': 20}], [6.6, {'door': [1, 1, 0.1, 0]}],
                  [7.6, {'key': 'eng', 'd': 16, 'core': 0, 'open': 1}], [10.4, {'door': [0, 1, 0.07, 0]}], [10.5, {'open': 1}], [11, {'open': 0}], [13.5, {'key': 'eng', 'd': 2, 'core': 1}], [13.5, {'walk': None}]],
  'cabin': [16, [0, {'key': 'corr', 'd': 92}], [0.5, {'walk': 'carpet'}], [3.4, {'door': [1, 0, 0.1, 0]}], [4.4, {'key': 'cabin', 'd': 92, 'open': 1}], [6.0, {'walk': None}],
            [6.6, {'door': [0, 0, 0.09, 0]}], [6.7, {'open': 1}], [7.2, {'open': 0}]],
  'cic': [16, [0, {'key': 'cic', 'd': 30, 'open': 0}]],
  'lounge': [16, [0, {'key': 'lounge', 'd': 95, 'open': 0}]],
  'transporter': [14, [0, {'key': 'tport', 'd': 32, 'open': 0}]],
  'sickbay': [14, [0, {'key': 'med', 'd': 110, 'open': 0}]],
  'bridge': [12, [0, {'key': 'bridge', 'd': 120}]],
  # part 3, the ship reacting: a drill called while you stand in the CIC (the PA call, the room stirring, three hits, the
  # stand-down), and a transport heard in the transporter room (FEEL_CLIP is the rig the clip plays through)
  'drill': [18, [0, {'key': 'cic', 'd': 30, 'open': 0, 'stir': 0}], [1.5, {'call': "FEEL_CLIP.call('drill')"}], [1.6, {'stir': 0}], [3.5, {'stir': 0.8}], [5, {'call': 'FEEL_CLIP.thud(0.3, -0.4)'}],
            [8.1, {'call': 'FEEL_CLIP.thud(0.3, 0.5)'}], [10.6, {'call': 'FEEL_CLIP.thud(0.3, 0)'}], [13, {'call': "FEEL_CLIP.call('secure')"}], [13.1, {'stir': 0.8}], [16, {'stir': 0}]],
  'transport': [12, [0, {'key': 'tport', 'd': 32, 'open': 0, 'tp': 0}], [2, {'call': 'whoosh(true); beep([440, 660, 990], 0.12, 0.035)'}], [2.05, {'tp': 0}], [3, {'tp': 1}], [5, {'tp': 1}], [6.5, {'tp': 0}], [6.6, {'call': 'beep([880, 1320], 0.09, 0.04)'}]],
  'before': [12, [0, {'key': 'old'}], [1, {'walk': 'carpet'}], [8, {'walk': None}]],
}
JS = r"""async ([secs, rows, sr]) => {
  const ctx = new OfflineAudioContext(2, Math.ceil(secs * sr), sr), keep = [AC, master, noiseBuf, soundOn, typeof sndOut !== 'undefined' ? sndOut : null]; soundOn = true;
  const old = rows.some((r) => r[1].key === 'old'), fr = typeof feelRig === 'function' ? feelRig : null; if (old) window.feelRig = undefined; // 'old': the hum and air before feel.js
  const W = soundGraph(ctx); if (old && fr) window.feelRig = fr; window.FEEL_CLIP = W.rig; AC = ctx; master = W.bus; noiseBuf = W.noise;
  const S = { key: 'corr', o: { d: 60, core: 0, open: 0, warp: 0, stir: 0, tp: 0 }, to: null, walk: null, step: 0 }, q = rows.slice().sort((a, b) => a[0] - b[0]); let qi = 0, last = 0;
  const num = ['d', 'core', 'open', 'warp', 'stir', 'tp'];
  const tick = (t) => { const dt = t - last; last = t;
    while (qi < q.length && q[qi][0] <= t + 1e-6) { const e = q[qi++][1];
      if (e.key) S.key = e.key; num.forEach((k) => { if (e[k] != null) S.o[k] = e[k]; });
      S.to = null; for (let j = qi; j < q.length; j++) if (num.some((k) => q[j][1][k] != null)) { S.to = q[j]; break; }
      if ('walk' in e) S.walk = e.walk; if (e.door && W.rig) W.rig.door(...e.door); if (e.alert) setAlert(e.alert); if (e.call) (0, eval)(e.call); }
    if (S.to && S.to[0] > t) num.forEach((k) => { const v = S.to[1][k]; if (v != null) S.o[k] += (v - S.o[k]) * Math.min(1, dt / (S.to[0] - t + dt)); });
    if (S.walk) { S.step -= dt; if (S.step <= 0) { S.step = 0.52; footstep(S.walk, 0.8); } }
    if (W.rig) { W.rig.set(feelMix(S.key, S.o), t === 0 ? 0.001 : 0.3); W.rig.chat(S.key, dt); } };
  for (let t = 0.1; t < secs - 0.05; t += 0.1) { const tt = Math.round(t * 10) / 10; ctx.suspend(tt).then(() => { try { tick(tt); } catch (e) { console.error(String(e)); } ctx.resume(); }); }
  tick(0); const buf = await ctx.startRendering(); [AC, master, noiseBuf, soundOn] = keep; if (keep[4]) sndOut = keep[4];
  const L = buf.getChannelData(0), Rr = buf.getChannelData(1), pcm = new Int16Array(L.length * 2); let pk = 0;
  for (let i = 0; i < L.length; i++) { pk = Math.max(pk, Math.abs(L[i]), Math.abs(Rr[i])); pcm[2 * i] = Math.max(-1, Math.min(1, L[i])) * 32767; pcm[2 * i + 1] = Math.max(-1, Math.min(1, Rr[i])) * 32767; }
  const u8 = new Uint8Array(pcm.buffer); let s = ''; for (let i = 0; i < u8.length; i += 32768) s += String.fromCharCode.apply(null, u8.subarray(i, i + 32768));
  return { peak: pk, b64: btoa(s) }; }"""
def wav(path, pcm, sr):
  with open(path, 'wb') as f: f.write(b'RIFF' + struct.pack('<I', 36 + len(pcm)) + b'WAVEfmt ' + struct.pack('<IHHIIHH', 16, 1, 2, sr, sr * 4, 4, 16) + b'data' + struct.pack('<I', len(pcm)) + pcm)
async def run():
  os.makedirs(outdir, exist_ok=True); sr = 44100
  async with async_playwright() as p:
    b = await p.chromium.launch(executable_path=CHROME, args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    pg = await (await b.new_context(viewport={'width': 640, 'height': 360})).new_page(); pg.on('pageerror', lambda e: print('ERR', str(e)[:300])); pg.on('console', lambda m: m.type == 'error' and print('console:', m.text[:300]))
    await pg.route('**/*', route); await pg.goto('https://example.test/')
    await pg.wait_for_function('typeof window.SANTA_FE_HERO === "function" && window.SANTA_FE_BAKED', timeout=240000)
    for name, c in CLIPS.items():
      if only and name not in only: continue
      r = await pg.evaluate(JS, [c[0], c[1:], sr]); pcm = base64.b64decode(r['b64']); path = os.path.join(outdir, name + '.wav'); wav(path, pcm, sr)
      n = len(pcm) // 2; v = struct.unpack('<%dh' % n, pcm); rms = math.sqrt(sum(x * x for x in v[::7]) / (n / 7)) / 32768
      print(f"{name}: {c[0]} s, peak {20 * math.log10(max(r['peak'], 1e-6)):.1f} dB, average {20 * math.log10(max(rms, 1e-6)):.1f} dB")
      if shutil.which('ffmpeg'): subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', path, '-codec:a', 'libmp3lame', '-b:a', '160k', path[:-4] + '.mp3'])
    await b.close()
asyncio.run(run())
