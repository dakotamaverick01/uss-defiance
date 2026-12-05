# Opened showpiece rooms check (fitout.js, Dec 2): on one deck, every room fitout.js opens is a live room; each builds as
# you come to its door, and standing just inside it the view is under the phone budget (300 draws, 300,000 triangles);
# (measured about 3 m in, where the door has shut behind you and shut.js hides the deck outside); for a sample (WALK, Designer's pick: spot-checks) you walk in through the door from the corridor in game time, as
# check_arbor. No page errors. Pictures of the walked rooms in $SHOTS (default /tmp/fitout-shots).
# ONLY=id,id limits it to those rooms.
# usage: DECK=4 WALK=4-library,4-pool,4-theatre python3 tools/check_fitout.py <site_dir>
import asyncio, sys, os, json
from playwright.async_api import async_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import check_stations
from check_stations import route, CHROME
root = sys.argv[1] if len(sys.argv) > 1 else '.'; check_stations.root = root
DECK = int(os.environ.get('DECK', '4')); ONLY = [w for w in os.environ.get('ONLY', '').split(',') if w]; WALK = [w for w in os.environ.get('WALK', '').split(',') if w]

JS = r"""async ([deck, walkIds, only]) => {
  const out = [], ok = (n, p, i) => out.push([n, !!p, i === undefined ? '' : String(i)]), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  clock.getDelta = () => 1 / 30; const wait = async (ms) => { const e = elapsed + ms / 1000; while (elapsed < e) await sleep(10); };
  const at = (x, z, yaw) => { player.x = x; player.z = z; player.yaw = yaw || 0; walk.vx = walk.vz = 0; player.y = floorH(x, z) + EYE; player.pitch = 0; };
  const walkTo = async (x, z, ms) => { const e = elapsed + (ms || 6000) / 1000; while (elapsed < e) { const dx = x - player.x, dz = z - player.z; if (Math.hypot(dx, dz) < 0.3) break; player.yaw = Math.atan2(-dx, -dz); keys.KeyW = true; await sleep(30); } keys.KeyW = false; await wait(200); };
  const calls = async () => { await wait(300); const I = renderer.info, r0 = I.reset; I.reset = () => {}; r0.call(I); let f = 0; const tick = () => { f++; if (f < 6) requestAnimationFrame(tick); }; requestAnimationFrame(tick); while (f < 6) await sleep(20); const c = Math.round(I.render.calls / 5), t = Math.round(I.render.triangles / 5); I.reset = r0; return [c, t]; };
  $('intro').hidden = true; window.footstep = () => {};
  SANTA_FE_DECKS.go(deck); await wait(10000);
  const ids = Object.keys(RK_FX.rooms).filter((id) => id.startsWith(deck + '-') && (!only.length || only.includes(id))), D = RK.decks[deck];
  const rows = [];
  for (const id of ids) {
    const R = D && D.rooms.find((r) => r.s.id === id); if (!R) { ok(id + ' is a live room', false, 'not found'); continue; }
    const nIn = [-R.d.n[1], -R.d.n[0]], f = (k) => [R.x + nIn[0] * k, R.z + nIn[1] * k];
    const o = f(-1.4); at(o[0], o[1], Math.atan2(-nIn[0], -nIn[1])); await wait(1500);
    if (!R.g) { ok(id + ' builds as you come to its door', false, 'not built'); continue; }
    let inside = false;
    const deep = [3.0, 2.6, 2.2, 1.8].map(f).find((q) => rkIn(R, q[0], q[1]) && !R.obs.some((o) => Math.hypot(o.x - q[0], o.z - q[1]) < o.r + 0.35)) || f(1.8);
    if (walkIds.includes(id)) { const p = deep; await walkTo(p[0], p[1], 6000); await wait(1300); inside = rkIn(R, player.x, player.z) && R.g.visible;
      ok(id + ': walk in through the door from the corridor', inside, player.x.toFixed(2) + ',' + player.z.toFixed(2)); }
    else { const p = deep; at(p[0], p[1], Math.atan2(-nIn[0], -nIn[1])); await wait(1500); inside = rkIn(R, player.x, player.z) && R.g.visible; }
    const [c, t] = await calls();
    rows.push([id, R.kind, R.ms, Math.round(R.tris), c, t, (R.fit || []).length + (R.isl || []).length, R.pool ? 'pool' : '']);
    ok(`${id} (${R.name}): built in ${R.ms} ms, ${Math.round(R.tris)} room triangles; inside ${c} draws, ${t} triangles`, inside && c < 300 && t < 300000, inside ? '' : 'not inside');
  }
  window.FX_ROWS = rows; return out;
}"""

async def run():
  async with async_playwright() as p:
    b = await p.chromium.launch(executable_path=CHROME, args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    pg = await (await b.new_context(viewport={'width': 960, 'height': 540})).new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:300])); pg.on('console', lambda m: errs.append('console: ' + m.text[:300]) if m.type == 'error' else None)
    await pg.route('**/*', route); await pg.goto('https://example.test/')
    await pg.wait_for_function('typeof window.SANTA_FE_HERO === "function" && window.SANTA_FE_BAKED && window.SANTA_FE_HUDX', timeout=240000)
    res = await pg.evaluate(JS, [DECK, WALK, ONLY])
    shots = os.environ.get('SHOTS', '/tmp/fitout-shots'); os.makedirs(shots, exist_ok=True)
    for id in WALK:
      await pg.evaluate("""(id) => { const R = RK.decks[LIFT.deck].rooms.find((r) => r.s.id === id); if (!R) return; const nIn = [-R.d.n[1], -R.d.n[0]];
        player.x = R.x + nIn[0] * 0.9; player.z = R.z + nIn[1] * 0.9; player.yaw = Math.atan2(-nIn[0], -nIn[1]); walk.vx = walk.vz = 0; player.y = floorH(player.x, player.z) + EYE; player.pitch = -0.12; }""", id)
      await pg.wait_for_timeout(2000); await pg.screenshot(path=os.path.join(shots, id + '.png')); print('shot', id)
    rows = await pg.evaluate('window.FX_ROWS')
    await b.close(); bad = 0
    for n, okk, info in res: print(('PASS ' if okk else 'FAIL ') + n + (f'  [{info}]' if info else '')); bad += 0 if okk else 1
    print(json.dumps(rows))
    if errs: print('page errors:', errs[:10]); bad += 1
    print(f'{len(res) - bad}/{len(res)} passed'); sys.exit(1 if bad else 0)
asyncio.run(run())
