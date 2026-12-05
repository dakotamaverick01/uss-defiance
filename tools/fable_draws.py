# What is being drawn in a view, and whose it is: one line per (object name | material | top group), most draws first.
# Use it when a view is over budget, to find what to merge or cull. (Fable, visual pass; reads the same views as
# tools/check_budget.py.)
# usage: python3 tools/fable_draws.py <site_dir> "<view name from check_budget.VIEWS>"      e.g. "6 transporter"
import asyncio, sys, os, re, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import check_stations
from check_stations import route, CHROME
from playwright.async_api import async_playwright
root = sys.argv[1]; check_stations.root = root; view = sys.argv[2]
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'check_budget.py')).read()
VIEWS = eval(re.search(r'^VIEWS = (\{.*?\})\s*(#|$)', src, re.M).group(1)); P, T = VIEWS[view]; N = int(view.split(' ')[0])
JS = r"""([n, p, t]) => { const cam = new THREE.PerspectiveCamera(70, 16 / 9, 0.05, 2000);
  if (typeof liftPlace === 'function') liftPlace(n >= 5 ? 2 : 1); player.x = p[0]; player.z = p[2]; if (n === 8) { liftSetDeck(7); engSwitch(8); } else liftSetDeck(n);
  scene.updateMatrixWorld(true); cam.position.set(...p); cam.lookAt(...t); cam.updateMatrixWorld(); const tally = {};
  scene.traverse((o) => { if (o.isMesh || o.isLine || o.isPoints || o.isSprite) { const old = o.onBeforeRender; o.onBeforeRender = function (r, s, c, g, m) {
    let top = o; while (top.parent && top.parent !== scene) top = top.parent; const mm = m || o.material;
    const key = (o.name || (o.parent && o.parent.name) || '(unnamed)') + ' | ' + (mm.name || (mm.map ? 'map' : '') + (mm.vertexColors ? 'vc' : '') + (mm.color ? '#' + mm.color.getHexString() : '')) + (o.isInstancedMesh ? ' x' + o.count : '') + ' | ' + (top.name || top.type);
    tally[key] = (tally[key] || 0) + 1; if (old) old.apply(this, arguments); }; } });
  renderer.info.autoReset = false; renderer.info.reset(); renderer.setRenderTarget(null); renderer.render(scene, cam);
  return { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, tally }; }"""
async def run():
  async with async_playwright() as p:
    b = await p.chromium.launch(executable_path=CHROME, args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    pg = await (await b.new_context(viewport={'width': 1280, 'height': 720})).new_page(); pg.on('pageerror', lambda e: print('ERR', str(e)[:300]))
    await pg.route('**/*', route); await pg.goto('https://example.test/')
    await pg.wait_for_function('typeof window.SANTA_FE_HERO === "function" && window.SANTA_FE_BAKED', timeout=240000)
    r = await pg.evaluate(JS, [N, P, T]); await b.close()
    print(f"Deck {view}: {r['calls']} draw calls, {r['triangles']} triangles")
    for k, v in sorted(r['tally'].items(), key=lambda x: (-x[1], x[0])): print(f'{v:4d}  {k}')
asyncio.run(run())
