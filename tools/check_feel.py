# The sound of each space (js/feel.js): at known spots the ship must know what kind of space it is in, the levels it
# sets must be sane numbers, a door must make its sound once as it opens and once as it shuts, and nothing may throw.
# usage: python3 tools/check_feel.py <site_dir>
import asyncio, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import check_stations
from check_stations import route, CHROME
from playwright.async_api import async_playwright
root = sys.argv[1]; check_stations.root = root
# deck, x, z, the kind of space expected there
SPOTS = [(1, 0, 3.2, 'bridge'), (2, 1.3, 8, 'corr'), (2, -3, 0, 'cabin'), (2, 2, 21, 'ward'), (3, 0.4, 4.0, 'corr'), (3, -13.0, -4.0, 'med'),
         (4, -5, 15.2, 'lounge'), (4, 5, 13.4, 'gym'), (4, 10.2, 0, 'corr'), (5, 11.7, 0, 'corr'), (6, -0.8, 55, 'tport'), (6, -0.8, 62.8, 'corrE'), (6, 8.6, 72.5, 'eng'),
         (7, 2.4, 55, 'cic'), (7, -3.2, 70, 'eng'), (7, 9.5, 108, 'bay'), (9, 0, 62, 'corrE')]
GO = "([n, x, z]) => { state.sitting = false; liftPlace(n >= 5 ? 2 : 1); liftSetDeck(n); player.x = x; player.z = z; }"
async def run():
  bad = []; n = 0
  def ok(c, msg):
    nonlocal n; n += 1
    if not c: bad.append(msg); print('FAIL', msg)
  async with async_playwright() as p:
    b = await p.chromium.launch(executable_path=CHROME, args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'])
    pg = await (await b.new_context(viewport={'width': 640, 'height': 360})).new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:300]))
    await pg.route('**/*', route); await pg.goto('https://example.test/')
    await pg.wait_for_function('typeof window.SANTA_FE_HERO === "function" && window.SANTA_FE_BAKED', timeout=240000)
    await pg.evaluate("() => { hideIntro(); window.__d = []; const f = FEEL.rig.door; FEEL.rig.door = function (o, h, v, p) { window.__d.push([o, h, v, p]); return f.apply(this, arguments); }; }")
    await pg.wait_for_timeout(500)
    ok(await pg.evaluate("() => !!(AC && FEEL.rig && AC.state === 'running')"), 'the audio starts and feel.js has its rig')
    for d, x, z, want in SPOTS:
      await pg.evaluate(GO, [d, x, z]); await pg.evaluate('() => { window.__f = 0; const f = () => { if (++window.__f < 40) requestAnimationFrame(f); }; requestAnimationFrame(f); }'); await pg.wait_for_function('window.__f >= 40', timeout=120000)  # 40 frames on (a deck's first visit builds it)
      r = await pg.evaluate("() => ({ key: FEEL.key, loc: lastLoc, o: FEEL.o, m: feelMix(FEEL.key, FEEL.o) })")
      ok(r['key'] == want, f"Deck {d} at {x}, {z} ({r['loc']}): expected {want}, got {r['key']}")
      m = r['m']; nums = [m['hull'], m['air'], m['airF'], m['hiss'], m['eng'], m['engRate'], m['core'], m['shim'], m['rev']] + m['tone']
      ok(all(isinstance(v, (int, float)) and v == v and 0 <= v < 2000 for v in nums) and m['eng'] < 0.5 and m['core'] < 0.2, f"Deck {d} {want}: levels are sane ({m})")
    # the engines grow toward the core: Deck 7's lobby is louder than Deck 4's corridor, and the core room louder still
    lv = await pg.evaluate("() => [feelMix('corr', { d: 95 }).eng, feelMix('corrE', { d: 20 }).eng, feelMix('eng', { d: 3, core: 1 }).eng]")
    ok(lv[0] < lv[1] < lv[2], f'the engine thrum grows toward main engineering ({lv})')
    # a standard room: walk up to a cabin door on Deck 4 (it opens), step in, step away (it shuts)
    R = await pg.evaluate("() => { liftPlace(1); liftSetDeck(4); const R = RK.decks[4].rooms.find((q) => q.s.type === 'cabin'); return { x: R.door.wx, z: R.door.wz, ix: (R.bb[0] + R.bb[1]) / 2, iz: (R.bb[2] + R.bb[3]) / 2 }; }")
    await pg.evaluate("() => { window.__d.length = 0; }")
    await pg.evaluate("([x, z]) => { player.x = x; player.z = z; }", [R['x'] + 0.2, R['z'] + 0.2]); await pg.wait_for_timeout(1500)
    d1 = await pg.evaluate("() => window.__d.slice()"); ok(len([e for e in d1 if e[0]]) >= 1 and all(0 < e[2] < 0.2 and -1 <= e[3] <= 1 for e in d1), f'a door sounds as it opens ({d1})')
    await pg.evaluate("([x, z]) => { player.x = x; player.z = z; }", [R['ix'], R['iz']]); await pg.wait_for_timeout(2500)
    k = await pg.evaluate("() => [FEEL.key, FEEL.o.open, window.__d.filter((e) => !e[0]).length]")
    ok(k[0] == 'cabin', f'inside a Deck 4 cabin the space is a cabin (got {k[0]})'); ok(k[2] >= 1 or k[1] > 0.5, f'the door shuts behind you with its sound, or is still open ({k})')
    await pg.evaluate("() => { $('sound-btn').click(); }"); await pg.wait_for_timeout(300)
    ok(await pg.evaluate("() => sndOut.gain.value === 0 && !soundOn"), 'the sound button silences everything'); await pg.evaluate("() => { $('sound-btn').click(); }")
    ok(not errs, f'no page errors ({errs[:3]})'); await b.close()
  print(f"{'PASS' if not bad else 'FAIL'}: {n - len(bad)}/{n}"); sys.exit(1 if bad else 0)
asyncio.run(run())
