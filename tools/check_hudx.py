# Top-bar helpers check (hudx.js, Dec 2): the alert chip cycles green → yellow → red → green; the corner readout shows
# frames a second, the deck and the position code; the deck menu can put you at an exact spot; your spot is saved in
# this browser and the landing screen then offers "Continue where you were", which puts you back there; no page errors.
# (The Note box and the account copy of your spot need the page's database, which only the published page has.)
# usage: python3 tools/check_hudx.py <site_dir>
import asyncio, sys, os
from playwright.async_api import async_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import check_stations
from check_stations import route, CHROME
root = sys.argv[1] if len(sys.argv) > 1 else '.'; check_stations.root = root

JS1 = r"""async () => {
  const out = [], ok = (n, p, i) => out.push([n, !!p, i === undefined ? '' : String(i)]), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  clock.getDelta = () => 1 / 30; const wait = async (ms) => { const e = elapsed + ms / 1000; while (elapsed < e) await sleep(10); };
  $('intro').hidden = true; window.footstep = () => {};
  const seq = []; for (let i = 0; i < 3; i++) { $('alert-btn').click(); seq.push(state.alert); }
  ok('the alert chip cycles green → yellow → red → green', seq.join(',') === 'yellow,red,green', seq.join(','));
  SANTA_FE_DECKS.go(4, { x: -5, z: 14.2, yaw: 1.2 }); await wait(9000);
  ok('the deck menu puts you at an exact spot', LIFT.deck === 4 && Math.abs(player.x + 5) < 0.3 && Math.abs(player.z - 14.2) < 0.3, LIFT.deck + ' ' + player.x.toFixed(2) + ',' + player.z.toFixed(2));
  $('alert-btn').click(); ok('the chip works away from the bridge (Deck 4)', state.alert === 'yellow', state.alert); $('alert-btn').click(); $('alert-btn').click();
  await sleep(800); const t = $('hx-read').textContent; ok('the corner readout: fps, deck, position code', /^\d+ fps · D4 · 78 P5$/.test(t), t);
  ok('the Note button stays hidden without the page database', $('hx-note-btn').hidden);
  SANTA_FE_HUDX.saveSpot(); const s = JSON.parse(localStorage.getItem('santa-fe-place') || 'null');
  ok('your spot is saved in this browser', s && s.deck === 4 && Math.abs(s.x + 5) < 0.3, JSON.stringify(s));
  return out;
}"""
JS2 = r"""async () => {
  const out = [], ok = (n, p, i) => out.push([n, !!p, i === undefined ? '' : String(i)]), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  clock.getDelta = () => 1 / 30; const wait = async (ms) => { const e = elapsed + ms / 1000; while (elapsed < e) await sleep(10); };
  let b = null; for (let i = 0; i < 100 && !b; i++) { b = document.querySelector('.hx-continue'); await sleep(100); }
  ok('the landing screen offers to continue', !!b, b ? b.textContent : 'none'); if (!b) return out;
  window.footstep = () => {}; b.click(); await wait(9000);
  ok('continue puts you back where you were', LIFT.deck === 4 && Math.abs(player.x + 5) < 0.3 && Math.abs(player.z - 14.2) < 0.3 && $('intro').hidden, LIFT.deck + ' ' + player.x.toFixed(2) + ',' + player.z.toFixed(2));
  return out;
}"""

async def run():
  async with async_playwright() as p:
    b = await p.chromium.launch(executable_path=CHROME, args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    pg = await (await b.new_context(viewport={'width': 960, 'height': 540})).new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:300])); pg.on('console', lambda m: errs.append('console: ' + m.text[:300]) if m.type == 'error' else None)
    await pg.route('**/*', route); await pg.goto('https://example.test/')
    await pg.wait_for_function('typeof window.SANTA_FE_HERO === "function" && window.SANTA_FE_BAKED && window.SANTA_FE_HUDX', timeout=240000)
    res = await pg.evaluate(JS1)
    await pg.reload(); await pg.wait_for_function('typeof window.SANTA_FE_HERO === "function" && window.SANTA_FE_BAKED && window.SANTA_FE_HUDX', timeout=240000)
    res += await pg.evaluate(JS2)
    await pg.screenshot(path=os.environ.get('SHOT', '/tmp/hudx.png'))
    await b.close(); bad = 0
    for n, okk, info in res: print(('PASS ' if okk else 'FAIL ') + n + (f'  [{info}]' if info else '')); bad += 0 if okk else 1
    if errs: print('page errors:', errs[:10]); bad += 1
    print(f'{len(res) - bad}/{len(res)} passed'); sys.exit(1 if bad else 0)
asyncio.run(run())
