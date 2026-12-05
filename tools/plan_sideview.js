// Works out deck n's side cutaway rows (SHIPGEO.rooms[n-1]) from its floor plan: what the plan has along the cutaway's two
// strips (x +-2.6, as plan_check's side check), as rows [from m, to m, name, status, kind, side, note]. Status and notes
// come from the current row of the same name (else 'n' for a built room, level 2, and 'p' for the rest; the plan's note);
// rows for spaces off the strips (the docking ports out on the rim) are kept. Prints the rows, or with --write puts them in
// js/shipgeo.js (then run tools/sync_shipgeo.py).
// usage: node tools/plan_sideview.js <site_dir> <deck> [<deck> ...] [--write]
'use strict';
const fs = require('fs'), path = require('path'), root = process.argv[2] || '.', write = process.argv.includes('--write');
const decks = process.argv.slice(3).filter((a) => /^\d+$/.test(a)).map(Number);
const file = path.join(root, 'js/shipgeo.js'); let src = fs.readFileSync(file, 'utf8');
const G = new Function(src.slice(src.indexOf('// SHIPGEO-BEGIN'), src.indexOf('// SHIPGEO-END')) + '\nreturn { SHIPGEO, shipFloorPlan };')();
const inPoly = (P, m, x) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [am, ax] = P[i], [bm, bx] = P[j]; if ((ax > x) !== (bx > x) && m < (bm - am) * (x - ax) / (bx - ax) + am) c = !c; } return c; };
const q = (s) => "'" + String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'";
for (const n of decks) {
  const F = G.shipFloorPlan(n), old = G.SHIPGEO.rooms[n - 1], runs = {};
  for (const [sd, x] of [['s', 2.6], ['p', -2.6]]) { const r = []; let cur = null;
    for (let m = 0.05; m < 200; m += 0.25) { const sp = F.spaces.find((s) => s.t !== 'v' && inPoly(s.poly, m, x)), nm = sp ? sp.n : null;
      if (cur && cur.n === nm) cur.b = m; else { if (cur && cur.n) r.push(cur); cur = { n: nm, a: m, b: m, sp }; } }
    if (cur && cur.n) r.push(cur); runs[sd] = r; }
  // merge rows the two sides share into one full-width row
  const key = (q) => `${q.n}|${Math.round(q.a)}|${Math.round(q.b)}`, ps = new Set(runs.p.map(key)), out = [];
  const row = (r, side) => { const o = old.find((e) => e[2] === r.n), s = r.sp, st = o ? o[3] : s.level === 2 ? 'n' : 'p';
    return [+(r.a - 0.05).toFixed(1), +(r.b + 0.2).toFixed(1), r.n, st, s.k || 's', side, s.note || (o ? o[6] : '')]; };
  runs.s.forEach((r) => out.push(row(r, ps.has(key(r)) ? '' : 's')));
  runs.p.forEach((r) => { if (!runs.s.some((s) => key(s) === key(r))) out.push(row(r, 'p')); });
  // spaces off the strips that the side view lists (and the exterior's hardware looks up): kept, over the plan's metres
  // (fitted between the strip's rows on that side)
  const kept = []; old.forEach((e) => { if (!/^Docking/.test(e[2]) || out.some((r) => r[2] === e[2]) || !F.spaces.some((t) => t.n === e[2])) return; const r = e.slice(); out.push(r); kept.push(r); });
  kept.forEach((r) => { const os = out.filter((o) => o !== r && !kept.includes(o) && (o[5] === '' || o[5] === r[5])), nx = os.filter((o) => o[0] >= r[0] && o[0] < r[1]).map((o) => o[0]), pv = os.filter((o) => o[0] < r[0] && o[1] > r[0]).map((o) => o[1]);
    if (nx.length) r[1] = Math.min(...nx); if (pv.length) r[0] = Math.max(...pv); });
  out.sort((a, b) => a[0] - b[0] || (a[5] < b[5] ? -1 : 1));
  const line = '    [' + out.map((r) => '[' + [r[0], r[1]].concat(r.slice(2).map(q)).join(', ') + ']').join(', ') + '],';
  if (!write) { out.forEach((r) => console.log(JSON.stringify(r))); continue; }
  const lines = src.split('\n'), i0 = lines.findIndex((l) => l.startsWith('  rooms: [')), i = i0 + n;
  if (!lines[i].startsWith('    [[')) throw new Error('rooms row for deck ' + n + ' not found');
  lines[i] = line; src = lines.join('\n'); console.log(`Deck ${n}: ${out.length} rows`);
}
if (write) fs.writeFileSync(file, src);
