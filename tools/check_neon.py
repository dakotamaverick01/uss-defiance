# The rooms from Neon's patch (Dec 3): Transporter room 1 (Deck 4, fitout.js fxHeroTport1) and the two engineering
# offices (Deck 5, eng.js engBuildOffice). Builds each, counts its meshes and the draw calls from a view inside it,
# checks the transporter room's three stations have look-at targets, and saves a picture of each.
# usage: python3 tools/check_neon.py <site_dir>   (pictures to $SHOTS, default /tmp/neon-shots)
import asyncio, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import check_stations
from check_stations import route, CHROME
from playwright.async_api import async_playwright
check_stations.root = sys.argv[1] if len(sys.argv) > 1 else '.'
# name, lift, deck, stand at [x, z], look at [x, y, z]
VIEWS = [('tport1', 1, 4, [-2.6, 2.2], [-3.0, 0.6, -6.0]), ('tport1-cargo', 1, 4, [-0.5, 1.0], [4.6, 0.4, -4.0]),
  ('office-chief', 2, 5, [3.0, 68.7], [10.5, 1.2, 68.7]), ('office-prop', 2, 5, [-2.4, 68.7], [-8.0, 1.0, 68.0])]
# a room by its id: stand at its centre looking along +x (its screens, in the shared image's new 16:9 slots)
ROOMVIEWS = [('salon', '4-shop03'), ('library', '4-library'), ('lab', '5-lab12')]
CENTRE = r"""(id) => { const n = +id[0]; const R = RK.decks[n] && RK.decks[n].rooms.find((q) => q.s.id === id); if (!R) return null;
  let x = 0, z = 0; R.wp.forEach((p) => { x += p[0]; z += p[1]; }); return [x / R.wp.length, z / R.wp.length]; }"""
STAND = r"""([lift, deck, p, t]) => { $('intro').hidden = true; if (typeof liftPlace === 'function') liftPlace(lift); liftSetDeck(deck); player.x = p[0]; player.z = p[1];
  player.y = floorH(player.x, player.z) + EYE; const dx = t[0] - p[0], dz = t[2] - p[1]; player.yaw = Math.atan2(-dx, -dz); player.pitch = -0.08; walk.vx = walk.vz = 0; }"""
MEASURE = r"""([deck, p, t]) => { const cam = new THREE.PerspectiveCamera(70, 16 / 9, 0.05, 2000), y = floorH(p[0], p[1]) + EYE; cam.position.set(p[0], y, p[1]); cam.lookAt(t[0], y - EYE + t[1], t[2]); cam.updateMatrixWorld();
  scene.updateMatrixWorld(true); renderer.info.autoReset = false; renderer.info.reset(); renderer.setRenderTarget(null); renderer.render(scene, cam);
  const r = { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles }; renderer.info.autoReset = true; return r; }"""
ROOMS = r"""() => { const out = {}; const R = RK.decks[4] && RK.decks[4].rooms.find((q) => q.s.id === '4-tport1');
  out.tport = R ? { built: !!R.g, meshes: R.g ? R.g.children.length : 0, hits: (R.hitList || []).filter((h) => h.st).length, stations: ['tp4:console', 'tp4:cargo', 'tp4:chief'].every((k) => STATIONS[k]) } : null;
  const names = []; scene.traverse((o) => { if (o.isMesh && /office /.test(o.name)) names.push(o.name); }); out.offices = names.length; return out; }"""
async def run():
  async with async_playwright() as p:
    b = await p.chromium.launch(executable_path=CHROME, args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    pg = await (await b.new_context(viewport={'width': 960, 'height': 540})).new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:300]))
    await pg.route('**/*', route); await pg.goto('https://example.test/')
    await pg.wait_for_function('typeof window.SANTA_FE_HERO === "function" && window.SANTA_FE_BAKED', timeout=240000)
    shots = os.environ.get('SHOTS', '/tmp/neon-shots'); os.makedirs(shots, exist_ok=True); bad = 0; rooms = {}
    for name, lift, deck, at, look in VIEWS:
      await pg.evaluate(STAND, [lift, deck, at, look]); await pg.wait_for_timeout(5000)
      if deck == 4 and not rooms: rooms = await pg.evaluate(ROOMS)
      if deck == 5 and 'offices' not in rooms or (deck == 5 and rooms.get('offices') == 0): rooms.update({'offices': (await pg.evaluate(ROOMS))['offices']})
      m = await pg.evaluate(MEASURE, [deck, at, look]); ok = m['calls'] <= 300
      print(('PASS ' if ok else 'FAIL ') + f"{name}: {m['calls']} draw calls, {m['triangles']} triangles from inside"); bad += 0 if ok else 1
      await pg.screenshot(path=os.path.join(shots, name + '.png'))
    for name, rid in ROOMVIEWS:
      n = int(rid[0]); await pg.evaluate(STAND, [1, n, [0, 0], [1, 0, 0]]); await pg.wait_for_timeout(1500)
      c = await pg.evaluate(CENTRE, rid)
      if not c: print('note: no room ' + rid); continue
      for k, look in (('a', [c[0] + 5, 1.0, c[1]]), ('b', [c[0] - 5, 1.0, c[1]])):
        await pg.evaluate(STAND, [1, n, c, look]); await pg.wait_for_timeout(4000); await pg.screenshot(path=os.path.join(shots, f'{name}-{k}.png'))
    t = rooms.get('tport'); ok = bool(t and t['built'] and t['meshes'] <= 40 and t['hits'] == 3 and t['stations'])
    print(('PASS ' if ok else 'FAIL ') + f'Transporter room 1: {t}'); bad += 0 if ok else 1
    ok = 0 < rooms.get('offices', 0) <= 40; print(('PASS ' if ok else 'FAIL ') + f"engineering offices: {rooms.get('offices')} merged meshes"); bad += 0 if ok else 1
    if errs: print('FAIL page errors:', errs); bad += 1
    await b.close(); sys.exit(1 if bad else 0)
asyncio.run(run())
