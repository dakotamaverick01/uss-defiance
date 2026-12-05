# Arboretum check (4-arbor, hero room, Dec 2): it builds as you come to its door, you can walk in and round the loop
# path, the pond stops you but the bridge takes you across, the view stays under the phone budget, no page errors;
# pictures in $SHOTS (default /tmp/arbor-shots).
# usage: python3 tools/check_arbor.py <site_dir>
import asyncio, sys, os
from playwright.async_api import async_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import check_stations
from check_stations import route, CHROME
root = sys.argv[1] if len(sys.argv) > 1 else '.'; check_stations.root = root

JS = r"""async () => {
  const out = [], ok = (n, p, i) => out.push([n, !!p, i === undefined ? '' : String(i)]), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  clock.getDelta = () => 1 / 30; const wait = async (ms) => { const e = elapsed + ms / 1000; while (elapsed < e) await sleep(10); }; // (game time: each frame is 1/30 s, as check_deck4)
  const at = (x, z, yaw) => { player.x = x; player.z = z; player.yaw = yaw || 0; walk.vx = walk.vz = 0; player.y = floorH(x, z) + EYE; player.pitch = 0; };
  const walkTo = async (x, z, ms) => { const e = elapsed + (ms || 6000) / 1000; while (elapsed < e) { const dx = x - player.x, dz = z - player.z; if (Math.hypot(dx, dz) < 0.3) break; player.yaw = Math.atan2(-dx, -dz); keys.KeyW = true; await sleep(30); } keys.KeyW = false; await wait(200); };
  const calls = async () => { await wait(300); const I = renderer.info, r0 = I.reset; I.reset = () => {}; r0.call(I); let f = 0; const tick = () => { f++; if (f < 6) requestAnimationFrame(tick); }; requestAnimationFrame(tick); while (f < 6) await sleep(20); const c = Math.round(I.render.calls / 5), t = Math.round(I.render.triangles / 5); I.reset = r0; return [c, t]; };
  $('intro').hidden = true; window.footstep = () => {};
  liftPlace(1); liftSetDeck(4); await wait(10000);
  const R = RK.decks[4].rooms.find((r) => r.s.id === '4-arbor'); ok('the arboretum is a live room on Deck 4', !!R && !!RK.hero['4-arbor'], R ? R.name : 'none');
  if (!R) return out;
  at(R.x + 1.6, R.z, Math.PI / 2); await wait(2500);
  ok('it builds as you come to its door (' + AR.ms + ' ms)', !!R.g, 'tris ' + R.tris);
  await walkTo(R.x - 1.5, R.z, 5000); ok('walk in through the door', rkIn(R, player.x, player.z) && R.g && R.g.visible, player.x.toFixed(2) + ',' + player.z.toFixed(2));
  const [cx, cz] = AR.c, [la, lb] = AR.loop;
  let lap = true; for (let a = 1.2; a < 1.2 + Math.PI * 2; a += 0.35) { const x = cx + Math.sin(a) * (la - 0.55), z = cz + Math.cos(a) * (lb - 0.55); await walkTo(x, z, 3000);
    if (Math.hypot(player.x - x, player.z - z) > 0.6) { lap = false; ok('the loop path: reached ' + a, false, player.x.toFixed(2) + ',' + player.z.toFixed(2) + ' wanted ' + x.toFixed(2) + ',' + z.toFixed(2)); } }
  if (lap) ok('walk the loop path round the pond', true);
  at(cx + AR.pond[0] + 0.7, cz + 2.5, Math.PI / 2); await walkTo(cx, cz + 2.5, 2500); const edge = cx + AR.pond[0] * Math.sqrt(1 - (2.5 / AR.pond[1]) ** 2); ok('the pond stops you', player.x > edge - 0.5, player.x.toFixed(2) + ' (the edge at ' + edge.toFixed(2) + ')');
  at(cx + AR.pond[0] + 1.0, cz, Math.PI / 2); await walkTo(cx - AR.pond[0] - 1.0, cz, 7000); ok('the bridge takes you across', player.x < cx - AR.pond[0] - 0.5, player.x.toFixed(2) + ',' + player.z.toFixed(2));
  at(R.x - 1.0, R.z, Math.PI / 2); await wait(800); const [c, t] = await calls();
  ok('inside, the view is under the phone budget (' + c + ' draws, ' + t + ' triangles, all passes)', c < 300 && t < 300000);
  return out;
}"""
SHOTS = [('arbor-door', 'at(R.x - 0.8, R.z, Math.PI / 2); player.pitch = 0.02;'),
         ('arbor-pond', 'at(AR.c[0] - 3.4, AR.c[1] - 6.2, Math.atan2(-3.4, -6.2)); player.pitch = -0.15;'),
         ('arbor-up', 'at(AR.c[0] + 3.4, AR.c[1] + 6.2, Math.atan2(3.4, 6.2)); player.pitch = 0.3;')]

async def run():
  async with async_playwright() as p:
    b = await p.chromium.launch(executable_path=CHROME, args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    pg = await (await b.new_context(viewport={'width': 960, 'height': 540})).new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:300])); pg.on('console', lambda m: errs.append('console: ' + m.text[:300]) if m.type == 'error' else None)
    await pg.route('**/*', route); await pg.goto('https://example.test/')
    await pg.wait_for_function('typeof window.SANTA_FE_HERO === "function" && window.SANTA_FE_BAKED', timeout=240000)
    res = await pg.evaluate(JS)
    shots = os.environ.get('SHOTS', '/tmp/arbor-shots'); os.makedirs(shots, exist_ok=True)
    for name, js in SHOTS:
      await pg.evaluate("async () => { const R = RK.decks[4].rooms.find((r) => r.s.id === '4-arbor'); const at = (x, z, yaw) => { player.x = x; player.z = z; player.yaw = yaw || 0; walk.vx = walk.vz = 0; player.y = floorH(x, z) + EYE; player.pitch = 0; }; " + js + " }")
      await pg.wait_for_timeout(1800); await pg.screenshot(path=os.path.join(shots, name + '.png')); print('shot', name)
    await b.close(); bad = 0
    for n, okk, info in res: print(('PASS ' if okk else 'FAIL ') + n + (f'  [{info}]' if info else '')); bad += 0 if okk else 1
    if errs: print('page errors:', errs[:10]); bad += 1
    print(f'{len(res) - bad}/{len(res)} passed'); sys.exit(1 if bad else 0)
asyncio.run(run())
