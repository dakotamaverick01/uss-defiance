# The ship reacts as one (js/react.js): shipNow() must follow the alert state, a combat drill and a transport; each must
# post a note, sound through the ship (the PA call, a thud for each drill hit) and show on the live boards of main
# engineering, the CIC and the transporter room; and nothing may throw.
# usage: python3 tools/check_react.py <site_dir>
import asyncio, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import check_stations
from check_stations import route, CHROME
from playwright.async_api import async_playwright
root = sys.argv[1]; check_stations.root = root
FRAMES = "(k) => { window.__f = 0; const f = () => { if (++window.__f < k) requestAnimationFrame(f); }; requestAnimationFrame(f); }"
GO = "([n, x, z]) => { state.sitting = false; liftPlace(2); liftSetDeck(n); player.x = x; player.z = z; }"
# how much of a board's line strip is lit (the strip is dark when there is nothing to say)
LIT = "([canvas, where]) => { const c = eval(canvas), [x, y, w, h] = REACT.at[where], d = c.getContext('2d').getImageData(x, y, w, h).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 200) n++; return n; }"
async def run():
  bad = []; n = 0
  def ok(c, msg):
    nonlocal n; n += 1; print(('PASS ' if c else 'FAIL ') + msg)
    if not c: bad.append(msg)
  async with async_playwright() as p:
    b = await p.chromium.launch(executable_path=CHROME, args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'])
    pg = await (await b.new_context(viewport={'width': 640, 'height': 360})).new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:300]))
    await pg.route('**/*', route); await pg.goto('https://example.test/')
    await pg.wait_for_function('typeof window.DEFIANCE_HERO === "function" && window.DEFIANCE_BAKED', timeout=240000)
    async def frames(k): await pg.evaluate(FRAMES, k); await pg.wait_for_function(f'window.__f >= {k}', timeout=240000)
    async def go(d, x, z): await pg.evaluate(GO, [d, x, z]); await frames(40)
    now = lambda: pg.evaluate("() => JSON.parse(JSON.stringify(shipNow()))")
    await pg.evaluate("() => { hideIntro(); }"); await frames(20)
    await pg.evaluate("() => { window.__s = { call: [], thud: 0 }; const R = FEEL.rig, c = R.call, t = R.thud; R.call = function (k) { window.__s.call.push(k); return c.apply(this, arguments); }; R.thud = function () { window.__s.thud++; return t.apply(this, arguments); }; }")
    s = await now(); ok(s['alert'] == 'green' and s['drill'] is None and s['transport'] is None and s['busy'] == 0 and s['line'] is None and s['notes'] == [], f'at rest the ship has nothing to say ({s})')
    # yellow, then green
    await pg.evaluate("() => setAlert('yellow')"); await frames(6); s = await now()
    ok(s['alert'] == 'yellow' and 0 < s['busy'] < 1 and s['line'] and 'YELLOW' in s['line']['text'], f"yellow alert: a note and a line ({s['line']})")
    await pg.evaluate("() => setAlert('green')"); await frames(6); s = await now(); c = await pg.evaluate("() => window.__s.call.slice()")
    ok(s['busy'] == 0 and 'SECURE' in s['notes'][0]['text'] and c == ['yellow', 'secure'], f'standing down: a note, and the PA sounded for yellow and for secure ({c})')
    # a drill, started as the CIC's tactical officer does; watched from the CIC and then from main engineering
    await go(7, 0, 54)
    await pg.evaluate("() => { window.__s.call.length = 0; startDrill(); }"); await frames(30); s = await now()
    ok(s['drill'] is not None and s['busy'] >= 0.8 and s['line']['kind'] == 'red' and 'COMBAT DRILL' in s['line']['text'], f"a combat drill: shipNow() says so ({s['line']})")
    ok('drill' in await pg.evaluate("() => window.__s.call.slice()"), 'the drill is called on the PA')
    ok(await pg.evaluate("() => FEEL.o.stir") > 0.2, 'the sound of the ship stirs (engines up, vents down)')
    await pg.wait_for_function("() => sim.drill.hits >= 2", timeout=60000); await frames(4); t = await pg.evaluate("() => [window.__s.thud, sim.drill.hits]")
    ok(1 <= t[0] <= t[1], f'each hit is felt through the hull ({t[0]} thuds for {t[1]} hits)')
    lit = 0
    for _ in range(4): lit = max(lit, await pg.evaluate(LIT, ['CIC.L.g.canvas', 'cic'])); await frames(3)  # (the line flashes in a drill)
    ok(lit > 150, "the CIC's plot carries the drill's line")
    await go(7, -3.2, 70); await frames(20); ok(await pg.evaluate(LIT, ['ED.L.c', 'eng']) > 150, "main engineering's live board carries the drill's line")
    await pg.evaluate("() => stopDrill()"); await frames(6); s = await now(); ok(s['drill'] is None and 'DRILL COMPLETE' in s['notes'][0]['text'], f"the drill ends with a note ({s['notes'][0]['text']})")
    await pg.evaluate("() => setAlert('green')"); await frames(6)
    # a transport, watched in the transporter room; then its news in engineering
    await go(6, 0, 54); await pg.evaluate("() => tportEnergize('pads')"); await frames(25); s = await now()
    ok(s['transport'] is not None and s['transport']['kind'] == 'pads' and s['busy'] >= 0.3 and 'ENERGIZING' in s['notes'][0]['text'], f"a transport: shipNow() says so ({s['transport']})")
    ok(await pg.evaluate("() => FEEL.o.tp") > 0.1, 'the transporter room hears the beam rise')
    await go(6, 8.6, 72.5); await frames(10); ok(await pg.evaluate(LIT, ['ED.L.c', 'eng']) > 150, "main engineering's live board carries the transport's news")
    await go(6, 0, 54); await pg.wait_for_function("() => !TPORT.go", timeout=120000); await frames(8); s = await now()
    ok(s['transport'] is None and 'TRANSPORT COMPLETE' in s['notes'][0]['text'], f"the transport ends with a note ({s['notes'][0]['text']})")
    ok(await pg.evaluate(LIT, ['TPORT.L.g.canvas', 'tport']) > 150, "the transporter room's board carries the ship's news")
    ok(len(s['notes']) <= 6, 'the ship keeps only her last six notes')
    ok(not errs, f'no page errors ({errs[:3]})'); await b.close()
  print(f"{'PASS' if not bad else 'FAIL'}: {n - len(bad)}/{n}"); sys.exit(1 if bad else 0)
asyncio.run(run())
