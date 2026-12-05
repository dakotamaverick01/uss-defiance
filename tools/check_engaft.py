# Main engineering's aft spaces (voids.js VD_ENG, Dec 2), in game time (as check_arbor): on Deck 6 you walk from main
# engineering's aft end through the new opening, down the fusion plant's aisle and into the impulse room's floor; on
# Deck 5 from the upper gallery's aft end through its opening, down the aft passage into the impulse room's gallery, and
# its railing stops you at the opening; the readout names each space; the views are under the phone budget; no errors.
# Pictures in $SHOTS (default /tmp/engaft-shots).
# usage: python3 tools/check_engaft.py <site_dir>
import asyncio, sys, os
from playwright.async_api import async_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import check_stations
from check_stations import route, CHROME
root = sys.argv[1] if len(sys.argv) > 1 else '.'; check_stations.root = root

JS = r"""async () => {
  const out = [], ok = (n, p, i) => out.push([n, !!p, i === undefined ? '' : String(i)]), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  clock.getDelta = () => 1 / 30; const wait = async (ms) => { const e = elapsed + ms / 1000; while (elapsed < e) await sleep(10); };
  const walkTo = async (x, z, ms) => { const e = elapsed + (ms || 8000) / 1000; while (elapsed < e) { const dx = x - player.x, dz = z - player.z; if (Math.hypot(dx, dz) < 0.3) break; player.yaw = Math.atan2(-dx, -dz); keys.KeyW = true; await sleep(30); } keys.KeyW = false; await wait(200); return [+player.x.toFixed(2), +(player.z + 64).toFixed(2)]; };
  const calls = async () => { await wait(300); const I = renderer.info, r0 = I.reset; I.reset = () => {}; r0.call(I); let f = 0; const tick = () => { f++; if (f < 6) requestAnimationFrame(tick); }; requestAnimationFrame(tick); while (f < 6) await sleep(20); const c = Math.round(I.render.calls / 5), t = Math.round(I.render.triangles / 5); I.reset = r0; return [c, t]; };
  const label = () => { const n = LIFT.deck; const r = deckOf(n).rooms().find((q) => q.test ? q.test(player.x, player.z) : player.x > q.x0 && player.x < q.x1 && player.z > q.z0 && player.z < q.z1); return r ? r.label : ''; };
  const shots = []; $('intro').hidden = true; window.footstep = () => {};
  DEFIANCE_DECKS.go(6); await wait(9000);
  ok('the aft spaces are built with engineering', VD_ENGB.built && VD_ENGB.g.children.length > 5, VD_ENGB.ms + ' ms, ' + (VD_ENGB.g ? VD_ENGB.g.children.length : 0) + ' meshes');
  // Deck 6: engineering's aft end (m 163.5) → the fusion plant → the impulse room
  DEFIANCE_DECKS.go(6, { x: 0, z: 163.3 - 64, yaw: Math.PI }); await wait(800);
  let p = await walkTo(0, 168.5 - 64); ok('Deck 6: through main engineering’s aft wall into the fusion plant', p[1] > 167.5, p.join(','));
  ok('Deck 6: the readout says Fusion plant', label() === 'Fusion plant', label());
  player.yaw = Math.PI; let [c, t] = await calls(); ok(`Deck 6: the fusion plant, ${c} draws, ${t} triangles`, c < 300 && t < 300000); shots.push(['fusion', 6, player.x, player.z, player.yaw, -0.05]);
  p = await walkTo(0, 184.8 - 64); ok('Deck 6: down the fusion plant’s aisle', p[1] > 184, p.join(','));
  p = await walkTo(0, 189.5 - 64); ok('Deck 6: on into the impulse room', p[1] > 188.8, p.join(',')); ok('Deck 6: the readout says the impulse room', /Impulse/.test(label()), label());
  player.yaw = Math.PI; player.pitch = 0.3; [c, t] = await calls(); ok(`Deck 6: the impulse room, ${c} draws, ${t} triangles`, c < 300 && t < 300000); shots.push(['impulse6', 6, player.x, player.z, player.yaw, 0.3]); player.pitch = 0;
  // Deck 5: the upper gallery's aft end → the aft passage → the impulse gallery
  DEFIANCE_DECKS.go(5); await wait(4000);
  DEFIANCE_DECKS.go(5, { x: 0, z: 153.5 - 64, yaw: Math.PI }); await wait(800);
  p = await walkTo(0, 158.5 - 64); ok('Deck 5: through the upper gallery’s aft wall into the aft passage', p[1] > 157.5, p.join(','));
  ok('Deck 5: the readout says Aft engineering passage', label() === 'Aft engineering passage', label());
  p = await walkTo(0, 187.4 - 64, 14000); ok('Deck 5: down the passage into the impulse gallery', p[1] > 186.8, p.join(','));
  player.yaw = Math.PI; player.pitch = -0.45; [c, t] = await calls(); ok(`Deck 5: looking down into the impulse room, ${c} draws, ${t} triangles`, c < 300 && t < 300000); shots.push(['impulse5', 5, player.x, player.z, player.yaw, -0.45]); player.pitch = 0;
  p = await walkTo(0, 191 - 64, 5000); ok('Deck 5: the railing stops you at the opening', p[1] < 190.2, p.join(',')); // (the opening starts about m 189.5 once fitted inside the hull's taper)
  window.EA_SHOTS = shots; return out;
}"""

async def run():
  async with async_playwright() as p:
    b = await p.chromium.launch(executable_path=CHROME, args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    pg = await (await b.new_context(viewport={'width': 960, 'height': 540})).new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:300])); pg.on('console', lambda m: errs.append('console: ' + m.text[:300]) if m.type == 'error' else None)
    await pg.route('**/*', route); await pg.goto('https://example.test/')
    await pg.wait_for_function('typeof window.DEFIANCE_HERO === "function" && window.DEFIANCE_BAKED && window.DEFIANCE_HUDX', timeout=240000)
    res = await pg.evaluate(JS)
    shots = os.environ.get('SHOTS', '/tmp/engaft-shots'); os.makedirs(shots, exist_ok=True)
    for id, n, x, z, yaw, pitch in (await pg.evaluate('window.EA_SHOTS')):
      await pg.evaluate("""([n, x, z, yaw, pitch]) => { DEFIANCE_DECKS.go(n, { x, z, yaw }); player.pitch = pitch; }""", [n, x, z, yaw, pitch])
      await pg.wait_for_timeout(3000); await pg.screenshot(path=os.path.join(shots, id + '.png')); print('shot', id)
    await b.close(); bad = 0
    for n, okk, info in res: print(('PASS ' if okk else 'FAIL ') + n + (f'  [{info}]' if info else '')); bad += 0 if okk else 1
    if errs: print('page errors:', errs[:10]); bad += 1
    print(f'{len(res) - bad}/{len(res)} passed'); sys.exit(1 if bad else 0)
asyncio.run(run())
