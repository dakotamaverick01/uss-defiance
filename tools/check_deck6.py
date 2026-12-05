# Deck 6 check (stage B part 3, Nov 29): Deck 6 forward of engineering built from its plan by deckshell.js (D6), in its
# own group under engineering's root. Lift 1 rides there and opens onto its landing; the spine runs aft to the passage
# ahead of the transporter room; the port passage turns into the Lift 2 lobby through its port wall; the lobby's door
# still opens into the transporter room; every sealed door has clear corridor in front of it and stops you; the passages
# inside engineering's light grid get the even fallback (not black), the transporter room keeps its own light; the
# saucer stays inside its budget and is hidden on Decks 5 and 7.
# Also saves pictures (in $SHOTS, default /tmp/deck6-shots).
# usage: python3 tools/check_deck6.py <site_dir>    (prints PASS/FAIL lines; exits 1 on any FAIL; about 2 minutes)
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
  const go = async (ms, yaw) => { if (yaw !== undefined) player.yaw = yaw; keys.KeyW = true; await wait(ms); keys.KeyW = false; await wait(300); };
  const yawTo = (dx, dz) => Math.atan2(-dx, -dz), W = (p) => [p[1], p[0] - 64];
  $('intro').hidden = true; player.pitch = 0; window.footstep = () => {};
  // into Lift 1's car on the bridge and down to Deck 6
  liftPlace(1); liftSetDeck(1); at((CAR.x0 + CAR.x1) / 2, (CAR.z0 + CAR.z1) / 2); await wait(300);
  ok('inside the Lift 1 car', LIFT.inside && LIFT.shaft === 1, liftLocation());
  liftGo(6); { let n = 0; while (LIFT.phase !== 'idle' && n++ < 600) await wait(100); }
  const S = SHELL[6], d6 = deckOf(6);
  ok('Lift 1 rides to Deck 6: the saucer built from its plan by deckshell.js, inside engineering\'s group', LIFT.deck === 6 && ENGROOT.visible && D6.G.visible && !D5.G.visible && D6.G.parent === ENGROOT && S && S.doors.length > 15 && d6.ready !== false && BAKE.decks[6].ok,
    'deck ' + LIFT.deck + ', build ' + d6.buildMs + ' ms, ' + JSON.stringify(S && S.stats));
  ok('Lift 1 opens onto Deck 6 itself (not the sealed lobby), its landing doors open', !LIFT.stub.visible && shaftOpen(1, 6) && LIFT.door > 0.9 && D6.door, 'stub ' + LIFT.stub.visible + ', doors ' + LIFT.door.toFixed(2));
  at(LIFT_DX, 5.4, Math.PI); await wait(300);
  const land = liftLocation();
  ok('out of the car: the Lift 1 landing', /Deck 6$/.test(land) && !LIFT.inside, land);
  ok('the even light fallback is on for Deck 6, in four boxes', Math.abs(BKU.bkOut.value.y - SHELL_EVEN.E[2]) < 0.01 && BKU.bkOutMax.value.every((v, i) => v.x > BKU.bkOutMin.value[i].x), BKU.bkOut.value.toArray().join(', '));
  // the whole way aft on foot: landing, spine, the cross passage ahead of the transporter room
  at(0, 9.6, Math.PI); await go(23000, Math.PI);
  ok('aft from the landing down the spine to the passage ahead of the transporter room', player.z > 47.4 && player.z < 48.2, liftLocation() + ' at z ' + player.z.toFixed(2) + ' (wall at 48.2)');
  // port, aft, and in through the lobby's port wall
  at(0, 47.1); await go(5000, Math.PI / 2);
  ok('along it to port, up to the damage-control side', player.x < -8.6 && player.x > -9.6, 'x ' + player.x.toFixed(2));
  at(-8.5, 47.1); await go(9000, Math.PI);
  ok('aft down the port passage past the transporter room', player.z > 61.3 && player.z < 62.2, 'z ' + player.z.toFixed(2) + ' (wall at 62.2)');
  at(-8.5, 61.1); await go(5000, -Math.PI / 2);
  ok('and inboard through the opening into the Lift 2 lobby, across to its starboard side', player.x > -0.2 && /^Lift 2 lobby/.test(liftLocation()), liftLocation() + ' at x ' + player.x.toFixed(2));
  at(8.2, 47.1); await go(9000, Math.PI);
  ok('the starboard passage, aft to the power distribution door (a standard room since Nov 30: it opens and you walk in)', (player.z > 58.8 && player.z < 60.0) || /^Power distribution/.test(liftLocation()), liftLocation() + ' at z ' + player.z.toFixed(2) + ' (wall at 60)');
  at(-0.8, 63.0, 0); await wait(200); await go(2500, 0);
  ok('forward from the lobby through its door into the transporter room, as before', liftLocation() === 'Transporter room · Deck 6' && player.z < 59.4, liftLocation() + ' at z ' + player.z.toFixed(2));
  // every sealed door: open corridor in front of it, nothing pushing you there, and the door (not a gap) behind
  { const bad = [];
    const near = (x, z) => { player.x = x; player.z = z; return deckShellSegs(6, D6).reduce((m, sg) => { const vx = sg[2] - sg[0], vz = sg[3] - sg[1], t = Math.max(0, Math.min(1, ((x - sg[0]) * vx + (z - sg[1]) * vz) / (vx * vx + vz * vz || 1)));
      return Math.min(m, Math.hypot(x - sg[0] - vx * t, z - sg[1] - vz * t)); }, 9); };
    S.doors.filter((d) => !d.open && !d.auto).forEach((d) => { const [x, z] = W(d.p), n = [d.n[1], d.n[0]], f = [x + n[0] * 0.75, z + n[1] * 0.75];
      player.x = f[0]; player.z = f[1]; const c = collide(f[0], f[1]);
      if (Math.hypot(c[0] - f[0], c[1] - f[1]) > 0.02) bad.push(d.name + ' (cramped)'); else if (near(x, z) > 0.05) bad.push(d.name + ' (no door)'); });
    ok('all ' + S.doors.filter((d) => !d.open && !d.auto).length + ' sealed doors (Lifts 3 and 4 among them): clear corridor in front, and the door stops you going in', bad.length === 0, bad.slice(0, 8).join(', ')); }
  // walk at a sealed door (water reclamation's until it became a standard room, Nov 30: now the first sealed room door);
  // the readout names the corridor and the room
  { const d = S.doors.find((q) => !q.open && !q.auto && !q.lift && q.s.t !== 'lift'), [x, z] = W(d.p), n = [d.n[1], d.n[0]];
    at(x + n[0] * 1.0, z + n[1] * 1.0, yawTo(-n[0], -n[1])); await wait(200); const loc = liftLocation(); await go(1500);
    ok('a sealed door (' + d.s.n + ') stops you; the readout names the room', loc.endsWith(', by ' + d.s.n + ' · Deck 6') && (player.x - x) * n[0] + (player.z - z) * n[1] > 0.25, loc + ', ' + ((player.x - x) * n[0] + (player.z - z) * n[1]).toFixed(2) + ' m out'); }
  { let draws = 0, tris = 0, here = 0; D6.G.traverse((o) => { if (o.isMesh && o.visible && o.layers.mask & 1 && !(o.parent && /^room /.test(o.parent.name) && !o.parent.visible)) { draws++; if (shown(o)) here++; const g = o.geometry, c = g.index ? g.index.count : g.attributes.position.count; tris += c / 3 * (o.isInstancedMesh ? o.count : 1); } });
    ok('the saucer within the phone budget: under 300 draws drawn from where you stand (sectors), under 300,000 triangles for all of it', here < 300 && tris < 300000, here + ' drawn here of ' + draws + ' draws, ' + Math.round(tris) + ' triangles, deck build ' + d6.buildMs + ' ms'); }
  liftSetDeck(5); const a5 = !D6.G.visible && D5.G.visible; liftSetDeck(7); const a7 = !D6.G.visible && !D5.G.visible; liftSetDeck(6);
  ok('Deck 6\'s saucer hidden on Decks 5 and 7, and back on Deck 6', a5 && a7 && D6.G.visible, '5 ' + a5 + ', 7 ' + a7);
  return out;
}"""

from room_check import room_js, work_js  # the standard rooms (stage C)
from kit_check import kit_js  # the corridor kit's part 2 checks (both looks, viewports, alcoves, signs)
JS = JS.replace('  return out;', room_js(6, 'D6.G', '', '', '6-WC02', 4) + '  return out;', 1)
JS = JS.replace('  return out;', work_js(6, 'D6.G', '6-eps', 12) + '  return out;', 1)
JS = JS.replace('  return out;', kit_js(6, 'D6.G', "k.windows >= 2 && k.signs >= 10 && k.eng >= 30 && names.has('shell floors eng')") + '  return out;', 1)

SHOTS = [  # (name, x, z, yaw)
  ('deck6-spine', 0.35, 33.0, 3.14159),
  ('deck6-cross', 2.5, 47.4, 1.45),
  ('deck6-port', -8.7, 49.0, 3.05),
  ('deck6-inward', -9.0, 61.4, -1.62),
  ('deck6-starboard', 8.4, 49.0, 3.10),
]
SHOT_JS = r"""([x, z, yaw]) => { player.x = x; player.z = z; player.y = floorH(x, z) + EYE; player.yaw = yaw; player.pitch = 0.02; walk.vx = walk.vz = 0; }"""

async def run():
  async with async_playwright() as p:
    b = await p.chromium.launch(executable_path=CHROME, args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    pg = await (await b.new_context(viewport={'width': 960, 'height': 540})).new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:300]))
    await pg.route('**/*', route); await pg.goto('https://example.test/')
    await pg.wait_for_function('typeof window.SANTA_FE_HERO === "function" && window.SANTA_FE_BAKED', timeout=240000)
    res = await pg.evaluate(JS)
    shots = os.environ.get('SHOTS', '/tmp/deck6-shots'); os.makedirs(shots, exist_ok=True)
    for name, x, z, yaw in SHOTS:
      await pg.evaluate(SHOT_JS, [x, z, yaw]); await pg.wait_for_timeout(1500)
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
