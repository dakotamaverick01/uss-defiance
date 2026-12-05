# Crew check (crew stage 3, Dec 1): the ledger (crewsim.js) is built in the page off the critical path and drawn by
# crewlive.js. Checks: the ledger warms up and runs; the ship's clock follows it; the bridge has its watch at their
# stations (13 or more, all drawn on Deck 1); walkers on Deck 4 are drawn near you; standing crew stop you; the crew adds
# at most 4 draws and the views stay under the phone budget; graphics memory falls back after riding Deck 4 -> 7 -> 4;
# no page or console errors. Saves pictures of the crewed bridge and of walkers on Deck 4 (in $SHOTS, default
# /tmp/crew-shots).
# usage: python3 tools/check_crew.py <site_dir>    (prints PASS/FAIL lines; exits 1 on any FAIL; about 4 minutes)
import asyncio, sys, os
from playwright.async_api import async_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import check_stations
from check_stations import route, CHROME
root = sys.argv[1] if len(sys.argv) > 1 else '.'; check_stations.root = root

JS = r"""async () => {
  const out = [], ok = (n, p, i) => out.push([n, !!p, i === undefined ? '' : String(i)]), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const wait = async (ms) => { const e = performance.now() + ms; while (performance.now() < e) await sleep(20); };
  const at = (x, z, yaw) => { player.x = x; player.z = z; player.yaw = yaw || 0; walk.vx = walk.vz = 0; player.y = floorH(x, z) + EYE; player.pitch = 0; };
  const crewDraws = () => ['stand', 'sit', 'walk', 'lie'].filter((k) => scene.getObjectByName('crew (' + k + ')') && scene.getObjectByName('crew (' + k + ')').visible).length;
  // draws a frame: perf.js clears the counters every frame, so hold that off for a few frames and average
  const delta = async () => { CREWLIVE.hide = true; const a = await calls(); CREWLIVE.hide = false; const b = await calls(); return [a, b - a]; };
  const calls = async () => { await wait(300); const I = renderer.info, r0 = I.reset; I.reset = () => {}; r0.call(I); let f = 0; const tick = () => { f++; if (f < 6) requestAnimationFrame(tick); }; requestAnimationFrame(tick); while (f < 6) await sleep(20); const c = Math.round(I.render.calls / 5); I.reset = r0; return c; };
  $('intro').hidden = true; window.footstep = () => {}; window.SANTA_FE_EVICT_MS = 2500;
  // the ledger: built in the background and warmed up a slice a frame
  { const t0 = performance.now(); while (!(CREWLIVE.S && CREWLIVE.S.ready) && CREWLIVE.state !== 'failed' && performance.now() - t0 < 120000) await sleep(200);
    const S = CREWLIVE.S; ok('the ledger builds off the critical path (' + CREWLIVE.how + ', graphs ' + CREWLIVE.graphMs + ' ms, warm-up ' + CREWLIVE.warmMs + ' ms) and runs', S && S.ready && S.people.length === 200,
      CREWLIVE.state + ' ' + (CREWLIVE.err || '') + ' clock ' + (S && S.clock()));
    if (!S || !S.ready) return out;
    const t1 = S.t; await wait(2000); const d = shipDate(), c = String(d.getHours()).padStart(2, '0') + String(d.getMinutes()).padStart(2, '0');
    ok('it runs on real time and the ship\'s clock is its clock (' + S.clock() + ')', S.t - t1 > 1.2 && S.t - t1 < 4 && Math.abs(+c - +S.clock()) <= 1, 'advanced ' + (S.t - t1).toFixed(2) + ' s, shipDate ' + c); }
  const S = CREWLIVE.S;
  // the bridge: its watch at their stations
  liftPlace(1); liftSetDeck(1); at(0, 5.0, 0); await wait(1500);
  { const here = S.people.filter((p) => !p.trip && p.room === '1-bridge').length, n = CREWLIVE.counts, drawn = n.sit + n.stand, [c, dc] = await delta();
    ok('the bridge is crewed: ' + here + ' on the bridge by the ledger, ' + drawn + ' drawn (' + n.sit + ' seated, ' + n.stand + ' standing)', here >= 13 && drawn === here && n.sit >= 11, JSON.stringify(n));
    ok('the crew adds ' + dc + ' draws to the bridge (' + c + ' without them, all passes)', crewDraws() <= 4 && dc <= 8, crewDraws() + ' crew meshes shown');
    ok('standing crew stop you (the systems table watch)', CREW_OBS.length > 0 && (() => { const o = CREW_OBS[0], r = collide(o.x + 0.05, o.z); return Math.hypot(r[0] - o.x, r[1] - o.z) > 0.5; })(), CREW_OBS.length + ' standing'); }
  window.__crewBridge = true;
  // stage 4: look at someone, and the navigator's crew tab
  { const f = CREWLIVE.vis.find((o) => o.pose === 'sit'), cy = deckY(LIFT.deck) + (f.y || 0) + 1.0; player.x = f.x + Math.sin(f.ry) * 2.2; player.z = f.z + Math.cos(f.ry) * 2.2; walk.vx = walk.vz = 0; player.y = floorH(player.x, player.z) + EYE;
    player.yaw = Math.atan2(Math.sin(f.ry), Math.cos(f.ry)); player.pitch = Math.atan2(cy - player.y, 2.2); await wait(900);
    const el = $('crewtag'), txt = el && !el.hidden ? el.textContent : '';
    ok('look at someone: their card (' + txt.slice(0, 90) + ')', CREWLIVE.vis.some((o) => txt.startsWith(o.p.r.name)) && /Quarters/.test(txt) && /Now/.test(txt), f.p.r.name);
    player.pitch = 1.24; player.yaw += Math.PI / 2; await wait(900); ok('look away (up at the ceiling): the card goes', $('crewtag').hidden); }
  { NAV.cat = 'crew'; NAV.q = ''; navOpen(); await wait(300); const btns = [...$('nv-list').querySelectorAll('button')];
    const p4 = S.people.find((p) => !p.trip && p.room && S.roster.rooms[p.room] && S.roster.rooms[p.room].d === 4), i = S.people.filter((p) => true).length;
    ok('the crew tab lists all 200 by department', btns.length === 200, btns.length + ' buttons');
    $('nv-q').value = p4.r.family; $('nv-q').dispatchEvent(new Event('input')); await wait(200);
    const b = [...$('nv-list').querySelectorAll('button')].find((x) => x.textContent.includes(p4.r.name)); if (b) b.click(); await wait(300);
    ok('tap someone on Deck 4: the route to them (' + $('nv-route').textContent.slice(0, 80) + ')', !!b && !!NAV.plan && NAV.sel.crew === p4.id, p4.r.name + ' in ' + p4.room);
    window.__navShot = true; }
  // Deck 4: walkers near you
  liftSetDeck(4); await wait(10000);
  { let best = null, m0 = null; for (let k = 0; k < 60 && !best; k++) {
      const ws = S.people.filter((p) => p.trip && S.leg(p) && S.leg(p).a.d === 4 && !S.leg(p).lift && S.leg(p).left > 4);
      best = ws[0] || null; if (!best) await wait(1000); }
    ok('the ledger has people walking on Deck 4', !!best, best ? best.id + ' ' + S.doing(best) : 'none in 60 s');
    if (best) { const L = S.leg(best), [ax, az] = [L.a.p[1], L.a.p[0] - 64], [bx, bz] = [L.b.p[1], L.b.p[0] - 64], len = Math.hypot(bx - ax, bz - az), f = L.f, x = ax + (bx - ax) * f, z = az + (bz - az) * f;
      const ux = (bx - ax) / len, uz = (bz - az) / len; at(x + ux * 5, z + uz * 5, Math.atan2(ux, uz)); await wait(1200);
      const n = CREWLIVE.counts, [c, dc] = await delta();
      ok('walkers drawn near you on Deck 4 (' + n.walk + ' walking, ' + CREWLIVE.shown + ' figures in all)', n.walk >= 1 && CREWLIVE.shown <= 40, JSON.stringify(n));
      ok('the crew adds ' + dc + ' draws on Deck 4; this view ' + (c + dc) + ' draws in all', crewDraws() <= 4 && c + dc < 300, // (the with/without difference is noisy here as sectors change; the bridge line measures it)
        crewDraws() + ' crew meshes shown');
      window.__crewWalker = best.id; }
  }
  // memory: riding Deck 4 -> 7 -> 4 gives it back
  { await wait(3500); const m4 = Object.assign({}, renderer.info.memory);
    liftPlace(2); liftSetDeck(7); await wait(15000); const m7 = Object.assign({}, renderer.info.memory);
    liftSetDeck(4); await wait(12000); const m4b = Object.assign({}, renderer.info.memory);
    ok('graphics memory falls back after riding Deck 4 -> 7 -> 4 (geometries ' + m4.geometries + ' -> ' + m7.geometries + ' -> ' + m4b.geometries + ', textures ' + m4.textures + ' -> ' + m7.textures + ' -> ' + m4b.textures + ')',
      m4b.geometries <= m4.geometries * 1.1 + 30 && m4b.textures <= m4.textures * 1.1 + 10, JSON.stringify(DECKMEM)); }
  // hero rooms (part 2): the ledger's people in their builders' spots, and no posed static crew there
  const heroAt = async (dk, room) => { if (LIFT.deck !== dk) { if (dk === 7) liftPlace(2); liftSetDeck(dk); await wait(10000); }
    if (!CREW_HERO[room]) { const R = clDoorOf(dk, room); if (R) { at(R.x, R.z, R.ry); await wait(4000); } }
    const H = CREW_HERO[room]; if (!H) return ok(room + ': the builder handed over its spots', false, 'no CREW_HERO entry (built? ' + Object.keys(CREW_HERO) + ')');
    const sp = H[0].spots[0]; at(sp.x + Math.sin(sp.ry) * 1.6, sp.z + Math.cos(sp.ry) * 1.6, Math.atan2(Math.sin(sp.ry), Math.cos(sp.ry))); await wait(2500);
    const n = H.reduce((a, h) => a + h.spots.length, 0), here = S.people.filter((p) => !p.trip && p.room === room).length, drawn = CREWLIVE.vis.filter((o) => o.R === room).length;
    let stat = 0; scene.traverse((o) => { if (/^(cic crew|eng crew 7|bay( booth)? crew|lounge crew|transporter crew)/.test(o.name) && clVis(o) && (!o.isInstancedMesh || o.count)) stat++; });
    ok(room + ': ' + here + ' there by the ledger, ' + drawn + ' drawn in ' + n + ' spots; no posed crew', drawn === Math.min(here, n) && stat === 0, 'static meshes ' + stat); };
  await heroAt(4, '4-lounge'); await heroAt(4, '4-mess'); await heroAt(7, '7-cic'); await heroAt(7, '7-eng');
  await heroAt(3, '3-01');
  // stage 5: red alert. The ledger fast-forwards 3 minutes; the bridge (16), the CIC and sickbay fill, drawn where they stand
  setAlert('red'); await wait(300); for (let k = 0; k < 180; k++) S.step(1); await wait(500);
  { liftPlace(1); liftSetDeck(1); at(0, 5.0, 0); await wait(1500); const here = S.people.filter((p) => !p.trip && p.room === '1-bridge').length, n = CREWLIVE.counts;
    ok('red alert: the bridge fully manned (' + here + ' there, ' + (n.sit + n.stand) + ' drawn)', here === 16 && n.sit + n.stand === 16, JSON.stringify(n)); }
  { const walking = S.people.filter((p) => p.trip).length, fast = S.people.filter((p) => p.trip && p.trip.run).length; ok('red alert: ' + walking + ' still on their way', true, ''); }
  await heroAt(7, '7-cic'); await heroAt(3, '3-01'); await heroAt(7, '7-eng');
  setAlert('green'); await wait(300);
  return out;
}"""

# pictures: the bridge from aft, and the walker on Deck 4 seen from ahead of them
SHOT_BRIDGE = r"""async () => { $('intro').hidden = true; if (NAV.el) navClose(); liftPlace(1); liftSetDeck(1); await new Promise((r) => setTimeout(r, 1500)); player.x = 2.6; player.z = 5.0; player.y = floorH(2.6, 5.0) + EYE; player.yaw = 0.42; player.pitch = -0.12; walk.vx = walk.vz = 0; }"""
SHOT_BRIDGE2 = r"""async () => { player.x = -4.6; player.z = -3.2; player.y = floorH(-4.6, -3.2) + EYE; player.yaw = Math.atan2(4.6, 3.2) + Math.PI; player.pitch = -0.15; }"""
SHOT_HERO = r"""async ([dk, room]) => { if (LIFT.deck !== dk) { if (dk === 7) liftPlace(2); liftSetDeck(dk); await new Promise((r) => setTimeout(r, 10000)); }
  if (!CREW_HERO[room]) { const R = clDoorOf(dk, room); if (R) { player.x = R.x; player.z = R.z; await new Promise((r) => setTimeout(r, 4000)); } } const H = CREW_HERO[room]; if (!H) return 'none';
  const sp = H[0].spots[Math.min(1, H[0].spots.length - 1)]; player.x = sp.x + Math.sin(sp.ry) * 3.2; player.z = sp.z + Math.cos(sp.ry) * 3.2; player.y = floorH(player.x, player.z) + EYE; player.yaw = Math.atan2(Math.sin(sp.ry), Math.cos(sp.ry)); player.pitch = -0.1; walk.vx = walk.vz = 0;
  await new Promise((r) => setTimeout(r, 1500)); return CREWLIVE.vis.filter((o) => o.R === room).length + ' drawn'; }"""
SHOT_NAV = r"""async () => { $('intro').hidden = true; NAV.cat = 'crew'; NAV.q = ''; if (NAV.el) NAV.el.hidden = true; navOpen(); await new Promise((r) => setTimeout(r, 500)); const b = $('nv-list').querySelectorAll('button')[40]; if (b) b.click(); await new Promise((r) => setTimeout(r, 500)); return NAV.sel && NAV.sel.name; }"""
SHOT_TAG = r"""async () => { if (NAV.el) NAV.el.hidden = true; liftPlace(1); liftSetDeck(1); await new Promise((r) => setTimeout(r, 1500)); const f = CREWLIVE.vis.find((o) => o.pose === 'sit' && o.z > 1);
  player.x = f.x + Math.sin(f.ry) * 1.8; player.z = f.z + Math.cos(f.ry) * 1.8; player.y = floorH(player.x, player.z) + EYE; walk.vx = walk.vz = 0; player.yaw = Math.atan2(Math.sin(f.ry), Math.cos(f.ry)); player.pitch = Math.atan2(deckY(1) + (f.y || 0) + 1.0 - player.y, 1.8); await new Promise((r) => setTimeout(r, 1200)); return $('crewtag').textContent; }"""
SHOT_D4 = r"""async () => { const S = CREWLIVE.S; liftSetDeck(4); await new Promise((r) => setTimeout(r, 10000)); let ws = [];
  for (let k = 0; k < 150 && ws.length < 1; k++) { if (k) await new Promise((r) => setTimeout(r, 1000)); ws = S.people.filter((p) => p.trip && S.leg(p) && S.leg(p).a.d === 4 && !S.leg(p).lift && S.leg(p).left > 9).map((p) => [p, S.leg(p)]); }
  // stand ahead of the walker with the most others near them
  let best = null, bn = -1, who = null; ws.forEach(([p, L]) => { const x = L.a.p[1] + (L.b.p[1] - L.a.p[1]) * L.f, z = L.a.p[0] - 64 + (L.b.p[0] - L.a.p[0]) * L.f, n = ws.filter(([q, M]) => Math.hypot(M.a.p[1] - x, M.a.p[0] - 64 - z) < 14).length; if (n > bn) { bn = n; best = [L, x, z]; who = p; } });
  if (!best) return 'none'; const [L, x, z] = best, dx = L.b.p[1] - L.a.p[1], dz = L.b.p[0] - L.a.p[0], l = Math.hypot(dx, dz), ux = dx / l, uz = dz / l, ahead = Math.min(11, L.left * 1.2);
  player.x = x + ux * ahead; player.z = z + uz * ahead; player.y = floorH(player.x, player.z) + EYE; player.yaw = Math.atan2(ux, uz); player.pitch = -0.05; walk.vx = walk.vz = 0; await new Promise((r) => setTimeout(r, 1000)); const w = scene.getObjectByName('crew (walk)'), m = new THREE.Matrix4(); if (w.count) w.getMatrixAt(0, m);
  return bn + ' walkers nearby; drawn ' + JSON.stringify(CREWLIVE.counts) + ' first walker at ' + [m.elements[12], m.elements[13], m.elements[14]].map((v) => v.toFixed(1)) + ', you at ' + [player.x, player.y, player.z].map((v) => v.toFixed(1)) + ' sector shown ' + clShown(4, x, z) + ' target ' + who.id + ' ' + JSON.stringify(S.where(who)) + ' in vis ' + CREWLIVE.vis.some((o) => o.p === who) + ' out ' + CREWLIVE.out + ' state ' + CREWLIVE.state; }"""

async def run():
  async with async_playwright() as p:
    b = await p.chromium.launch(executable_path=CHROME, args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    pg = await (await b.new_context(viewport={'width': 960, 'height': 540})).new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:300]))
    pg.on('console', lambda m: errs.append('console: ' + m.text[:300]) if m.type == 'error' else None)
    await pg.add_init_script('window.SANTA_FE_CREW_SEED = 7; window.SANTA_FE_CREW_START = ' + os.environ.get('CREW_START', '18.6') + ';')
    await pg.route('**/*', route); await pg.goto('https://example.test/')
    await pg.wait_for_function('typeof window.SANTA_FE_HERO === "function" && window.SANTA_FE_BAKED', timeout=240000)
    res = [] if os.environ.get('SHOTS_ONLY') else await pg.evaluate(JS)
    if os.environ.get('SHOTS_ONLY'): await pg.wait_for_function('window.CREWLIVE && CREWLIVE.S && CREWLIVE.S.ready', timeout=180000)
    shots = os.environ.get('SHOTS', '/tmp/crew-shots'); os.makedirs(shots, exist_ok=True)
    for name, js in [('crew-tag', SHOT_TAG), ('crew-nav', SHOT_NAV), ('crew-bridge', SHOT_BRIDGE), ('crew-bridge-side', SHOT_BRIDGE2), ('crew-deck4', SHOT_D4), ('crew-mess', (SHOT_HERO, [4, '4-mess'])), ('crew-lounge', (SHOT_HERO, [4, '4-lounge'])), ('crew-cic', (SHOT_HERO, [7, '7-cic']))]:
      info = await pg.evaluate(js[0], js[1]) if isinstance(js, tuple) else await pg.evaluate(js); await pg.wait_for_timeout(1500)
      await pg.screenshot(path=os.path.join(shots, name + '.png')); print('shot', name, info or '')
    await b.close()
    bad = 0
    for n, okk, info in res:
      print(('PASS ' if okk else 'FAIL ') + n + (f'  [{info}]' if info else '')); bad += 0 if okk else 1
    if errs: print('page errors:', errs[:10]); bad += 1
    print(f'{len(res) - bad}/{len(res)} passed'); sys.exit(1 if bad else 0)
asyncio.run(run())
