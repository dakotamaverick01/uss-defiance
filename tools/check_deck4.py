# Deck 4 check (stage B part 1, Nov 29): Deck 4 built from its plan by deckshell.js. Lift 1 rides there and opens onto
# its landing; Transporter room 1's sealed door stops you; the crew passage runs aft past the lounge and the gym to the
# inner ring; every sealed door has clear corridor in front of it and stops you; the readout names the corridor and the
# room you're by; the lounge and gym still work; Lift 2 stops here too; the navigator routes from its terminals; the corridor module kit is on the walls; the deck stays inside its budget and is hidden from other decks.
# Also saves two pictures for the review page (in $SHOTS, default /tmp/deck4-shots).
# usage: python3 tools/check_deck4.py <site_dir>    (prints PASS/FAIL lines; exits 1 on any FAIL; about 2 minutes)
import asyncio, sys, os
from playwright.async_api import async_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import check_stations
from check_stations import route, CHROME
root = sys.argv[1] if len(sys.argv) > 1 else '.'; check_stations.root = root

JS = r"""async () => {
  const out = [], ok = (n, p, i) => out.push([n, !!p, i === undefined ? '' : String(i)]), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  clock.getDelta = () => 1 / 30; const wait = async (ms) => { const e = elapsed + ms / 1000; while (elapsed < e) await sleep(10); };
  const at = (x, z, yaw) => { player.x = x; player.z = z; player.yaw = yaw || 0; walk.vx = walk.vz = 0; player.y = floorH(x, z) + EYE; };
  const go = async (ms, yaw) => { if (yaw !== undefined) player.yaw = yaw; keys.KeyW = true; await wait(ms); keys.KeyW = false; await wait(300); };
  const yawTo = (dx, dz) => Math.atan2(-dx, -dz);
  $('intro').hidden = true; player.pitch = 0; window.footstep = () => {};
  // into Lift 1's car on the bridge and down to Deck 4
  liftPlace(1); liftSetDeck(1); at((CAR.x0 + CAR.x1) / 2, (CAR.z0 + CAR.z1) / 2); await wait(300);
  ok('inside the Lift 1 car', LIFT.inside && LIFT.shaft === 1, liftLocation());
  // the navigator in your hand (Nov 29): the map button opens it on the bridge, which has no corridor plan; a route to
  // the pool hall starts with a ride in Lift 1, and one to the CIC on Deck 7 takes a second lift; "Guide me" waits for the
  // ride, and the trail appears when you step out on Deck 4
  { $('nav-btn').click(); await wait(300); const open = NAV.el && !NAV.el.hidden, tp = navTargets(4).find((q) => q.name === 'Pool hall'), pp = navPlanTo(tp),
      t7 = navTargets(7).find((q) => /Combat information/.test(q.name)), p7 = navPlanTo(t7);
    NAV.sel = tp; NAV.plan = pp; navRouteText(); const txt = $('nv-route').textContent;
    ok('the map button opens the navigator on the bridge; the pool hall starts with Lift 1 to Deck 4, the CIC adds a second lift: "' + txt.slice(0, 70) + '"',
      open && pp && pp.length === 2 && pp[0].liftOnly && pp[0].lift === 1 && pp[1].n === 4 && p7 && p7.length === 3 && p7[0].liftOnly && p7[2].n === 7 && /Take Lift 1 to Deck 4/.test(txt),
      JSON.stringify(p7 && p7.map((L) => [L.n, L.name, !!L.liftOnly]))); $('nv-go').click(); await wait(300);
    ok('"Guide me" from the bridge: no trail until the ride is over', NAV.el.hidden && NAV.legs && NAV.li === 0 && !NAV.guide, 'li ' + NAV.li + ', guide ' + !!NAV.guide); }
  liftGo(4); { let n = 0; while (LIFT.phase !== 'idle' && n++ < 400) await wait(100); }
  const S = SHELL[4], d4 = deckOf(4);
  ok('Lift 1 rides to Deck 4: built from its plan by deckshell.js, with its even light', LIFT.deck === 4 && DECK4.visible && D4.built && S && S.doors.length > 100 && d4.ready !== false && BAKE.decks[4].ok,
    'deck ' + LIFT.deck + ', build ' + d4.buildMs + ' ms, ' + JSON.stringify(S && S.stats));
  ok('Lift 1 opens onto Deck 4 itself (not the sealed lobby), its landing doors open', !LIFT.stub.visible && shaftOpen(1, 4) && LIFT.door > 0.9 && D4.door, 'stub ' + LIFT.stub.visible + ', doors ' + LIFT.door.toFixed(2));
  // out onto the landing; forward into Transporter room 1's sealed door
  at(LIFT_DX, 5.6, 0); await wait(300);
  ok('out of the car: the Lift 1 landing', liftLocation() === 'Lift 1 landing · Deck 4', liftLocation());
  ok('stepping out on Deck 4 picks the route up: the trail to the pool hall is on the floor', NAV.legs && NAV.li === 1 && NAV.guide && NAV.guide.m.visible && NAV.guide.n === 4, 'li ' + NAV.li + ', guide ' + !!NAV.guide);
  navStop(); NAV.sel = null; NAV.plan = null;
  { const ev = new KeyboardEvent('keydown', { code: 'KeyM' }); window.dispatchEvent(ev); await wait(200); const o1 = !NAV.el.hidden; window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyM' })); await wait(200);
    ok('M opens the navigator anywhere and closes it again', o1 && NAV.el.hidden, 'open ' + o1); }
  await go(2000, 0);
  ok('Transporter room 1\'s sealed door stops you at the landing\'s forward wall', player.z > 4.6 && player.z < 5.3, 'stopped at z ' + player.z.toFixed(2) + ' (door at 4.6)');
  // aft along the crew passage, past its old end, onto the inner ring
  at(0.1, 18, Math.PI); await go(4000, Math.PI);
  ok('aft along the crew passage and on to the inner ring (the old sealed end is gone)', player.z > 23.2 && /Inner ring|Corridor/.test(liftLocation()), liftLocation() + ' at z ' + player.z.toFixed(2));
  at(0.1, 15.2, Math.PI / 2); await go(1500, Math.PI / 2);
  ok('the crew lounge through its doorway', liftLocation() === 'Crew lounge · Deck 4' && player.x < -1.6, liftLocation() + ' at x ' + player.x.toFixed(2));
  at(0.1, 13.4, -Math.PI / 2); await wait(800); await go(1800, -Math.PI / 2);
  ok('the gym door opens and lets you in', liftLocation() === 'Gym · Deck 4' && player.x > 1.8, liftLocation() + ' at x ' + player.x.toFixed(2));
  { let fine = true; try { ['mess:bar', 'mess:game', 'mess:run'].forEach((k) => STATIONS[k].panel().acts[0].fn()); } catch (e) { fine = String(e); }
    ok('the lounge bar, the game table and the treadmill answer', fine === true, fine); }
  // every sealed door: open corridor in front of it, nothing pushing you there, and the door (not a gap) behind
  { const bad = [], W = (p) => [p[1], p[0] - 64];
    const near = (x, z) => { player.x = x; player.z = z; return deckShellSegs(4, D4).reduce((m, sg) => { const vx = sg[2] - sg[0], vz = sg[3] - sg[1], t = Math.max(0, Math.min(1, ((x - sg[0]) * vx + (z - sg[1]) * vz) / (vx * vx + vz * vz || 1)));
      return Math.min(m, Math.hypot(x - sg[0] - vx * t, z - sg[1] - vz * t)); }, 9); };
    S.doors.filter((d) => !d.open && !d.auto).forEach((d) => { const [x, z] = W(d.p), n = [d.n[1], d.n[0]], f = [x + n[0] * 0.75, z + n[1] * 0.75];
      player.x = f[0]; player.z = f[1]; const c = collide(f[0], f[1]);
      if (Math.hypot(c[0] - f[0], c[1] - f[1]) > 0.02) bad.push(d.name + ' (cramped)'); else if (near(x, z) > 0.05) bad.push(d.name + ' (no door)'); });
    ok('all ' + S.doors.filter((d) => !d.open && !d.auto).length + ' sealed doors: clear corridor in front, and the door stops you going in', bad.length === 0, bad.slice(0, 8).join(', ')); }
  // the navigator (Nov 29): a wall terminal opens it; a route on the deck and one by way of a lift; the trail on the floor;
  // walking the route to the door clears it
  { const k = SHELL[4].stats.kit || {}; at(0.1, 18, Math.PI); await wait(200); openStation('nav'); await wait(300);
    const open = NAV.el && !NAV.el.hidden, t = navTargets(4).find((q) => q.name === 'Pool hall'), p1 = navPlanTo(t), t7 = navTargets(7).find((q) => /Combat information/.test(q.name)), p2 = navPlanTo(t7);
    ok('the navigator: ' + k.terminals + ' wall terminals and ' + (k.feats || {}).deckmap + ' map panels open it; routes to the pool hall (' + (p1 ? Math.round(p1[0].r.len) + ' m' : 'none') + ') and to the CIC on Deck 7 by ' + (p2 ? p2[0].name : 'none'),
      open && k.terminals > 30 && (k.feats || {}).deckmap >= 5 && p1 && p1.length === 1 && p1[0].r.len > 20 && p1[0].r.len < 120 && p2 && p2.length === 2 && /Lift/.test(p2[0].name) && p2[1].n === 7, JSON.stringify(p2 && p2.map((L) => [L.n, L.name])));
    NAV.sel = t; NAV.plan = p1; navRouteText(); $('nv-go').click(); await wait(400);
    ok('"Guide me" closes the navigator and lays the trail on the floor', NAV.el.hidden && NAV.guide && NAV.guide.m.visible, 'guide ' + !!NAV.guide);
    // walk the route's points (as if following it) to the door: arrival clears it
    for (const q of NAV.guide.r.pts) { player.x = q[0]; player.z = q[1]; await wait(40); if (!NAV.legs) break; }
    ok('following the trail to the door: arrival clears it', !NAV.legs && !NAV.guide, 'legs ' + !!NAV.legs); }
  // Lift 2 stops on Deck 4 (Nov 29): from Deck 3 it rides here, opens onto the deck itself, and you step out into the
  // passage aft of the spine with the readout naming it
  { liftPlace(2); liftSetDeck(3); await wait(200); at(...liftXf(2, (CAR.x0 + CAR.x1) / 2, (CAR.z0 + CAR.z1) / 2)); await wait(300);
    const inCar2 = LIFT.inside && LIFT.shaft === 2; liftGo(4); { let k = 0; while (LIFT.phase !== 'idle' && k++ < 900) await wait(100); }
    ok('Lift 2 rides to Deck 4 and opens onto the deck (not the sealed lobby), its landing doors open', inCar2 && LIFT.deck === 4 && !LIFT.stub.visible && shaftOpen(2, 4) && LIFT.door > 0.9 && D4.door2,
      'in car ' + inCar2 + ', deck ' + LIFT.deck + ', stub ' + LIFT.stub.visible + ', doors ' + LIFT.door.toFixed(2));
    at(-0.8, 63.0, Math.PI / 2); await wait(300); const loc = liftLocation(); at(-0.8, 63.0, 0); await go(2500, 0);
    ok('out of Lift 2 into the passage aft of the spine, and forward up it: "' + loc + '"', !LIFT.inside && /Deck 4$/.test(loc) && player.z < 60, loc + ', walked to z ' + player.z.toFixed(2));
    liftPlace(1); liftSetDeck(4); await wait(200); }
  // the corridor module kit (stage K part 1): every wall run in bays, features placed by rule (the graph's slots first),
  // one merged mesh per material, the light strip down the ceiling, a control panel by every door
  { const k = SHELL[4].stats.kit || {}, f = k.feats || {}, nf = Object.values(f).reduce((a, b) => a + b, 0), names = new Set(); DECK4.traverse((o) => { if (/^corridor kit /.test(o.name)) names.add(o.name); });
    ok('corridor kit: ' + k.bays + ' wall bays, ' + nf + ' with a feature, every kind used, ' + k.keypads + ' door panels, ' + k.strip + ' m of light strip', k.bays > 300 && nf > k.bays * 0.25 && nf < k.bays * 0.6 &&
      ['display', 'status', 'vent', 'lowvent', 'hatch', 'conduit', 'fire', 'arms', 'jeff'].every((q) => f[q] > 0) && k.keypads > 90 && k.strip > 300 && names.size >= 5, JSON.stringify(k)); }
  // budget: draw calls and triangles for the whole deck
  { let draws = 0, tris = 0, here = 0; DECK4.traverse((o) => { if (o.isMesh && o.visible && o.layers.mask & 1 && !(o.parent && /^room /.test(o.parent.name) && !o.parent.visible)) { draws++; if (shown(o)) here++; const g = o.geometry, c = g.index ? g.index.count : g.attributes.position.count; tris += c / 3 * (o.isInstancedMesh ? o.count : 1); } });
    ok('the deck within the phone budget: under 300 draws drawn from where you stand (sectors), under 300,000 triangles for all of it', here < 300 && tris < 300000 && d4.buildMs < 1000, here + ' drawn here of ' + draws + ' draws, ' + Math.round(tris) + ' triangles, ' + d4.buildMs + ' ms'); }
  liftSetDeck(3); const hid = !DECK4.visible; liftSetDeck(4);
  ok('Deck 4 hidden from the other decks', hid, 'visible on Deck 3: ' + !hid);
  return out;
}"""

from room_check import room_js, work_js, hero_js  # the standard rooms (stage C), the hero rooms on the kit
from kit_check import kit_js  # the corridor kit's part 2 checks (both looks, viewports, alcoves, signs)
JS = JS.replace('  return out;', room_js(4, 'DECK4', '4-C05', 'a crew cabin (C05)', '4-WC01', 50) + '  return out;', 1)
JS = JS.replace('  return out;', work_js(4, 'DECK4', '4-estores', 20) + '  return out;', 1)
JS = JS.replace('  return out;', hero_js(4, '4-mess', 'the bow mess hall', 14, [0, -57.0, 0.2]) + hero_js(4, '4-galley', 'the galley', 12) + '  return out;', 1)
JS = JS.replace('  return out;', kit_js(4, 'DECK4', "k.windows >= 8 && k.alcoves >= 6 && k.signs >= 50 && k.eng >= 100 && k.bulkheads >= 1 && k.rings >= 30 && k.screens >= 12 && names.has('corridor kit screen') && names.has('shell floors eng') && names.has('corridor signs')") + '  return out;', 1)

SHOTS = [  # (name, door id to stand by, metres along the corridor, metres out from the door)
  ('deck4-outer-ring', '4-C05', 3.0, 1.1),
  ('deck4-inner-ring', '4-library', -4.0, 1.1),
]
SHOT_JS = r"""([id, along, out]) => { const d = SHELL[4].doors.find((q) => q.s.id === id), [x, z] = [d.p[1], d.p[0] - 64], n = [d.n[1], d.n[0]], u = [d.u[1], d.u[0]];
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
    shots = os.environ.get('SHOTS', '/tmp/deck4-shots'); os.makedirs(shots, exist_ok=True)
    for name, did, along, out in SHOTS:
      await pg.evaluate(SHOT_JS, [did, along, out]); await pg.wait_for_timeout(1500)
      await pg.screenshot(path=os.path.join(shots, name + '.png'))
    await b.close()
    bad = 0
    for n, okk, info in res:
      print(('PASS ' if okk else 'FAIL ') + n + (f'  [{info}]' if info else '')); bad += 0 if okk else 1
    if errs: print('page errors:', errs); bad += 1
    print(f'{len(res) - bad}/{len(res)} passed'); sys.exit(1 if bad else 0)
asyncio.run(run())
