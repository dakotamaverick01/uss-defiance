# Main engineering check (roadmap E2): Lift 2 runs (Deck 3 to Deck 7), main engineering on Decks 5-7 is built and
# walkable: the lobby, the door into the room, the rail round the core holds you, both stairs carry you a deck up and
# back down (switching the deck you are on halfway), a car called from a deck it isn't on comes to you, the light is
# computed, the screens and the core move (E3), and Lift 1 still opens on its sealed lobby on Deck 5.
# usage: python3 tools/check_eng.py <site_dir>    (prints PASS/FAIL lines; exits 1 on any FAIL; about 5 minutes)
import asyncio, sys, os
from playwright.async_api import async_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import check_stations
from check_stations import route, CHROME
root = sys.argv[1] if len(sys.argv) > 1 else '.'; check_stations.root = root

JS = r"""async () => {
  const out = [], ok = (n, p, i) => out.push([n, !!p, i === undefined ? '' : String(i)]), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  clock.getDelta = () => 1 / 30; const wait = async (ms) => { const e = elapsed + ms / 1000; while (elapsed < e) await sleep(10); };
  const idle = async (cap) => { let n = 0; while (LIFT.phase !== 'idle' && n++ < (cap || 400)) await wait(100); };
  const at = (x, z, yaw) => { player.x = x; player.z = z; player.yaw = yaw || 0; walk.vx = walk.vz = 0; player.y = floorH(x, z) + EYE; };
  const go = async (ms, yaw) => { if (yaw !== undefined) player.yaw = yaw; keys.KeyW = true; await wait(ms); keys.KeyW = false; await wait(300); };
  const carMid = () => liftXf(2, (CAR.x0 + CAR.x1) / 2, (CAR.z0 + CAR.z1) / 2);
  $('intro').hidden = true; player.pitch = 0; window.footstep = () => {};
  // Deck 3: walk up to Lift 2; the car comes over to it and the doors open
  liftSetDeck(3); at(0.0, ENG_LIFT2[1], -Math.PI / 2); await wait(1500);
  ok('on Deck 3, walking up to Lift 2 brings the car to it and opens the doors', LIFT.shaft === 2 && LIFT.door > 0.9, 'shaft ' + LIFT.shaft + ', doors ' + LIFT.door.toFixed(2));
  // step in, ride to Deck 7
  { const [x, z] = carMid(); at(x, z); await wait(300); }
  ok('inside the Lift 2 car', LIFT.inside && liftLocation() === 'Lift 2 · Deck 3', liftLocation());
  const tr0 = elapsed; liftGo(7); let held = false; { let n = 0; while (LIFT.phase !== 'idle' && n++ < 400) { if (LIFT.phase === 'moving' && deckOf(7).ready === false) held = true; await wait(100); } }
  ok('the first ride lights the deck in a background thread, the car waiting until it is ready', ENG.Lp && runInWorker.last === 'worker' && deckOf(7).ready === true && BAKE.decks[7].ok, 'worker: ' + runInWorker.last + ', waited for it: ' + held + ', ride ' + (elapsed - tr0).toFixed(1) + ' s game time');
  ok('Lift 2 rides to Deck 7 and main engineering is there', LIFT.deck === 7 && LIFT.carAt === 7 && ENGROOT.visible && !LIFT.stub.visible && ENG.built, 'deck ' + LIFT.deck + ', built in ' + deckOf(7).buildMs + ' ms');
  // out into the lobby and through the door into main engineering
  at(-0.8, 63.0, Math.PI); await wait(400);
  ok('the Lift 2 lobby', liftLocation() === 'Lift 2 lobby · Deck 7' && surfaceUnder() === 'plate', liftLocation() + ', ' + surfaceUnder());
  // the CIC, forward of the lobby: in through its door; the table stops you; its screens redraw
  await go(2600, 0);
  ok('forward through the door into the combat information center', liftLocation() === 'Combat information center · Deck 7' && player.z < 59.4, liftLocation() + ' at z ' + player.z.toFixed(2));
  at(0, 58.6, 0); await go(2500, 0);
  ok('the tactical table stops you at its edge', player.z > 56.2 + 0.2 && player.z < 58, 'stopped at z ' + player.z.toFixed(2) + ' (table edge 56.2)');
  { at(0, 58.6, 0); engFrame(20); const k0 = CIC.faces.map((f) => f.k).join(); engFrame(20.7); const k1 = CIC.faces.map((f) => f.k).join(), st = STATIONS.cictable && STATIONS.cictable.panel();
    ok('the CIC: table, consoles, displays and its own light, the screens redrawing', k0 !== k1 && st && CIC.props.station[0].count === 6 && CIC.props.wall[0].count === 6 && ENG.lights.filter((l) => l[4] === 'C').length > 10, 'faces ' + k0 + ' -> ' + k1 + ', ' + ENG.lights.filter((l) => l[4] === 'C').length + ' lights'); }
  at(-0.8, 63.0, Math.PI); await wait(300);
  await go(2500, Math.PI);
  ok('through the door into main engineering', liftLocation() === 'Main engineering · Deck 7' && player.z > 66, liftLocation() + ' at z ' + player.z.toFixed(2));
  // the rail round the core's pit holds you
  at(0, 82 - 4.2, Math.PI); await go(2500, Math.PI); const dc = Math.hypot(player.x, player.z - 82);
  ok('the rail round the core holds you clear of its pit', dc > 2.9 && player.y > deckY(7) + EYE - 0.05, 'stopped ' + dc.toFixed(2) + ' m from the core');
  // the port stair: up to Deck 6
  at(-9.2, 146.9 - 64, 0); await go(4600, 0);
  ok('up the port stair to Deck 6 (the deck switches halfway)', LIFT.deck === 6 && Math.abs(player.y - (deckY(6) + EYE)) < 0.1 && /gallery · Deck 6/.test(liftLocation()), 'deck ' + LIFT.deck + ', eye ' + player.y.toFixed(2) + ', ' + liftLocation());
  // the starboard stair: up to Deck 5
  at(9.2, 146.9 - 64, 0); await go(4600, 0);
  ok('up the starboard stair to Deck 5', LIFT.deck === 5 && Math.abs(player.y - (deckY(5) + EYE)) < 0.1 && /upper gallery · Deck 5/.test(liftLocation()), 'deck ' + LIFT.deck + ', ' + liftLocation());
  // the well's rail holds you on Deck 5
  at(0, 72.5, Math.PI); await go(2500, Math.PI);
  ok('the rail round the well holds you on Deck 5', player.z < 138.5 - 64 - 0.2 && LIFT.deck === 5, 'stopped at m ' + (player.z + 64).toFixed(2));
  // back down the starboard stair to Deck 6
  at(9.2, 139.3 - 64, Math.PI); await go(4600, Math.PI);
  ok('back down the starboard stair to Deck 6', LIFT.deck === 6 && Math.abs(player.y - (deckY(6) + EYE)) < 0.1, 'deck ' + LIFT.deck + ', eye ' + player.y.toFixed(2));
  // stepping off the side of a stairwell isn't possible: the rail on Deck 6 beside the port stair's opening
  at(-7.6, 143 - 64, Math.PI / 2); await go(2000, Math.PI / 2);
  ok('the rail beside the port stair’s opening holds you on Deck 6', player.x > -8.5 + 0.1 && LIFT.deck === 6, 'x ' + player.x.toFixed(2));
  // the transporter room, forward of Deck 6's lobby: in through its door, the console stops you, up onto the dais, energize
  at(-0.8, 63.0, 0); await wait(300); await go(2600, 0);
  ok('forward through the door into the transporter room', liftLocation() === 'Transporter room · Deck 6' && player.z < 59.4, liftLocation() + ' at z ' + player.z.toFixed(2));
  at(0, 59.2, 0); await go(2500, 0);
  ok('the transporter console stops you at its front', player.z > 57.2 && player.z < 58.6, 'stopped at z ' + player.z.toFixed(2) + ' (console front 57.2)');
  at(-3.2, 52, -Math.PI / 2); keys.KeyW = true; for (let i = 0; i < 80 && Math.hypot(player.x, player.z - 52) > 0.9; i++) await wait(50); keys.KeyW = false; await wait(400); { const d = Math.hypot(player.x, player.z - 52);
    ok('up the step onto the dais (the eye rises with it)', d < 1.95 && Math.abs(player.y - (deckY(6) + 0.32 + EYE)) < 0.12, 'at ' + d.toFixed(2) + ' m from its centre, eye ' + (player.y - deckY(6)).toFixed(2)); }
  { const st = STATIONS.tpcon && STATIONS.tpcon.panel(); st.acts[0].fn(); engFrame(30); engFrame(31.2); const mid = TPORT.beam.visible && TPORT.k > 0.9; engFrame(36);
    ok('energize: the beam rises over the seven pads and fades; the room has its own light', mid && !TPORT.go && !TPORT.beam.visible && TPORT.pads[0].count === 7 && ENG.lights.filter((l) => l[4] === 'T').length > 8, 'mid-beam ' + mid + ', ' + ENG.lights.filter((l) => l[4] === 'T').length + ' lights');
    STATIONS.tpcon.panel().acts[1].fn(); engFrame(40); engFrame(45);
    ok('the cargo pad beams a container aboard', TPORT.cargo && TPORT.box.visible, 'cargo ' + TPORT.cargo); }
  // Lift 2 from Deck 6: the car is still on Deck 7, so it comes up first
  at(-0.2, ENG_LIFT2[1], -Math.PI / 2); await wait(400); const fetch = LIFT.phase; await idle(); await wait(1500);
  ok('called from Deck 6, the car (left on Deck 7) comes up, then opens', fetch === 'fetch' && LIFT.carAt === 6 && LIFT.door > 0.9, fetch + ' -> at ' + LIFT.carAt + ', doors ' + LIFT.door.toFixed(2));
  // E3: the consoles' screens and the core's plasma move (shared canvases redrawn, the shader's clock advancing)
  engFrame(20); const k0 = ENG.faces.map((f) => f.k).join(), p0 = ENGM.plasma.uniforms.t.value; engFrame(20.6); const k1 = ENG.faces.map((f) => f.k).join(), p1 = ENGM.plasma.uniforms.t.value;
  ok('the screens redraw and the core\u2019s plasma moves', k0 !== k1 && (reduceMotion || p1 > p0) && ENG.props.pil && ENG.props.pil[0].count > 20, 'faces ' + k0 + ' -> ' + k1 + ', plasma t ' + p0 + ' -> ' + p1 + ', ' + (ENG.props.pil ? ENG.props.pil[0].count : 0) + ' pilasters');
  // the light: computed, shared by all three decks
  const L = ENG.L, d = L.data; let lit = 0, tot = 0; for (let i = 0; i < d.length; i += 4) { tot++; if (d[i] + d[i + 1] + d[i + 2] > 30) lit++; }
  ok('one computed light for Decks 5-7, the same on each', BKD[5] && BKD[6] && BKD[7] && BKD[5].pr === BKD[7].pr && BAKE.decks[5].ok && BAKE.decks[6].ok && BAKE.decks[7].ok, L.dims.join('x') + ', ' + Math.round(100 * lit / tot) + '% of probe faces lit');
  // speed pass: auto resolution steps down when frames are slow and back up after easy seconds
  { const P = window.DEFIANCE_PERF, D = P.dyn, pr0 = renderer.getPixelRatio(); D.force = true; D.lastChange = 0; P.dynStep(40, 50, 1e7); const prA = renderer.getPixelRatio(); P.dynStep(40, 50, 1e7); const pr1 = renderer.getPixelRatio();
    D.lastChange = 0; for (let i = 0; i < 7; i++) P.dynStep(12, 20, 2e7); const prB = renderer.getPixelRatio(); P.dynStep(12, 20, 2e7); const pr2 = renderer.getPixelRatio(); D.force = false; D.k = 1; P.apply();
    ok('auto resolution: fewer pixels after two slow seconds (not one), back up after eight easy seconds (not seven)', prA === pr0 && pr1 < pr0 * 0.9 && prB === pr1 && pr2 > pr1, [pr0, prA, pr1, prB, pr2].map((v) => v.toFixed(2)).join(' -> ')); }
  // Lift 1 to Deck 5 opens onto the deck itself since stage B part 2 (the saucer, D5; check_deck5 walks it)
  liftPlace(1); liftSetDeck(5); await wait(300); // (the arriving deck shows once its drawn images are unpacked: decks.js deckMemChanged)
  ok('Lift 1 on Deck 5 opens onto the deck (no sealed lobby), its saucer showing', !LIFT.stub.visible && ENGROOT.visible && D5.G.visible, 'stub ' + LIFT.stub.visible);
  liftSetDeck(1);
  return out;
}"""

async def run():
  async with async_playwright() as p:
    b = await p.chromium.launch(executable_path=CHROME, args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    pg = await (await b.new_context(viewport={'width': 960, 'height': 540})).new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:300]))
    await pg.route('**/*', route); await pg.goto('https://example.test/')
    await pg.wait_for_function('typeof window.DEFIANCE_HERO === "function" && window.DEFIANCE_BAKED', timeout=240000)
    res = await pg.evaluate(JS); await b.close()
    bad = 0
    for n, okk, info in res:
      print(('PASS ' if okk else 'FAIL ') + n + (f'  [{info}]' if info else '')); bad += 0 if okk else 1
    if errs: print('page errors:', errs); bad += 1
    print(f'{len(res) - bad}/{len(res)} passed'); sys.exit(1 if bad else 0)
asyncio.run(run())
