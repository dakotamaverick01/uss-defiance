# Draw-call and triangle budget per deck (roadmap F3). Loads the ship headless, stands on each built deck, draws one
# frame of the scene from a typical viewpoint and reads the renderer's counters. Fails if a deck is over budget.
# usage: python3 tools/check_budget.py <site_dir> [--compare]   (--compare also loads it unbatched, for before/after)
import asyncio, sys, os
from playwright.async_api import async_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import check_stations
from check_stations import route, CHROME
root = sys.argv[1] if len(sys.argv) > 1 else '.'; check_stations.root = root
# desktop limits per deck (fail above them); the target for every deck is 450 draw calls (roadmap F3; after part 2 the
# bridge is about 290 and Deck 2 about 360). Tighten once Designer's Mac and a phone are measured.
BUDGET = {'1': {'calls': 450, 'triangles': 450000}, '2': {'calls': 450, 'triangles': 450000}, '3': {'calls': 450, 'triangles': 450000}, '4': {'calls': 450, 'triangles': 450000}, '6': {'calls': 450, 'triangles': 450000}, '7': {'calls': 450, 'triangles': 450000}, '8': {'calls': 450, 'triangles': 450000}}
TARGET = 450
VIEWS = {'8 bay': ([0, -22.9, 104.5], [0, -23.4, 120]), '7 bay gallery': ([9.5, -19.4, 108], [0, -22, 118]), '1': ([0, 1.7, 3.2], [0, 1.4, -6]), '2': ([1.3, -1.9, 3.6], [1.0, -2.6, 16]), '3': ([0.4, -5.4, 4.0], [0, -5.6, 40]), '3 sickbay': ([-13.0, -5.4, -4.0], [-6.0, -5.9, 3.6]), '3 shield bay': ([8.0, -5.4, -8.2], [8.0, -5.9, -20.0]), '3 lab': ([2.0, -5.4, 4.2], [12.0, -5.9, 2.0]), '7 engineering': ([-3.2, -19.4, 67.2], [0, -17.6, 82]), '6 gallery': ([8.6, -15.9, 72.5], [-1, -16.8, 85]), '7 cic': ([2.4, -19.4, 59.4], [-0.5, -20.0, 48.4]), '6 transporter': ([1.6, -15.9, 59.4], [0, -16.6, 50.0]), '4 mess': ([-2.6, -8.8, 5.4], [0.5, -9.4, -6.0]), '4 lounge': ([-1.6, -8.85, 15.2], [-8.0, -9.5, 13.0]), '4 gym': ([2.0, -8.85, 13.4], [7.0, -9.4, 8.0])}  # Deck 3: from the lift lobby, looking aft down the spoke; the shield bay and the medical lab from their doors (the fit-out); and across sickbay's ward from bed 8. Main engineering (Lift 2): its main floor looking aft at the core, and across the well from Deck 6's gallery (all three levels in view); and the CIC from its door
MEASURE = r"""(views) => { const out = {}; const cam = new THREE.PerspectiveCamera(70, 16 / 9, 0.05, 2000);
  for (const [n, [p, t]] of Object.entries(views)) { if (typeof liftPlace === 'function') liftPlace(parseInt(n) >= 5 ? 2 : 1); player.x = p[0]; player.z = p[2]; if (parseInt(n) === 8) { liftSetDeck(7); engSwitch(8); } else liftSetDeck(parseInt(n)); scene.updateMatrixWorld(true); cam.position.set(...p); cam.lookAt(...t); cam.updateMatrixWorld(); if (parseInt(n) === 3 && typeof d3Cull === 'function') { D3.cullRoom = undefined; d3Cull(cam.position); } // as the render loop does each frame
    renderer.info.autoReset = false; renderer.info.reset(); renderer.setRenderTarget(null); renderer.render(scene, cam);
    out[n] = { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles }; renderer.info.autoReset = true; }
  if (typeof liftPlace === 'function') liftPlace(1); liftSetDeck(1); return { decks: out, batch: typeof BATCH !== 'undefined' ? BATCH : null }; }"""
async def load(p, nobatch):
  b = await p.chromium.launch(executable_path=CHROME, args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
  pg = await (await b.new_context(viewport={'width': 1280, 'height': 720})).new_page(); errs = []
  pg.on('pageerror', lambda e: errs.append(str(e)[:300]))
  if nobatch: await pg.add_init_script('window.SANTA_FE_NO_BATCH = 1;')
  await pg.route('**/*', route); await pg.goto('https://example.test/')
  await pg.wait_for_function('typeof window.SANTA_FE_HERO === "function" && window.SANTA_FE_BAKED', timeout=240000)
  r = await pg.evaluate(MEASURE, VIEWS); await b.close(); return r, errs
async def run():
  async with async_playwright() as p:
    bad = 0
    if '--compare' in sys.argv:
      r0, _ = await load(p, True)
      for n, v in r0['decks'].items(): print(f'unbatched Deck {n}: {v["calls"]} draw calls, {v["triangles"]} triangles')
    r, errs = await load(p, False)
    if r['batch']:
      print(f"batched: {r['batch']['before']} parts into {r['batch']['after']} objects")
      for k, v in (r['batch'].get('passes') or {}).items(): print(f"  {k}: {v['before']} into {v['after']}")
    for n, v in r['decks'].items():
      B = BUDGET[n.split(' ')[0]]; ok = v['calls'] <= B['calls'] and v['triangles'] <= B['triangles']; bad += 0 if ok else 1
      print(('PASS ' if ok else 'FAIL ') + f'Deck {n}: {v["calls"]} draw calls (limit {B["calls"]}, target {TARGET}), {v["triangles"]} triangles (limit {B["triangles"]})')
    if errs: print('FAIL page errors:', errs); bad += 1
    sys.exit(1 if bad else 0)
asyncio.run(run())
