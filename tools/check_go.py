# The welcome card's loading bar, the "Go" menu's places (decknav.js goPlace) and the navigator's "Go there now"
# (Dec 4). Loads the game, waits for the Step aboard button to wake, jumps to each place, and checks you land on the
# right deck, near the room's door, with no page errors; saves pictures.
# usage: python3 tools/check_go.py <site_dir>   (pictures to $SHOTS, default /tmp/go-shots)
import asyncio, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import check_stations
from check_stations import route, CHROME
from playwright.async_api import async_playwright
check_stations.root = sys.argv[1] if len(sys.argv) > 1 else '.'
async def run():
  async with async_playwright() as p:
    b = await p.chromium.launch(executable_path=CHROME, args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    pg = await (await b.new_context(viewport={'width': 960, 'height': 540})).new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:300]))
    await pg.route('**/*', route); await pg.goto('https://example.test/')
    shots = os.environ.get('SHOTS', '/tmp/go-shots'); os.makedirs(shots, exist_ok=True); bad = 0
    def ok(name, cond, info=''):
      nonlocal bad; print(('PASS ' if cond else 'FAIL ') + name + (' [' + str(info) + ']' if info else '')); bad += 0 if cond else 1
    await pg.wait_for_timeout(3000); await pg.screenshot(path=os.path.join(shots, 'loading.png'))
    early = await pg.evaluate("document.getElementById('board-btn').disabled")
    await pg.wait_for_function("!document.getElementById('board-btn').disabled", timeout=240000)
    await pg.wait_for_timeout(800); await pg.screenshot(path=os.path.join(shots, 'welcome.png'))
    ok('the Step aboard button waits for the load, then wakes', early is True and await pg.evaluate("window.DEFIANCE_BAKED && !!window.DEFIANCE_HUDX"))
    await pg.evaluate("document.getElementById('board-btn').click()"); await pg.wait_for_timeout(500)
    await pg.evaluate("document.getElementById('deck-btn').click()"); await pg.wait_for_timeout(400); await pg.screenshot(path=os.path.join(shots, 'go-menu.png'))
    places = await pg.evaluate("window.DEFIANCE_DECKS.PLACES")
    ok('the Go menu lists the places', len(places) >= 12 and await pg.evaluate("document.querySelectorAll('#decknav .g.p button').length") == len(places))
    await pg.keyboard.press('Escape')
    for n, rid, name in places:
      await pg.evaluate("([n, id, name]) => window.DEFIANCE_DECKS.goPlace(n, id, name)", [n, rid, name])
      await pg.wait_for_timeout(6000 if n >= 3 else 3500)
      r = await pg.evaluate("""([n, id]) => { const N = n >= 3 ? navGraph(n) : null; let d = null;
        if (N && id) { const i = N.G.nodes.findIndex((nd) => nd.k === 'door' && (nd.room === id || (N.F.spaces.find((q) => (q.id || q.n) === nd.room) || {}).n === id)); if (i >= 0) { const w = N.W(N.G.nodes[i].p); d = Math.hypot(player.x - w[0], player.z - w[1]); } }
        return { deck: LIFT.deck, d, x: +player.x.toFixed(1), z: +player.z.toFixed(1), y: +player.y.toFixed(2) }; }""", [n, rid])
      good = r['deck'] == n and (rid is None or (r['d'] is not None and r['d'] < 2.0))
      ok(f'Go: {name} (Deck {n})', good, r)
      await pg.screenshot(path=os.path.join(shots, 'go-' + name.replace(' ', '-').replace('’', '') + '.png'))
    # the navigator: pick a room on Deck 4, then "Go there now"
    await pg.evaluate("navOpen(); NAV.deck = 4; NAV.cat = 'main'; navTabs(); navList();"); await pg.wait_for_timeout(500)
    tabs = await pg.evaluate("[...document.querySelectorAll('#nv-cats button')].map((b) => b.textContent)")
    ok('the navigator has no crew tab', 'CREW' not in tabs, tabs)
    await pg.evaluate("document.querySelector('#nv-list button').click()"); await pg.wait_for_timeout(300)
    await pg.screenshot(path=os.path.join(shots, 'navigator.png'))
    tgt = await pg.evaluate("NAV.sel && NAV.sel.name")
    await pg.evaluate("document.getElementById('nv-jump').click()"); await pg.wait_for_timeout(5000)
    ok('navigator: Go there now', await pg.evaluate("LIFT.deck === 4 && NAV.el.hidden"), tgt)
    await pg.screenshot(path=os.path.join(shots, 'nav-jump.png'))
    ok('no page errors', not errs, errs)
    await b.close(); sys.exit(1 if bad else 0)
asyncio.run(run())
