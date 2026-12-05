# The tall rooms as open voids (voids.js, Dec 2): on every level of every void, you walk in through the door from the
# corridor in game time (as check_arbor); the room holds the other levels' geometry (you can see down or up); on a
# gallery, walking at the opening stops at the railing; standing inside, the view looking across the void is under the
# phone budget (300 draws, 300,000 triangles). No page errors. Pictures in $SHOTS (default /tmp/void-shots): each
# level looking into the void.
# usage: VOIDS=sports,hangar python3 tools/check_voids.py <site_dir>   (default: all)
import asyncio, sys, os, json
from playwright.async_api import async_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import check_stations
from check_stations import route, CHROME
root = sys.argv[1] if len(sys.argv) > 1 else '.'; check_stations.root = root
ONLY = [w for w in os.environ.get('VOIDS', '').split(',') if w]

JS = r"""async ([only]) => {
  const out = [], ok = (n, p, i) => out.push([n, !!p, i === undefined ? '' : String(i)]), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  clock.getDelta = () => 1 / 30; const wait = async (ms) => { const e = elapsed + ms / 1000; while (elapsed < e) await sleep(10); };
  const walkTo = async (x, z, ms) => { const e = elapsed + (ms || 6000) / 1000; while (elapsed < e) { const dx = x - player.x, dz = z - player.z; if (Math.hypot(dx, dz) < 0.3) break; player.yaw = Math.atan2(-dx, -dz); keys.KeyW = true; await sleep(30); } keys.KeyW = false; await wait(200); };
  const calls = async () => { await wait(300); const I = renderer.info, r0 = I.reset; I.reset = () => {}; r0.call(I); let f = 0; const tick = () => { f++; if (f < 6) requestAnimationFrame(tick); }; requestAnimationFrame(tick); while (f < 6) await sleep(20); const c = Math.round(I.render.calls / 5), t = Math.round(I.render.triangles / 5); I.reset = r0; return [c, t]; };
  $('intro').hidden = true; window.footstep = () => {}; const shots = [];
  for (const V of VOIDS) { if (only.length && !only.includes(V.key)) continue;
    for (const n of V.levels) { const id = V.ids[n];
      SANTA_FE_DECKS.go(n); await wait(9000);
      const D = RK.decks[n], R = D && D.rooms.find((r) => r.s.id === id); if (!R) { ok(`${id}: a room with a door`, false, 'no room'); continue; }
      const nIn = [-R.d.n[1], -R.d.n[0]], f = (k) => [R.x + nIn[0] * k, R.z + nIn[1] * k], o = f(-1.4);
      SANTA_FE_DECKS.go(n, { x: o[0], z: o[1], yaw: Math.atan2(-nIn[0], -nIn[1]) }); await wait(1500);
      if (!R.g) { ok(`${id}: builds at its door`, false, 'not built'); continue; }
      const p = [3.0, 2.6, 2.2, 1.8].map(f).find((q) => rkIn(R, q[0], q[1]) && !R.obs.some((o) => Math.hypot(o.x - q[0], o.z - q[1]) < o.r + 0.35)) || f(1.8); await walkTo(p[0], p[1], 7000); await wait(1500);
      const inside = rkIn(R, player.x, player.z) && R.g.visible; ok(`${id}: walk in through the door`, inside, player.x.toFixed(2) + ',' + player.z.toFixed(2));
      // the other levels are in this room: vertices at their heights
      let ys = new Set(); R.g.traverse((m) => { const P = m.geometry && m.geometry.attributes.position; if (!P) return; for (let i = 0; i < P.count; i += 50) ys.add(Math.round((P.getY(i)) / STD.deck)); });
      const want = V.levels.map((L) => Math.round((deckY(L) - deckY(n)) / STD.deck)), has = want.every((w) => ys.has(w) || ys.has(w - 1) || ys.has(w + 1));
      ok(`${id}: holds every level of the space (${V.levels.join(', ')})`, has, [...ys].join(','));
      // look into the void (its opening's middle)
      const hole = V.holes[n] || V.holes[V.levels.find((L) => V.holes[L])], hc = hole ? [(hole[2] + hole[3]) / 2, (hole[0] + hole[1]) / 2 - 64] : [R.x, R.z];
      player.yaw = Math.atan2(-(hc[0] - player.x), -(hc[1] - player.z)); player.pitch = V.holes[n] ? -0.45 : (V.levels.indexOf(n) > 0 ? 0.35 : 0);
      const [c, t] = await calls(); ok(`${id}: looking into the void, ${c} draws, ${t} triangles`, c < 300 && t < 300000);
      shots.push([id, player.x, player.z, player.yaw, player.pitch, n]);
      if (R.vdHole) { const h = R.vdHole, c = [(h[0] + h[1]) / 2, (h[2] + h[3]) / 2]; player.pitch = 0; await walkTo(c[0], c[1], 5000);
        ok(`${id}: the railing stops you at the opening`, !(player.x > h[0] && player.x < h[1] && player.z > h[2] && player.z < h[3]), player.x.toFixed(2) + ',' + player.z.toFixed(2)); }
      ok(`${id}: built in ${R.ms} ms, ${Math.round(R.tris)} triangles`, R.ms < 1500, R.vdHole ? 'opening x ' + R.vdHole[0].toFixed(1) + '..' + R.vdHole[1].toFixed(1) + ', m ' + (R.vdHole[2] + 64).toFixed(1) + '..' + (R.vdHole[3] + 64).toFixed(1) : '');
    } }
  window.VD_SHOTS = shots; return out;
}"""

async def run():
  async with async_playwright() as p:
    b = await p.chromium.launch(executable_path=CHROME, args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    pg = await (await b.new_context(viewport={'width': 960, 'height': 540})).new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:300])); pg.on('console', lambda m: errs.append('console: ' + m.text[:300]) if m.type == 'error' else None)
    await pg.route('**/*', route); await pg.goto('https://example.test/')
    await pg.wait_for_function('typeof window.SANTA_FE_HERO === "function" && window.SANTA_FE_BAKED && window.SANTA_FE_HUDX', timeout=240000)
    res = await pg.evaluate(JS, [ONLY])
    shots = os.environ.get('SHOTS', '/tmp/void-shots'); os.makedirs(shots, exist_ok=True)
    for id, x, z, yaw, pitch, n in (await pg.evaluate('window.VD_SHOTS')):
      await pg.evaluate("""([n, x, z, yaw, pitch]) => { SANTA_FE_DECKS.go(n, { x, z, yaw }); player.pitch = pitch; }""", [n, x, z, yaw, pitch])
      await pg.wait_for_timeout(3500); await pg.screenshot(path=os.path.join(shots, id + '.png')); print('shot', id)
    await b.close(); bad = 0
    for n, okk, info in res: print(('PASS ' if okk else 'FAIL ') + n + (f'  [{info}]' if info else '')); bad += 0 if okk else 1
    if errs: print('page errors:', errs[:10]); bad += 1
    print(f'{len(res) - bad}/{len(res)} passed'); sys.exit(1 if bad else 0)
asyncio.run(run())
