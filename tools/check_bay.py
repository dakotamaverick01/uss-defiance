# Shuttlebay check (Decks 7-8, Nov 28): through the door in main engineering's aft wall onto the gallery; the booth's
# raised floor and its door; down a stair to the bay floor (the deck switches halfway); the craft and the carts stop
# you; the bay's own light (spaces B and F); the stations answer; flight control launches the runabout (doors open,
# it lifts and flies out, the doors close, its pad is clear to walk) and recovers it; the bay is hidden from the rest
# of engineering; the deck menu reaches Deck 8.
# usage: python3 tools/check_bay.py <site_dir>    (prints PASS/FAIL lines; exits 1 on any FAIL; about 3 minutes)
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
  $('intro').hidden = true; player.pitch = 0; window.footstep = () => {};
  // the deck menu to Deck 7, then aft through engineering to the bay door
  DEFIANCE_DECKS.go(7); await sleep(300); await wait(300);
  ok('the deck menu puts you in Deck 7\'s Lift 2 lobby, engineering built with the bay', LIFT.deck === 7 && ENG.built && SBAY.built && ENG.dg[8], liftLocation());
  at(0, 99.5, Math.PI); await wait(200);
  ok('in main engineering by its aft wall, the bay drawn (its door about to open)', liftLocation() === 'Main engineering · Deck 7' && SBAY.g8.visible, liftLocation() + ', bay shown ' + SBAY.g8.visible);
  await go(2600, Math.PI);
  ok('through the door into the shuttlebay\'s gallery', liftLocation() === 'Shuttlebay gallery · Deck 7' && player.z > 102.4, liftLocation() + ' at z ' + player.z.toFixed(2));
  // the booth: in through its door onto the raised floor
  at(-5.2, 105.5, Math.PI / 2); await wait(800); await go(1800, Math.PI / 2);
  ok('into flight control through its door, up onto its raised floor', liftLocation() === 'Flight control · Deck 7' && Math.abs(player.y - (deckY(7) + 0.15 + EYE)) < 0.03, liftLocation() + ', floor ' + (player.y - EYE - deckY(7)).toFixed(3));
  at(-5.2, 107.6, Math.PI / 2); await go(1800, Math.PI / 2);
  ok('the booth\'s glass side stops you outside it', player.x > -6.4 && liftLocation() !== 'Flight control · Deck 7', 'stopped at x ' + player.x.toFixed(2));
  // the rail along the well stops you; down the port stair to Deck 8
  at(-9.9, 120, -Math.PI / 2); await go(1800, -Math.PI / 2);
  ok('the catwalk rail stops you at the well', player.x < -8.7 && player.x > -9.5, 'stopped at x ' + player.x.toFixed(2));
  at(-7.8, 109.3, Math.PI); await go(4200, Math.PI);
  ok('down the port stair to the bay floor (the deck switches on the way)', LIFT.deck === 8 && liftLocation() === 'Shuttlebay · Deck 8' && Math.abs(player.y - (deckY(8) + EYE)) < 0.05, 'deck ' + LIFT.deck + ', ' + liftLocation() + ', y ' + player.y.toFixed(2));
  // the craft and the carts stop you
  at(0, 110.5, Math.PI); await go(2500, Math.PI);
  ok('the runabout stops you short of its tail', player.z < 115.4 && player.z > 113.5, 'stopped at z ' + player.z.toFixed(2) + ' (tail 115.5)');
  at(-8.85, 113.0, Math.PI / 2); await go(2000, Math.PI / 2);
  ok('the fuel cart against the port wall stops you (beside the stair)', LIFT.deck === 8 && player.x > -9.65, 'stopped at x ' + player.x.toFixed(2));
  at(0, 131, Math.PI); await go(2500, Math.PI);
  ok('the closed clamshell doors stop you', player.z < 134.7, 'stopped at z ' + player.z.toFixed(2));
  { const n = (k) => ENG.lights.filter((l) => l[4] === k).length;
    ok('the bay has its own light: high-bays, floods, under-mezzanine lights (B), the booth (F)', n('B') > 30 && n('F') >= 4 && ENG.L && ENG.L.dims[2] > 170, n('B') + ' B, ' + n('F') + ' F, grid ' + (ENG.L && ENG.L.dims.join('x'))); }
  { let fine = true; try { ['bay:status', 'bay:runabout', 'bay:utility', 'bay:lift', 'bay:tools', 'bay:coffee', 'bay:door', 'bay:boothdoor'].forEach((k) => STATIONS[k].panel()); } catch (e) { fine = String(e); }
    ok('the bay\'s stations answer', fine === true && STATIONS['bay:booth'].panel().acts.length === 2, fine); }
  // flight control: launch
  const segN = ENG.segs[8].length; STATIONS['bay:booth'].panel().acts[0].fn(); let saw = { open: 0, up: 0, out: 0 };
  for (let i = 0; i < 260 && SBAY.seq; i++) { await wait(100); if (SBAY.doorT > 0.99) saw.open = 1; if (SBAY.run.position.y > 0.8) saw.up = 1; if (!SBAY.run.visible) saw.out = 1; }
  ok('launch: the doors open, the runabout lifts off and flies out, the doors close behind it', saw.open && saw.up && saw.out && SBAY.runState === 'away' && SBAY.doorT === 0 && !SBAY.seq, JSON.stringify(saw) + ', ' + SBAY.runState + ', doors ' + SBAY.doorT);
  at(0, 113.0, Math.PI); await go(2500, Math.PI);
  ok('with the runabout away, its pad is clear to walk', player.z > 117 && ENG.segs[8].length === segN - 4, 'walked to z ' + player.z.toFixed(2));
  STATIONS['bay:booth'].panel().acts[0].fn(); for (let i = 0; i < 260 && SBAY.seq; i++) await wait(100);
  ok('recovery: back on pad A, the doors sealed', SBAY.runState === 'docked' && SBAY.run.visible && SBAY.run.position.y === 0 && SBAY.doorT === 0 && ENG.segs[8].length === segN, SBAY.runState + ', y ' + SBAY.run.position.y);
  // hidden from the rest of engineering
  liftSetDeck(6); const h6 = !SBAY.g8.visible; liftSetDeck(7); at(0, 82, 0); engFrame(1); const h7 = !SBAY.g8.visible;
  ok('the bay is hidden from Deck 6 and from the middle of engineering', h6 && h7, 'deck 6 ' + h6 + ', deck 7 core ' + h7);
  return out;
}"""

async def run():
  async with async_playwright() as p:
    b = await p.chromium.launch(executable_path=CHROME, args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    pg = await (await b.new_context(viewport={'width': 960, 'height': 540})).new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:300]))
    await pg.route('**/*', route); await pg.goto('https://example.test/')
    await pg.wait_for_function('typeof window.DEFIANCE_HERO === "function" && window.DEFIANCE_BAKED && window.DEFIANCE_DECKS', timeout=240000)
    res = await pg.evaluate(JS); await b.close()
    bad = 0
    for n, okk, info in res:
      print(('PASS ' if okk else 'FAIL ') + n + (f'  [{info}]' if info else '')); bad += 0 if okk else 1
    if errs: print('page errors:', errs); bad += 1
    print(f'{len(res) - bad}/{len(res)} passed'); sys.exit(1 if bad else 0)
asyncio.run(run())
