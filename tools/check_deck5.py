# Deck 5 check (stage B part 2, Nov 29): Deck 5 forward of engineering built from its plan by deckshell.js, in its own
# group under engineering's root. Lift 1 rides there and opens onto its landing; the spine runs aft from the landing to
# the inner ring; every sealed door has clear corridor in front of it and stops you; the readout names the corridor and
# the room you're by; outside engineering's light grid the saucer gets the even fallback (not black); the Lift 2 lobby
# opens forward onto the spine corridor (m 110-124) and aft still into the engineering passage; the saucer stays inside
# its budget and is hidden on Decks 6-8.
# Also saves two pictures for the review page (in $SHOTS, default /tmp/deck5-shots).
# usage: python3 tools/check_deck5.py <site_dir>    (prints PASS/FAIL lines; exits 1 on any FAIL; about 2 minutes)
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
  // into Lift 1's car on the bridge and down to Deck 5
  liftPlace(1); liftSetDeck(1); at((CAR.x0 + CAR.x1) / 2, (CAR.z0 + CAR.z1) / 2); await wait(300);
  ok('inside the Lift 1 car', LIFT.inside && LIFT.shaft === 1, liftLocation());
  liftGo(5); { let n = 0; while (LIFT.phase !== 'idle' && n++ < 600) await wait(100); }
  const S = SHELL[5], d5 = deckOf(5);
  ok('Lift 1 rides to Deck 5: the saucer built from its plan by deckshell.js, inside engineering\'s group', LIFT.deck === 5 && ENGROOT.visible && D5.G.visible && D5.G.parent === ENGROOT && S && S.doors.length > 80 && d5.ready !== false && BAKE.decks[5].ok,
    'deck ' + LIFT.deck + ', build ' + d5.buildMs + ' ms, ' + JSON.stringify(S && S.stats));
  ok('Lift 1 opens onto Deck 5 itself (not the sealed lobby), its landing doors open', !LIFT.stub.visible && shaftOpen(1, 5) && LIFT.door > 0.9 && D5.door, 'stub ' + LIFT.stub.visible + ', doors ' + LIFT.door.toFixed(2));
  ok('the even light fallback is on for Deck 5 (and its spine box)', Math.abs(BKU.bkOut.value.y - SHELL_EVEN.E[2]) < 0.01 && BKU.bkOutC.value.r > 0.5 && BKU.bkOutMax.value[0].z > BKU.bkOutMin.value[0].z, BKU.bkOut.value.toArray().join(', '));
  // out onto the landing, then aft down the spine to the inner ring
  at(LIFT_DX, 5.4, Math.PI); await wait(300);
  const land = liftLocation();
  ok('out of the car: the Lift 1 landing', /Deck 5$/.test(land) && !LIFT.inside, land);
  at(0, 9.6, Math.PI); await go(9000, Math.PI);
  ok('aft from the landing down the corridor onto the inner ring, up to its far wall', player.z > 25.2 && player.z < 26.2 && /^Inner ring/.test(liftLocation()), liftLocation() + ' at z ' + player.z.toFixed(2) + ' (wall at 26.1)');
  // every sealed door: open corridor in front of it, nothing pushing you there, and the door (not a gap) behind
  { const bad = [];
    const near = (x, z) => { player.x = x; player.z = z; return deckShellSegs(5, D5).reduce((m, sg) => { const vx = sg[2] - sg[0], vz = sg[3] - sg[1], t = Math.max(0, Math.min(1, ((x - sg[0]) * vx + (z - sg[1]) * vz) / (vx * vx + vz * vz || 1)));
      return Math.min(m, Math.hypot(x - sg[0] - vx * t, z - sg[1] - vz * t)); }, 9); };
    S.doors.filter((d) => !d.open && !d.auto).forEach((d) => { const [x, z] = W(d.p), n = [d.n[1], d.n[0]], f = [x + n[0] * 0.75, z + n[1] * 0.75];
      player.x = f[0]; player.z = f[1]; const c = collide(f[0], f[1]);
      if (Math.hypot(c[0] - f[0], c[1] - f[1]) > 0.02) bad.push(d.name + ' (cramped)'); else if (near(x, z) > 0.05) bad.push(d.name + ' (no door)'); });
    ok('all ' + S.doors.filter((d) => !d.open && !d.auto).length + ' sealed doors (Lifts 3 and 4 among them): clear corridor in front, and the door stops you going in', bad.length === 0, bad.slice(0, 8).join(', ')); }
  // the Lift 2 lobby: forward through its new opening onto the spine corridor, up to cargo bay 1's wall at m 110
  at(-0.3, 63.0, 0); await wait(200);
  ok('the Lift 2 lobby (engineering\'s, unchanged)', liftLocation() === 'Lift 2 lobby · Deck 5', liftLocation());
  await go(9000, 0);
  ok('forward from the lobby through its new opening, down the spine corridor to its end at cargo bay 1', player.z > 45.9 && player.z < 47.0, 'stopped at z ' + player.z.toFixed(2) + ' (wall at 46)');
  at(0.3, 53.4, 0); await wait(200);
  ok('the readout in the spine: by the computer core', /by Computer core, lower level · Deck 5$/.test(liftLocation()), liftLocation());
  at(-0.3, 63.0, Math.PI); await go(2500, Math.PI);
  ok('and aft from the lobby into the engineering passage, as before', /Engineering passage|upper gallery/.test(liftLocation()), liftLocation() + ' at z ' + player.z.toFixed(2));
  // budget: the saucer's own draw calls and triangles (engineering's are check_eng's)
  { let draws = 0, tris = 0, here = 0; D5.G.traverse((o) => { if (o.isMesh && o.visible && o.layers.mask & 1 && !(o.parent && /^room /.test(o.parent.name) && !o.parent.visible)) { draws++; if (shown(o)) here++; const g = o.geometry, c = g.index ? g.index.count : g.attributes.position.count; tris += c / 3 * (o.isInstancedMesh ? o.count : 1); } });
    ok('the saucer within the phone budget: under 300 draws drawn from where you stand (sectors), under 300,000 triangles for all of it', here < 300 && tris < 300000, here + ' drawn here of ' + draws + ' draws, ' + Math.round(tris) + ' triangles, deck build ' + d5.buildMs + ' ms'); }
  // another engineering deck without a saucer yet (7): hidden, no fallback
  liftSetDeck(7); const hid = !D5.G.visible && ENGROOT.visible, off = JSON.stringify(BKU.bkOutMin.value.slice(0, 3).map((v) => v.toArray())) === JSON.stringify(deckOf(7).lightOut.boxes.map((q) => q[0])); liftSetDeck(5);
  ok('Deck 5\'s saucer hidden on Deck 7 (engineering showing), and Deck 7\'s own light-fallback boxes in place of Deck 5\'s', hid && off, 'hidden ' + hid + ', Deck 7 boxes ' + off);
  ok('and back on Deck 5 it shows again', D5.G.visible, '');
  return out;
}"""

from room_check import room_js, work_js  # the standard rooms (stage C)
from kit_check import kit_js  # the corridor kit's part 2 checks (both looks, viewports, alcoves, signs)
JS = JS.replace('  return out;', room_js(5, 'D5.G', '5-Q05', 'a crew quad (Q05)', '5-W01', 45) + '  return out;', 1)
JS = JS.replace('  return out;', work_js(5, 'D5.G', '5-lab3', 20) + '  return out;', 1)
JS = JS.replace('  return out;', kit_js(5, 'D5.G', "k.windows >= 5 && k.alcoves >= 6 && k.signs >= 40 && k.eng >= 40 && k.bulkheads >= 1 && names.has('shell floors eng') && names.has('corridor signs')") + '  return out;', 1)

SHOTS = [  # (name, door id to stand by, metres along the corridor, metres out from the door)
  ('deck5-outer-ring', '5-Q05', 3.0, 1.1),
  ('deck5-spine', '5-core-s', -4.0, 1.0),
]
SHOT_JS = r"""([id, along, out]) => { const d = SHELL[5].doors.find((q) => q.s.id === id), [x, z] = [d.p[1], d.p[0] - 64], n = [d.n[1], d.n[0]], u = [d.u[1], d.u[0]];
  player.x = x + n[0] * out + u[0] * along; player.z = z + n[1] * out + u[1] * along; player.y = floorH(player.x, player.z) + EYE;
  const s = Math.sign(along) || 1, dir = [-s * u[0] - n[0] * 0.3, -s * u[1] - n[1] * 0.3]; player.yaw = Math.atan2(-dir[0], -dir[1]); player.pitch = 0.02; walk.vx = walk.vz = 0; }"""

async def run():
  async with async_playwright() as p:
    b = await p.chromium.launch(executable_path=CHROME, args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    pg = await (await b.new_context(viewport={'width': 960, 'height': 540})).new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:300]))
    await pg.route('**/*', route); await pg.goto('https://example.test/')
    await pg.wait_for_function('typeof window.DEFIANCE_HERO === "function" && window.DEFIANCE_BAKED', timeout=240000)
    res = await pg.evaluate(JS)
    shots = os.environ.get('SHOTS', '/tmp/deck5-shots'); os.makedirs(shots, exist_ok=True)
    for name, did, along, out in SHOTS:
      await pg.evaluate(SHOT_JS, [did, along, out]); await pg.wait_for_timeout(1500)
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
