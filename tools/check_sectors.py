# Sectors check (stage B, Nov 29): every planned deck (4-9) is cut into sectors and, standing in a corridor, only the
# sectors you can see are drawn. For spots on each deck: how much of the deck's framework is drawn (draws, triangles)
# against the whole, a picture (to look for anything missing at the far end of a long view), and that the view isn't black.
# Then the corridor kit's checks on Decks 7-9 (tools/kit_check.py).
# usage: python3 tools/check_sectors.py <site_dir>    (pictures in $SHOTS, default /tmp/sector-shots)
import asyncio, sys, os
from playwright.async_api import async_playwright
from PIL import Image, ImageStat
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import check_stations
from check_stations import route, CHROME
from kit_check import kit_js
from room_check import work_js
root = sys.argv[1] if len(sys.argv) > 1 else '.'; check_stations.root = root
SPOTS = [  # name, deck, x, z, yaw (yaw 0 looks forward)
  ('d4-outer', 4, 38.29, 12.26, -0.23), ('d4-outer-port', 4, -38.78, -22.06, 2.95), ('d4-landing', 4, -2.6, 5.4, 0), ('d4-band', 4, 29.48, -15.58, 0.34),
  ('d5-outer', 5, 38.55, 11.16, -0.21), ('d6-spine', 6, 0.35, 33.0, 3.1416), ('d7-passage', 7, -10.3, 46.0, 3.1416), ('d8-side', 8, -5.75, 67.0, 3.1416), ('d9-keel', 9, -4.1, 67.0, 3.1416), ('d9-keel-fwd', 9, -4.1, 126.0, 0),
]
JS = r"""async ([n, x, z, yaw]) => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  if (LIFT.deck !== n) { window.DEFIANCE_DECKS.go(n); await sleep(400); for (let i = 0; i < 300 && LIFT.deck !== n; i++) await sleep(100); }
  player.x = x; player.z = z; player.y = floorH(x, z) + EYE; player.yaw = yaw; player.pitch = 0.02; walk.vx = walk.vz = 0; await sleep(600);
  const S = SHELL[n], count = (all) => { let d = 0, t = 0; S.sec.groups.forEach((g) => g.traverse((o) => { if (o.isMesh && (all || shown(o))) { d++; const q = o.geometry, c = q.index ? q.index.count : q.attributes.position.count; t += c / 3 * (o.isInstancedMesh ? o.count : 1); } })); return [d, Math.round(t)]; };
  return { stats: S.stats, here: S.sec.cur, shown: count(false), all: count(true), loc: liftLocation() };
}"""
async def run():
  async with async_playwright() as p:
    b = await p.chromium.launch(executable_path=CHROME, args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    pg = await (await b.new_context(viewport={'width': 960, 'height': 540})).new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:300]))
    await pg.route('**/*', route); await pg.goto('https://example.test/')
    await pg.wait_for_function('typeof window.DEFIANCE_HERO === "function" && window.DEFIANCE_BAKED && window.DEFIANCE_DECKS', timeout=240000)
    await pg.evaluate("() => { $('intro').hidden = true; window.footstep = () => {}; }")
    shots = os.environ.get('SHOTS', '/tmp/sector-shots'); os.makedirs(shots, exist_ok=True); bad = 0
    for name, n, x, z, yaw in SPOTS:
      r = await pg.evaluate(JS, [n, x, z, yaw]); await pg.wait_for_timeout(800)
      f = os.path.join(shots, name + '.png'); await pg.screenshot(path=f); lum = ImageStat.Stat(Image.open(f).convert('L')).mean[0]
      okk = r['here'] is not None and r['here'] >= 0 and (r['shown'][0] < r['all'][0] or r['all'][0] < 150) and lum > 25; bad += 0 if okk else 1
      print(('PASS ' if okk else 'FAIL ') + f"{name}: {r['loc']}, sector {r['here']}, drawn {r['shown'][0]}/{r['all'][0]} draws, {r['shown'][1]}/{r['all'][1]} tris, brightness {lum:.0f}; deck {r['stats']['sectors']} sectors in {r['stats']['secMs']} ms")
    # the corridor kit on Decks 7-9 (stage K part 2): all in the engineering look (tools/kit_check.py)
    kjs = 'async () => { const out = [], ok = (n, p, i) => out.push([n, !!p, i === undefined ? "" : String(i)]);' + kit_js(7, 'D7.G', 'k.eng === k.bays && k.windows >= 3') + kit_js(8, 'D8.G', 'k.eng === k.bays && k.signs >= 2 && k.alcoves >= 2') + kit_js(9, 'D9.G', 'k.eng === k.bays && k.signs >= 1') + work_js(7, 'D7.G', '', 1) + work_js(8, 'D8.G', '', 1) + work_js(9, 'D9.G', '', 1) + ' return out; }'
    kres = await pg.evaluate(kjs)
    for name, okk, info in kres:
      print(('PASS ' if okk else 'FAIL ') + name + ('' if okk else ' · ' + info)); bad += 0 if okk else 1
    if errs: print('page errors:', errs); bad += 1
    await b.close(); print(f'{len(SPOTS) + len(kres) - bad}/{len(SPOTS) + len(kres)} passed' if not errs else 'errors'); sys.exit(1 if bad else 0)
asyncio.run(run())
