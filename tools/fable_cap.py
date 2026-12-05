# Pictures of the ship from a list of standing spots (Fable, visual pass): python3 tools/fable_cap.py <site> <outdir> <spots.json> [w h]
# spots.json: [[name, deck, x, z, yaw, pitch?, js-to-run-first?], ...]; yaw 0 looks forward (-z), pi aft, pi/2 to port, -pi/2
# to starboard. A width under 900 is taken as a phone. docs/fable/tour-spots.json walks the whole ship.
# Then lay them out: python3 tools/fable_sheet.py <outdir> <sheet.jpg> name1 name2 ...   Run nothing else that uses
# the browser at the same time (the page crashes on a small machine).
import asyncio, sys, os, json
from playwright.async_api import async_playwright
sys.path.insert(0, os.path.join(sys.argv[1], 'tools'))
import check_stations
from check_stations import route
root = sys.argv[1]; check_stations.root = root; out = sys.argv[2]; SPOTS = json.load(open(sys.argv[3]))
os.makedirs(out, exist_ok=True)
W, H = (int(sys.argv[4]), int(sys.argv[5])) if len(sys.argv) > 5 else (960, 540)
CHROME = os.environ.get('CHROME', '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome')
JS = r"""async ([n, x, z, yaw, pitch]) => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  if (LIFT.deck !== n) { window.SANTA_FE_DECKS.go(n); await sleep(400); for (let i = 0; i < 400 && LIFT.deck !== n; i++) await sleep(100); await sleep(1500); }
  player.x = x; player.z = z; player.y = floorH(x, z) + EYE; player.yaw = yaw; player.pitch = pitch || 0.02; walk.vx = walk.vz = 0; await sleep(900);
  return { loc: liftLocation(), calls: renderer.info.render.calls, tris: renderer.info.render.triangles };
}"""
async def run():
  async with async_playwright() as p:
    b = await p.chromium.launch(executable_path=CHROME, args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    pg = await (await b.new_context(viewport={'width': W, 'height': H}, has_touch=W < 900, is_mobile=W < 900, device_scale_factor=2 if W < 900 else 1)).new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:300]))
    if os.environ.get('INIT'): await pg.add_init_script(os.environ['INIT'])
    await pg.route('**/*', route); await pg.goto('https://example.test/')
    await pg.wait_for_function('typeof window.SANTA_FE_HERO === "function" && window.SANTA_FE_BAKED && window.SANTA_FE_DECKS', timeout=240000)
    await pg.evaluate("() => { $('intro').hidden = true; window.footstep = () => {}; }")
    if os.environ.get('DUMP'): print(json.dumps(await pg.evaluate(os.environ['DUMP']))[:6000])
    for name, n, x, z, yaw, *rest in SPOTS:
      try:
        r = await pg.evaluate(JS, [n, x, z, yaw, rest[0] if rest else 0.02])
        if len(rest) > 1: await pg.evaluate(rest[1])
        await pg.wait_for_timeout(1600 if len(rest) > 1 else 1200)
        await pg.screenshot(path=os.path.join(out, name + '.png')); print(name, r, flush=True)
      except Exception as e: print('EXC', name, str(e)[:200], flush=True)
    print('errors:', errs); await b.close()
asyncio.run(run())
