# The standard rooms' checks (stage C, session 1, Nov 29; js/roomkit.js), shared by the deck checks: a JS block for a deck
# check's page script (it uses that script's ok(), at(), go(), wait() and yawTo()).
# On deck n: every living space's door is a sliding door (the rest stay sealed); walking up to one opens it and you walk
# in; the readout names the room; the room is furnished from the templates and built in a few milliseconds; its walls
# and furniture stop you; from inside, the deck is still inside its draw budget; walking away, the door closes and the
# room is no longer drawn. Then a washroom or restroom: its fittings were placed along its walls (and a clear way in).
def room_js(n, live, room, what, wet, want_live):
  # live: the deck's root object; room / wet: plan ids of a furnished room and a wet room; want_live: least rooms opened
  return r"""
  { const D = RK.decks[%(n)d], S = SHELL[%(n)d], R = D && D.rooms.find((q) => q.s.id === '%(room)s'), kinds = {};
    (D ? D.rooms : []).forEach((q) => { kinds[q.s.type] = (kinds[q.s.type] || 0) + 1; });
    ok('standard rooms: ' + (D ? D.rooms.length : 0) + ' living spaces with sliding doors ' + JSON.stringify(kinds) + ', ' + S.stats.sealed + ' doors still sealed',
      D && D.rooms.length >= %(want)d && S.stats.auto === D.rooms.length && D.leafIM && D.leafIM.count === D.rooms.length * 2);
    if (R) {
      const nW = [R.d.n[1], R.d.n[0]], nIn = [-nW[0], -nW[1]];
      at(R.x + nW[0] * 2.6, R.z + nW[1] * 2.6, yawTo(nIn[0], nIn[1])); await wait(600); const shut0 = R.door.open;
      at(R.x + nW[0] * 1.2, R.z + nW[1] * 1.2, yawTo(nIn[0], nIn[1])); await wait(700); const op = R.door.open; await go(1500);
      const inside = rkIn(R, player.x, player.z), loc = liftLocation(), kit = R.g && R.g.children.find((m) => / room kit$/.test(m.name));
      ok('%(what)s: its door slides open as you walk up and you walk in; the readout "' + loc + '"; furnished from the templates (' + R.tris + ' triangles in ' + (R.g ? R.g.children.filter((c) => c.visible).length : 0) + ' draws, built in ' + R.ms + ' ms)',
        shut0 < 0.05 && op > 0.5 && inside && loc === R.name + ' · Deck %(n)d' && R.g && R.g.visible && kit && R.tris > 3000 && R.g.children.filter((c) => c.visible).length <= 8 && R.ms < 80,
        'door ' + shut0.toFixed(2) + ' then ' + op.toFixed(2) + ', inside ' + inside);
      // walk straight on: the furniture or the far wall stops you, still in the room
      const depth = (p) => (p[0] - R.dW[0]) * nIn[0] + (p[1] - R.dW[1]) * nIn[1], far = Math.max(...R.wp.map(depth));
      await go(5000); const dp = depth([player.x, player.z]);
      ok('inside, its walls and furniture stop you (' + R.segs.length + ' wall lines, ' + R.obs.length + ' furniture shapes): walked in ' + dp.toFixed(2) + ' m of ' + far.toFixed(2),
        rkIn(R, player.x, player.z) && dp < far - 0.1 && R.segs.length >= 4 && R.obs.length >= 3, 'at ' + player.x.toFixed(2) + ', ' + player.z.toFixed(2));
      let here = 0; %(live)s.traverse((o) => { if (o.isMesh && o.visible && o.layers.mask & 1 && shown(o)) here++; });
      ok('from inside, still under 300 draws (' + here + ')', here < 300, here);
      at(R.x + nW[0] * 3.2, R.z + nW[1] * 3.2, yawTo(nW[0], nW[1])); await wait(1500);
      ok('walking away, the door closes and the room is no longer drawn', R.door.open < 0.05 && !R.g.visible, 'door ' + R.door.open.toFixed(2) + ', drawn ' + R.g.visible);
    }
    const Q = D && D.rooms.find((q) => q.s.id === '%(wet)s');
    if (Q) { const nW = [Q.d.n[1], Q.d.n[0]];
      at(Q.x + nW[0] * 1.4, Q.z + nW[1] * 1.4, yawTo(-nW[0], -nW[1])); await go(2200);
      const f = {}; (Q.fit || []).forEach((k) => { f[k] = (f[k] || 0) + 1; });
      ok('a %(wetwhat)s: you walk in; its fittings along the walls ' + JSON.stringify(f) + ', a clear way in from the door', rkIn(Q, player.x, player.z) && Object.keys(f).length >= 2 && (Q.fit || []).length >= 6 && liftLocation() === Q.name + ' · Deck %(n)d', liftLocation());
      at(Q.x + nW[0] * 3.2, Q.z + nW[1] * 3.2, yawTo(nW[0], nW[1])); await wait(1200); }
  }
""" % { 'n': n, 'live': live, 'room': room, 'what': what, 'wet': wet, 'want': want_live, 'wetwhat': 'washroom' if 'W0' in wet else 'restroom' }

# The working spaces (stage C, session 2, Nov 30; js/roomkit.js rkWork): offices, shops, labs, stores, machinery,
# damage-control lockers and refuse rooms. On deck n: every one is built from the kit (all of them here, at once) with
# fittings along its walls and, in the bigger rooms, islands in rows; at most six draws a room; every corridor alcove let
# into a room's wall has its casing; then (walk: a room's plan id) you walk into one: its door opens, the readout names
# it, its fittings stop you, the deck stays inside its draw budget, and walking away the door closes.
def work_js(n, live, walk, want):
  return r"""
  { const D = RK.decks[%(n)d], ws = D ? D.rooms.filter((q) => rkWorkKind(q.s)) : [], kinds = {}, empty = [], heavy = []; let ms = 0, tris = 0, isl = 0, alc = 0;
    ws.forEach((q) => { const k = rkWorkKind(q.s); kinds[k] = (kinds[k] || 0) + 1; rkBuildRoom(q); ms = Math.max(ms, q.ms); tris = Math.max(tris, q.tris); isl += q.isl.length; alc += q.alc;
      if (q.fit.length + q.isl.length < 1) empty.push(q.s.id); if (q.g.children.filter((c) => c.visible).length > 6) heavy.push(q.s.id); });
    ok('working spaces on Deck %(n)d: ' + ws.length + ' rooms ' + JSON.stringify(kinds) + ' built from the kit (slowest ' + ms + ' ms, largest ' + Math.round(tris) + ' triangles), ' + isl + ' islands in rows, ' + alc + ' alcove casings; every room fitted, at most six draws a room',
      ws.length >= %(want)d && !empty.length && !heavy.length && tris < 120000, 'empty ' + empty.join(',') + ' heavy ' + heavy.join(','));
    // life in the rooms: every built room's stations open, read and press without error; their hit boxes are in place
    { let n = 0, desk = 0, repl = 0, hits = 0; const bad = [];
      D.rooms.forEach((q) => { if (!q.g) return; const id = q.s.id || q.s.n; hits += q.g.children.filter((c) => c.userData && c.userData.station).length;
        ['rk:' + id + ':desk', 'rk:' + id + ':repl', 'rk:' + id].forEach((st) => { if (!STATIONS[st]) return; n++; if (/:desk$/.test(st)) desk++; if (/:repl$/.test(st)) repl++;
          try { openStation(st); const p = STATIONS[st].panel(); if (!p.read.length) bad.push(st + ' empty'); (p.acts || []).slice(0, 1).forEach((a) => { if (!a.disabled && !/Find my way/.test(a.label)) a.fn(); }); closePanel(); } catch (e) { bad.push(st + ': ' + String(e).slice(0, 80)); try { closePanel(); } catch (e2) {} } }); });
      ok('life in the rooms on Deck %(n)d: ' + n + ' room stations (' + desk + ' cabin terminals, ' + repl + ' replicators, the rest working screens), ' + hits + ' hit boxes; each opens, reads and presses cleanly', n > 0 && hits >= n && !bad.length, bad.slice(0, 4).join(' | ')); }
    // red alert: the corridor screens and the rooms' screens swap to their RED ALERT pictures and back; this deck's floor
    // guide lines run toward its lifts
    { setAlert('red'); const tr = RA.mode === 1 && !RA.done && RA.mats.size > 3 && (() => { const t0 = RA.t0; RA.t0 = elapsed - 0.3; const a = raAmb(); RA.t0 = elapsed - 1.15; const b = raAmb(); RA.t0 = t0; return a < 0.1 && b > 0.4 && b < 1; })();
      const sw = CK_SCRS.every((S) => S.mat.map === S.alt), rr = !RK.A || RK.A.red === true, gm = ckAlertFloor(%(n)d, SHELL[%(n)d].K), tri = gm ? gm.geometry.index.count / 3 : 0;
      const dd = gm ? gm.geometry.attributes.dd.array : [], mx = dd.length ? Math.max(...dd) : 0; if (gm) { gm.parent.remove(gm); gm.geometry.dispose(); }
      setAlert('green'); const back = CK_SCRS.every((S) => S.mat.map === S.t) && (!RK.A || RK.A.red === false) && RA.mode === 2 && tr;
      ok('red alert on Deck %(n)d: ' + CK_SCRS.length + ' corridor screen images and the rooms\' screens show RED ALERT, and go back at green; floor guides ' + Math.round(tri) + ' triangles, farthest point ' + Math.round(mx) + ' m from a lift', sw && rr && back && tri > 100 && mx > 5 && mx < 1e6, 'swap ' + sw + ' rooms ' + rr + ' back ' + back); }
    const R = ws.find((q) => q.s.id === '%(walk)s');
    if (R && typeof at === 'function') {
      const nW = [R.d.n[1], R.d.n[0]], nIn = [-nW[0], -nW[1]];
      at(R.x + nW[0] * 2.6, R.z + nW[1] * 2.6, yawTo(nIn[0], nIn[1])); await wait(600); const shut0 = R.door.open;
      at(R.x + nW[0] * 1.2, R.z + nW[1] * 1.2, yawTo(nIn[0], nIn[1])); await wait(700); const op = R.door.open; await go(1500);
      const inside = rkIn(R, player.x, player.z), loc = liftLocation(), f = {}; R.fit.concat(R.isl).forEach((k) => { f[k] = (f[k] || 0) + 1; });
      ok('a ' + R.kind + ' room (' + R.name + '): its door opens as you walk up and you walk in; the readout "' + loc + '"; fitted ' + JSON.stringify(f),
        shut0 < 0.05 && op > 0.5 && inside && loc === R.name + ' · Deck %(n)d' && R.g.visible && Object.keys(f).length >= 2, 'door ' + shut0.toFixed(2) + ' then ' + op.toFixed(2) + ', inside ' + inside);
      await go(5000); let here = 0; %(live)s.traverse((o) => { if (o.isMesh && o.visible && o.layers.mask & 1 && shown(o)) here++; });
      ok('inside, its fittings and walls stop you and the deck stays under 300 draws (' + here + ')', rkIn(R, player.x, player.z) && R.obs.length >= 6 && here < 300, player.x.toFixed(2) + ', ' + player.z.toFixed(2));
      at(R.x + nW[0] * 3.2, R.z + nW[1] * 3.2, yawTo(nW[0], nW[1])); await wait(1500);
      ok('walking away, its door closes and it is no longer drawn', R.door.open < 0.05 && !R.g.visible, 'door ' + R.door.open.toFixed(2)); }
  }
""" % { 'n': n, 'live': live, 'walk': walk or '', 'want': want }

# A hero room on the kit's door (RK.hero, Nov 30): walk up, the door opens, you walk in and the readout names it; it is
# built the hall's way (a dozen draws: every surface merged per material); its furniture stops you; a raised floor where
# it has one (floor: [x, z, height]); walking away, the door closes and it isn't drawn.
def hero_js(n, rid, what, draws, floor=None):
  fl = 'null' if not floor else '[%s]' % ', '.join(str(v) for v in floor)
  return r"""
  { const D = RK.decks[%(n)d], R = D && D.rooms.find((q) => q.s.id === '%(rid)s'), FL = %(fl)s;
    if (!R) ok('%(what)s: on the kit', false, 'no room');
    else {
      const nW = [R.d.n[1], R.d.n[0]], nIn = [-nW[0], -nW[1]];
      at(R.x + nW[0] * 2.6, R.z + nW[1] * 2.6, yawTo(nIn[0], nIn[1])); await wait(600); const shut0 = R.door.open;
      at(R.x + nW[0] * 1.2, R.z + nW[1] * 1.2, yawTo(nIn[0], nIn[1])); await wait(700); const op = R.door.open; await go(1500);
      const inside = rkIn(R, player.x, player.z), loc = liftLocation(), n = R.g ? R.g.children.filter((c) => c.visible).length : 0;
      ok('%(what)s: its door slides open as you walk up and you walk in; the readout "' + loc + '"; ' + Math.round(R.tris) + ' triangles in ' + n + ' draws, built in ' + R.ms + ' ms, ' + R.obs.length + ' furniture shapes',
        shut0 < 0.05 && op > 0.5 && inside && loc === R.name + ' · Deck %(n)d' && R.g && R.g.visible && n <= %(draws)d && R.obs.length >= 10, 'door ' + shut0.toFixed(2) + ' then ' + op.toFixed(2) + ', inside ' + inside);
      if (FL) { const h = floorH(FL[0], FL[1]) - deckY(%(n)d); ok('%(what)s: the raised floor is ' + h.toFixed(2) + ' m up', Math.abs(h - FL[2]) < 0.01, h); }
      at(R.x + nW[0] * 3.2, R.z + nW[1] * 3.2, yawTo(nW[0], nW[1])); await wait(1500);
      ok('%(what)s: walking away, the door closes and it is no longer drawn', R.door.open < 0.05 && !R.g.visible, 'door ' + R.door.open.toFixed(2) + ', drawn ' + R.g.visible);
    } }
""" % {'n': n, 'rid': rid, 'what': what, 'draws': draws, 'fl': fl}
