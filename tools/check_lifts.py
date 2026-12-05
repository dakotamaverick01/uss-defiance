# Lifts 3 and 4 check (stage B, Nov 29): the starboard (3) and port (4) lifts at the ends of Deck 3's side spokes, Decks 3-6.
# Each deck has their landing doors where the lift's face says (lift.js shaftFace); you walk up on Deck 3 and the car comes
# to that lift; it rides to every deck; on arrival you face the open doors (the car turns round with you between decks
# whose doors face opposite ways) and walk out into the corridor; the doors close behind you and stop you while shut.
# Lift 3 rides to every deck; Lift 4, the same code mirrored, to Deck 5 and back (to keep the run short).
# usage: python3 tools/check_lifts.py <site_dir>    (prints PASS/FAIL lines; exits 1 on any FAIL; about 2 minutes)
import asyncio, sys, os
from playwright.async_api import async_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import check_stations
from check_stations import route, CHROME
root = sys.argv[1] if len(sys.argv) > 1 else '.'; check_stations.root = root

JS = r"""async () => {
  const out = [], ok = (n, p, i) => out.push([n, !!p, i === undefined ? '' : String(i)]), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  clock.getDelta = () => 1 / 30; const wait = async (ms) => { const e = elapsed + ms / 1000; while (elapsed < e) await sleep(10); };
  const at = (x, z, yaw) => { player.x = x; player.z = z; player.yaw = yaw; walk.vx = walk.vz = 0; player.y = floorH(x, z) + EYE; };
  const go = async (ms, yaw) => { if (yaw !== undefined) player.yaw = yaw; keys.KeyW = true; await wait(ms); keys.KeyW = false; await wait(300); };
  const yawTo = (dx, dz) => Math.atan2(-dx, -dz), angle = (a) => Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
  const ride = async (n) => { liftGo(n); let k = 0; while ((LIFT.phase !== 'idle' || LIFT.door < 0.9) && k++ < 600) await wait(100); };
  // out of the car's door: the face's outward direction (from the car's middle to its door)
  const outDir = (s, n) => { const [at] = shaftFace(s, n), m = liftXf(s, (CAR.x0 + CAR.x1) / 2, (CAR.z0 + CAR.z1) / 2, n), L = Math.hypot(at[0] - m[0], at[1] - m[1]); return [(at[0] - m[0]) / L, (at[1] - m[1]) / L]; };
  $('intro').hidden = true; player.pitch = 0; window.footstep = () => {};
  liftPlace(1); liftSetDeck(1); at((CAR.x0 + CAR.x1) / 2, (CAR.z0 + CAR.z1) / 2, 0); await wait(300);
  for (const n of [3, 4, 5, 6]) deckBuild(n);
  // landing doors where the faces say, on every deck
  const where = [];
  for (const s of [3, 4]) for (const n of [3, 4, 5, 6]) { const d = deckOf(n)['door' + s] && deckOf(n)['door' + s](), [at] = shaftFace(s, n);
    if (!d) { where.push(`Lift ${s} Deck ${n}: none`); continue; }
    if (Math.hypot(d.x - at[0], d.z - at[1]) > 0.05) where.push(`Lift ${s} Deck ${n}: doors at ${d.x.toFixed(2)},${d.z.toFixed(2)}, face ${at}`); }
  ok('Lifts 3 and 4 have landing doors on Decks 3-6, where the car stops', !where.length, where.join('; '));
  for (const s of [3, 4]) {
    // on Deck 3, walk up to the lift from its spoke: the car comes to this lift and opens; walk in
    liftSetDeck(3); const [a3] = shaftFace(s, 3), o3 = outDir(s, 3);
    at(a3[0] + o3[0] * 1.3, a3[1] + o3[1] * 1.3, yawTo(-o3[0], -o3[1])); await wait(2500);
    const lf = deckOf(3)['door' + s]().L.position.x; // the landing door's left leaf slides from -0.3 to -0.86
    ok(`Lift ${s}: walking up to it on Deck 3 brings the car and opens it, landing doors and all`, LIFT.shaft === s && LIFT.door > 0.9 && lf < -0.8 && STATIONS.lift.title === 'Lift ' + s,
      'shaft ' + LIFT.shaft + ', doors ' + LIFT.door.toFixed(2) + ', landing leaf at ' + lf.toFixed(2) + ', label ' + STATIONS.lift.title);
    await go(1600); ok(`Lift ${s}: you can walk into the car from Deck 3`, LIFT.inside && LIFT.shaft === s, liftLocation());
    const bad = [];
    for (const n of s === 3 ? [4, 5, 6, 3] : [5, 3]) { console.log('lift', s, 'to deck', n);
      // stand in the car facing its back wall (the panel), ride, then turn round once and walk out
      const [ax, az] = shaftFace(s, LIFT.deck)[0], o0 = outDir(s, LIFT.deck), mid = liftXf(s, (CAR.x0 + CAR.x1) / 2, (CAR.z0 + CAR.z1) / 2);
      at(mid[0], mid[1], yawTo(o0[0], o0[1])); await wait(300); await ride(n);
      const o = outDir(s, n), face = angle(player.yaw - yawTo(o[0], o[1]));
      if (LIFT.deck !== n || !LIFT.inside) { bad.push(`Deck ${n}: deck ${LIFT.deck}, inside ${LIFT.inside}`); continue; }
      if (face > 0.05) bad.push(`Deck ${n}: facing ${face.toFixed(2)} rad off the doors`);
      const [fx, fz] = shaftFace(s, n)[0]; await go(2200);
      const past = (player.x - fx) * o[0] + (player.z - fz) * o[1];
      if (LIFT.inside || past < 0.8) bad.push(`Deck ${n}: didn't get out (${past.toFixed(2)} m past the doors, ${liftLocation()})`);
      // walk back in for the next ride (the doors stay open while you're near)
      await go(2000, yawTo(-o[0], -o[1])); if (!LIFT.inside) bad.push(`Deck ${n}: couldn't walk back in`);
    }
    ok(`Lift ${s} rides to ${s === 3 ? 'Decks 4, 5, 6 and back to 3' : 'Deck 5 and back to 3'}; each time you face the open doors and walk out into the corridor`, !bad.length, bad.join('; '));
    // step out and away: the doors close behind you, and their line is in the deck's collision
    const n = LIFT.deck, o = outDir(s, n), [fx, fz] = shaftFace(s, n)[0];
    await go(1800, yawTo(o[0], o[1])); at(fx + o[0] * 3.5, fz + o[1] * 3.5, 0); await wait(2500);
    const seg = liftDoorSegs().find(([q]) => Math.hypot((q[0] + q[2]) / 2 - fx, (q[1] + q[3]) / 2 - fz) < 0.3);
    ok(`Lift ${s}: its doors close once you've walked away, and stop you while shut`, LIFT.door < 0.05 && seg && seg[1], 'doors ' + LIFT.door.toFixed(2) + ', door line ' + JSON.stringify(seg));
  }
  // the directory in the car lists Decks 3-6 for these lifts
  ok('Lifts 3 and 4 serve Decks 3-6, starboard and port', SHAFTS[3].decks.join() === '3,4,5,6' && SHAFTS[4].decks.join() === '3,4,5,6' && SHAFTS[3].where === 'starboard' && SHAFTS[4].where === 'port');
  return out;
}"""

async def run():
  async with async_playwright() as p:
    b = await p.chromium.launch(executable_path=CHROME, args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    pg = await (await b.new_context(viewport={'width': 320, 'height': 180})).new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:300])); pg.on('console', lambda m: print('  ..', m.text, flush=True) if m.text.startswith('lift') else None)
    await pg.route('**/*', route); await pg.goto('https://example.test/')
    await pg.wait_for_function('typeof window.SANTA_FE_HERO === "function" && window.SANTA_FE_BAKED', timeout=240000)
    res = await pg.evaluate(JS)
    await b.close()
    bad = 0
    for n, okk, info in res:
      print(('PASS ' if okk else 'FAIL ') + n + (f'  [{info}]' if info else '')); bad += 0 if okk else 1
    if errs: print('page errors:', errs); bad += 1
    print(f'{len(res) - bad}/{len(res)} passed'); sys.exit(1 if bad else 0)
asyncio.run(run())
