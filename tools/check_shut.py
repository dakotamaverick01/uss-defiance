# Don't draw what a shut door hides (js/shut.js): standing in a closed room with its doors shut, the picture must be
# exactly the same with the culling on as with it off, in eight directions, and it must draw fewer objects; walking to
# the door must bring everything back; and nothing may throw. Prints the draw calls saved in each room.
# usage: python3 tools/check_shut.py <site_dir>
import asyncio, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import check_stations
from check_stations import route, CHROME
from playwright.async_api import async_playwright
root = sys.argv[1]; check_stations.root = root
# name, deck, then x, z (a hero room) or a standard room's type (the first of that type on the deck)
ROOMS = [('transporter room', 6, 0, 54), ('CIC', 7, 0, 54), ('gym', 4, 5.5, 14), ('Deck 4 cabin', 4, 'cabin'), ('Deck 4 guest suite', 4, 'guest'),
         ('Deck 5 crew quad', 5, 'quad'), ('Deck 5 lab', 5, 'lab'), ('Deck 6 machinery room', 6, 'machinery'), ('Deck 9 machinery room', 9, 'machinery')]
FRAMES = "(k) => { window.__f = 0; const f = () => { if (++window.__f < k) requestAnimationFrame(f); }; requestAnimationFrame(f); }"
SPOT = "([n, k]) => { liftPlace(n >= 5 ? 2 : 1); liftSetDeck(n); const R = RK.decks[n].rooms.find((q) => q.s.type === k); if (!R) return null; const P = R.wp; let x = 0, z = 0; P.forEach((p) => { x += p[0] / P.length; z += p[1] / P.length; }); return [x, z, R.door.wx, R.door.wz]; }"
GO = "([n, x, z]) => { state.sitting = false; liftPlace(n >= 5 ? 2 : 1); liftSetDeck(n); player.x = x; player.z = z; }"
# both pictures in one go, so every moving thing is at the same moment in each
SHOT = r"""([n, x, z]) => { const W = 480, H = 270, rt = new THREE.WebGLRenderTarget(W, H), cam = new THREE.PerspectiveCamera(75, W / H, 0.05, 2000), y = deckY(n) + 1.65, out = { on: [], off: [], diff: 0, hid: 0, sealed: false };
  const shoot = (a) => { cam.position.set(x, y, z); cam.lookAt(x + Math.sin(a) * 5, y - 0.5, z + Math.cos(a) * 5); cam.updateMatrixWorld(); renderer.info.autoReset = false; renderer.info.reset(); renderer.setRenderTarget(rt); renderer.render(scene, cam);
    const px = new Uint8Array(W * H * 4); renderer.readRenderTargetPixels(rt, 0, 0, W, H, px); return [renderer.info.render.calls, renderer.info.render.triangles, px]; };
  scene.updateMatrixWorld(true); SHUT.off = false; shutFrame(); out.sealed = !!SHUT.cur; out.hid = SHUT.count;
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; SHUT.off = false; shutFrame(); const A = shoot(a); SHUT.off = true; shutFrame(); const B = shoot(a); let d = 0; for (let j = 0; j < A[2].length; j += 4) if (Math.abs(A[2][j] - B[2][j]) + Math.abs(A[2][j + 1] - B[2][j + 1]) + Math.abs(A[2][j + 2] - B[2][j + 2]) > 6) d++;
    out.on.push([A[0], A[1]]); out.off.push([B[0], B[1]]); out.diff = Math.max(out.diff, d); }
  SHUT.off = false; shutFrame(); renderer.setRenderTarget(null); rt.dispose(); return out; }"""
async def run():
  bad = []; n = 0
  def ok(c, msg):
    nonlocal n; n += 1; print(('PASS ' if c else 'FAIL ') + msg)
    if not c: bad.append(msg)
  async with async_playwright() as p:
    b = await p.chromium.launch(executable_path=CHROME, args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    pg = await (await b.new_context(viewport={'width': 640, 'height': 360})).new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:300]))
    await pg.route('**/*', route); await pg.goto('https://example.test/')
    await pg.wait_for_function('typeof window.SANTA_FE_HERO === "function" && window.SANTA_FE_BAKED', timeout=240000)
    await pg.evaluate("() => { hideIntro(); }")
    async def frames(k): await pg.evaluate(FRAMES, k); await pg.wait_for_function(f'window.__f >= {k}', timeout=240000)
    for r in ROOMS:
      name, d = r[0], r[1]; door = None
      if isinstance(r[2], str):
        s = await pg.evaluate(SPOT, [d, r[2]])
        if not s: ok(False, f'{name}: no such room on Deck {d}'); continue
        x, z, door = s[0], s[1], s[2:]
      else: x, z = r[2], r[3]
      if door: await pg.evaluate(GO, [d, door[0], door[1]]); await frames(40)  # walk up to its door first, so the room is built
      await pg.evaluate(GO, [d, x, z]); await frames(150)  # stand inside until the door has shut behind you
      o = await pg.evaluate(SHOT, [d, x, z]); on = max(c for c, t in o['on']); off = max(c for c, t in o['off']); t_on = max(t for c, t in o['on']); t_off = max(t for c, t in o['off'])
      ok(o['sealed'] and o['hid'] > 0, f"{name}: closed with its door shut, {o['hid']} objects outside switched off")
      ok(o['diff'] == 0, f"{name}: the picture is the same with culling on and off in all eight directions  [{o['diff']} pixels differ at worst]")
      ok(on < off, f"{name}: worst view {off} draw calls -> {on} ({t_off} -> {t_on} triangles)")
      if door:
        await pg.evaluate(GO, [d, door[0], door[1]]); await frames(8)
        ok(await pg.evaluate("() => !SHUT.cur && SHUT.count === 0 && SHUT.hid.length === 0"), f'{name}: at its door (opening), everything is drawn again')
    await pg.evaluate(GO, [4, -5, 15]); await frames(20)
    ok(await pg.evaluate("() => !SHUT.cur && SHUT.count === 0"), 'the crew lounge (an open archway, no door) is left alone')
    await pg.evaluate(GO, [4, 10.2, 0]); await frames(8)
    ok(await pg.evaluate("() => !SHUT.cur && SHUT.count === 0"), 'in a corridor nothing is switched off')
    ok(not errs, f'no page errors ({errs[:3]})'); await b.close()
  print(f"{'PASS' if not bad else 'FAIL'}: {n - len(bad)}/{n}"); sys.exit(1 if bad else 0)
asyncio.run(run())
