# Decks 7-9 check (stage B, Nov 29): the engineering hull from its plan by deckshell.js round the hand-built CIC, main
# engineering and shuttlebay. Lift 2 rides to each; a walk test with the game's own collision goes from the lift to every
# sealed door; each deck is lit, shows only its own framework and stays inside the budget. Pictures in $SHOTS.
# usage: python3 tools/check_hull.py <site_dir>    (prints PASS/FAIL lines; exits 1 on any FAIL)
import asyncio, sys, os
from playwright.async_api import async_playwright
from PIL import Image, ImageStat
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import check_stations
from check_stations import route, CHROME
root = sys.argv[1] if len(sys.argv) > 1 else '.'; check_stations.root = root

JS = r"""async () => {
  const out = [], ok = (n, p, i) => out.push([n, !!p, i === undefined ? '' : String(i)]), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  clock.getDelta = () => 1 / 30; const wait = async (ms) => { const e = elapsed + ms / 1000; while (elapsed < e) await sleep(10); };
  const at = (x, z, yaw) => { player.x = x; player.z = z; player.yaw = yaw || 0; walk.vx = walk.vz = 0; player.y = floorH(x, z) + EYE; };
  const W = (p) => [p[1], p[0] - 64], free = (x, z) => { player.x = x; player.z = z; const c = collide(x, z); return Math.hypot(c[0] - x, c[1] - z) < 0.02; };
  // flood the floor from a point with the game's own collision: every 0.2 m square you can stand on and get to
  const flood = (sx, sz) => { const C = 0.2, seen = new Set(), q = [[Math.round(sx / C), Math.round(sz / C)]]; seen.add(q[0].join());
    while (q.length && seen.size < 60000) { const [i, j] = q.pop(); [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([a, b]) => { const k = (i + a) + ',' + (j + b); if (seen.has(k)) return;
      if (free((i + a) * C, (j + b) * C) && free((i + a / 2) * C, (j + b / 2) * C)) { seen.add(k); q.push([i + a, j + b]); } }); }
    return { n: seen.size, near: (x, z) => { for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) if (seen.has((Math.round(x / C) + i) + ',' + (Math.round(z / C) + j))) return true; return false; } }; };
  $('intro').hidden = true; player.pitch = 0; window.footstep = () => {};
  liftPlace(2); liftSetDeck(3); await wait(200);
  const G = { 7: () => D7, 8: () => D8, 9: () => D9 };
  for (const n of [7, 8, 9]) {
    at(...liftXf(2, (CAR.x0 + CAR.x1) / 2, (CAR.z0 + CAR.z1) / 2)); await wait(300);
    if (!LIFT.inside) { ok('inside the Lift 2 car for Deck ' + n, false, liftLocation()); return out; }
    liftGo(n); { let k = 0; while (LIFT.phase !== 'idle' && k++ < 900) await wait(100); }
    const K = G[n](), S = SHELL[n], d = deckOf(n);
    ok(`Deck ${n}: Lift 2 rides there, onto the deck itself (not the sealed lobby), doors open`, LIFT.deck === n && !LIFT.stub.visible && shaftOpen(2, n) && LIFT.door > 0.9 && S && d.ready !== false && d.door2(),
      'deck ' + LIFT.deck + ', build ' + d.buildMs + ' ms, ' + JSON.stringify(S && S.stats));
    if (!S) return out;
    ok(`Deck ${n}: only its own framework shows`, [D7, D8, D9].every((q) => shown(q.G) === (q === K)) && !shown(D5.G) && !shown(D6.G), [D7, D8, D9].map((q) => shown(q.G)).join());
    at(-0.8, 63.0, Math.PI / 2); await wait(300);
    ok(`Deck ${n}: out of the car you're in the lobby`, !LIFT.inside && liftLocation().endsWith('Deck ' + n), liftLocation());
    const F = flood(-0.8, 63.0);
    { const bad = [], cramped = [];
      S.doors.filter((q) => !q.open).forEach((q) => { const [x, z] = W(q.p), nn = [q.n[1], q.n[0]], f = [x + nn[0] * 0.75, z + nn[1] * 0.75];
        if (!F.near(f[0], f[1])) bad.push(q.name); if (!free(f[0], f[1])) cramped.push(q.name + ' (cramped)'); else if (q.auto ? !DOORS.some((d) => d.deck === n && d.seg && d.auto && Math.hypot(d.wx - x, d.wz - z) < 0.05) : deckShellSegs(n, K).reduce((m, sg) => { const vx = sg[2] - sg[0], vz = sg[3] - sg[1], t = Math.max(0, Math.min(1, ((x - sg[0]) * vx + (z - sg[1]) * vz) / (vx * vx + vz * vz || 1))); return Math.min(m, Math.hypot(x - sg[0] - vx * t, z - sg[1] - vz * t)); }, (player.x = x, player.z = z, 9)) > 0.05) cramped.push(q.name + ' (no door)'); });
      ok(`Deck ${n}: walk test, from the lift to every one of its ${S.doors.filter((q) => !q.open).length} sealed doors`, S.doors.length > 3 && bad.length === 0, bad.join(', ') || F.n + ' squares reached');
      ok(`Deck ${n}: clear floor in front of each door, and the door stops you`, cramped.length === 0, cramped.join(', ')); }
    // the walk never leaks out of the deck (a gap in a wall would flood far outside the plan)
    ok(`Deck ${n}: no gaps in the walls (the floor you can reach is bounded)`, F.n < 40000, F.n + ' squares');
    if (n === 7) ok('Deck 7: the same walk reaches the CIC\'s door and main engineering\'s door', F.near(-0.8, 60.8) && F.near(-0.8, 64.7), '');
    ok(`Deck ${n}: the even light is on`, Math.abs(BKU.bkOut.value.y - SHELL_EVEN.E[2]) < 0.01 || n === 9, n === 9 ? 'its own even light' : BKU.bkOut.value.toArray().join(', '));
    { let draws = 0, tris = 0; K.G.traverse((o) => { if (o.isMesh && o.visible && o.layers.mask & 1) { draws++; const g = o.geometry, c = g.index ? g.index.count : g.attributes.position.count; tris += c / 3 * (o.isInstancedMesh ? o.count : 1); } });
      ok(`Deck ${n}: the framework within the phone budget all at once (under 300 draws and 300,000 triangles)`, draws < 300 && tris < 300000, draws + ' draws, ' + Math.round(tris) + ' triangles'); }
  }
  return out;
}"""

SHOTS = [  # (name, deck, x, z, yaw)
  ('deck7-port', 7, -10.3, 47.0, 3.14159),
  ('deck7-cross', 7, -3.6, 61.1, 1.57),
  ('deck8-lobby', 8, -0.8, 63.4, 1.2),
  ('deck8-side', 8, -5.75, 67.0, 3.14159),
  ('deck9-keel', 9, -4.1, 67.0, 3.14159),
  ('deck9-spine', 9, 0.0, 60.0, 0.0),
]
SHOT_JS = r"""([n, x, z, yaw]) => { liftPlace(2); if (LIFT.deck !== n) liftSetDeck(n); player.x = x; player.z = z; player.y = floorH(x, z) + EYE; player.yaw = yaw; player.pitch = 0.02; walk.vx = walk.vz = 0; }"""
async def run():
  async with async_playwright() as p:
    b = await p.chromium.launch(executable_path=CHROME, args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    pg = await (await b.new_context(viewport={'width': 960, 'height': 540})).new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:300]))
    await pg.route('**/*', route); await pg.goto('https://example.test/')
    await pg.wait_for_function('typeof window.DEFIANCE_HERO === "function" && window.DEFIANCE_BAKED', timeout=240000)
    res = await pg.evaluate(JS)
    shots = os.environ.get('SHOTS', '/tmp/hull-shots'); os.makedirs(shots, exist_ok=True)
    for name, n, x, z, yaw in SHOTS:
      await pg.evaluate(SHOT_JS, [n, x, z, yaw]); await pg.wait_for_timeout(1500)
      f = os.path.join(shots, name + '.png'); await pg.screenshot(path=f)
      lum = ImageStat.Stat(Image.open(f).convert('L')).mean[0]
      res.append([f'{name}: lit, not black (mean brightness over 25 of 255)', lum > 25, f'{lum:.1f}'])
    await b.close()
    bad = 0
    for n, okk, info in res:
      print(('PASS ' if okk else 'FAIL ') + n + (f'  [{info}]' if info else '')); bad += 0 if okk else 1
    if errs: print('page errors:', errs); bad += 1
    print(f'{len(res) - bad}/{len(res)} passed'); sys.exit(1 if bad else 0)
asyncio.run(run())
