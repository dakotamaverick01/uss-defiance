# The corridor kit's checks (stage K part 2, Nov 29), shared by the deck checks: a JS block for a deck check's page
# script (it uses that script's ok()), and the same as a standalone script for check_sectors (Decks 7-9).
# Checks on deck n: the kit is on its walls (both looks where the deck has both); the viewports each have the hull's side
# close behind them and no room; no alcove has a cabin (or anything but a store, machinery or bare hull) behind it; every
# direction sign names a lift that opens on the deck or one of its main rooms, and its distance is at least the straight
# line from the sign to that door; junction rings and bulkheads are counted; no slits of open space at wall corners.
def kit_js(n, root, want):
  # want: a JS expression over k (the kit's stats) that must hold, e.g. 'k.windows >= 8 && k.eng > 50'
  return r"""
  { const S = SHELL[%d], k = S.stats.kit || {}, f = k.feats || {}, W = (p) => [p[1], p[0] - 64], bad = [];
    const names = new Set(); %s.traverse((o) => { if (/^corridor (kit|signs)/.test(o.name) || /^shell (floors|ceilings)/.test(o.name)) names.add(o.name.replace(/ \d+$/, '')); });
    const lifts = S.doors.filter((d) => d.lift), rooms = S.F.spaces.filter((s) => s.type === 'hero' && s.door);
    (S.kitSigns || []).forEach((sg) => sg.rows.forEach((r) => { let tg = [];
      if (r.lift) tg = lifts.filter((d) => 'LIFT ' + d.lift === r.name).map((d) => W(d.p)); else tg = rooms.filter((s) => ckShort(s.n) === r.name).map((s) => W(s.door));
      if (!tg.length) bad.push(sg.code + ': ' + r.name + ' (no such door)');
      else if (!tg.some((p) => r.d + 6 >= Math.hypot(p[0] - sg.x, p[1] - sg.z))) bad.push(sg.code + ': ' + r.name + ' ' + r.d + ' m (too short)'); }));
    const winBad = (S.kitWindows || []).filter((w) => !(w.hull < 3.6)).length, alcBad = (S.kitBays || []).filter((b) => CK_ALCOVE[b.k] && !CK_ALC_OK.has(b.behind)).length;
    ok('Deck %d corridor kit: ' + k.bays + ' bays (' + (k.eng || 0) + ' in the engineering look), ' + (k.windows || 0) + ' viewports, ' + (k.alcoves || 0) + ' alcoves, ' + (k.signs || 0) + ' direction signs, ' + (k.rings || 0) + ' junction rings, ' + (k.bulkheads || 0) + ' bulkheads; ' + [...names].sort().join(', '),
      k.bays > 0 && names.has('corridor kit kit') && (%s), JSON.stringify({ feats: f, windows: k.windows, alcoves: k.alcoves, signs: k.signs, eng: k.eng }));
    const gaps = (S.cornerGaps || []).filter((g) => g > 0.25);
    ok('Deck %d: no slits at the corners (two walls\' open ends never stop more than 1 cm apart unless a corner post closes the gap): ' + (S.cornerPosts || 0) + ' posts', !gaps.length, 'open gaps: ' + gaps.join(', '));
    ok('Deck %d: every viewport has the hull close behind it, no alcove has a cabin behind it, every direction sign\'s rows name a real door no nearer than it says', !winBad && !alcBad && !bad.length, 'windows ' + winBad + ', alcoves ' + alcBad + ', ' + bad.slice(0, 6).join('; ')); }
""" % (n, root, n, want, n, n)
