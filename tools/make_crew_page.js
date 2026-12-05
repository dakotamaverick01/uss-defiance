// USS Santa Fe · tools/make_crew_page.js
// The "Crew roster" review page (claude/crew-design.md, stages 1-2): one self-contained HTML page drawn from js/roster.js,
// with a note box on every card (the artifact database's `notes` collection; Claude replies in `replies/<card>`), as on
// the shape review. Stage 2's "A day in the life" card runs js/crewsim.js here, in node: a whole ship's day (seeded, so the
// same every time), a red-alert drill and a checked week, and embeds what came out.
// Run: node tools/make_crew_page.js [out.html]   (default /home/claude/crew-page/index.html)
'use strict';
const fs = require('fs'), path = require('path');
const R = require(path.join(__dirname, '..', 'js', 'roster.js'));
const OUT = process.argv[2] || '/home/claude/crew-page/index.html';
const DATA = JSON.stringify(R).replace(/</g, '\\u003c');

// ---------- the ledger running: a day, a red alert, a week ----------
const GEO = new Function(fs.readFileSync(path.join(__dirname, '..', 'js', 'shipgeo.js'), 'utf8') + '\nreturn { shipCorridorGraph };')();
const { crewSimCreate, crewSimMap } = require(path.join(__dirname, '..', 'js', 'crewsim.js'));
const MAP = crewSimMap(GEO.shipCorridorGraph), mk = (o) => crewSimCreate(Object.assign({ roster: R, graph: GEO.shipCorridorGraph, map: MAP }, o));
const ACTS = ['duty', 'cover', 'round', 'errand', 'food', 'battle', 'break', 'meal', 'leisure', 'visit', 'home', 'up', 'sleep'];
const CAT = (a) => (a === 'sleep' ? 3 : ['duty', 'cover', 'round', 'errand', 'food', 'battle'].includes(a) ? 0 : 1); // 0 on duty, 1 off duty, 2 walking, 3 asleep
const LIFE = (() => {
  const S = mk({ seed: 20261202, start: 0, log: true }), t0 = S.t, rooms = [], ri = {}, R_ = (r) => (r in ri ? ri[r] : (rooms.push(r), (ri[r] = rooms.length - 1)));
  // each person's day as events [minute, code, room, lift]: code = act index (in a room), or 100 + act index (walking there)
  S.people.forEach((p) => { p.hist = [p.trip ? { t: t0, k: 'go', to: p.trip.goal.room, a: p.trip.goal.act, lift: p.trip.lift.find((x) => x) || 0 } : { t: t0, k: 'at', room: p.room, a: p.act }]; });
  const snaps = [];
  for (let k = 0; k <= 144; k++) {
    if (k) for (let i = 0; i < 60; i++) S.step(10);
    const c = [0, 0, 0, 0], lift = { n: 0 }, decks = {}, moving = [];
    S.people.forEach((p) => { const w = S.where(p);
      if (p.trip) { c[2]++; if (w.riding) lift.n++; else { (decks[w.deck] = decks[w.deck] || [0, 0])[1]++; } if (moving.length < 6 && !w.riding && w.deck >= 3 && w.deck <= 5) moving.push([p.i, R_(p.trip.goal.room), ACTS.indexOf(p.trip.goal.act)]); }
      else { c[CAT(p.act)]++; (decks[w.deck] = decks[w.deck] || [0, 0])[0]++; } });
    snaps.push({ c, lift: lift.n, d: [1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => decks[d] || [0, 0]), mv: moving });
  }
  const days = S.people.map((p) => p.hist.filter((h) => h.k === 'go' || h.k === 'at').map((h) => [Math.max(0, Math.round((h.t - t0) / 60)), h.k === 'go' ? 100 + ACTS.indexOf(h.a) : ACTS.indexOf(h.a), R_(h.k === 'go' ? h.to : h.room), h.lift || 0]));
  // a red alert at 1410 (Alpha watch, Gamma asleep): how fast the battle stations fill; stand-down at 1440
  const D = mk({ seed: 20261203, start: 14 + 10 / 60 }); D.setAlert('red'); const drill = [], posts = R.posts;
  let full = null, all = null;
  for (let s = 0; s <= 360; s += 10) { if (s) D.step(10); const short = posts.filter((q) => D.cnt[q.id] < q.min[2]).length, moving = D.people.filter((p) => p.trip).length;
    drill.push([s, short, moving]); if (!short && full === null) full = s; if (!moving && all === null && D.people.every((p) => p.act === 'battle')) all = s; }
  for (let i = 0; i < 144; i++) D.step(10); D.setAlert('green'); const back = [];
  for (let s = 0; s <= 1800; s += 60) { if (s) D.step(60); back.push([s, D.people.filter((p) => p.act === 'battle' && !p.trip).length]); }
  // a checked week (as tests/crewsim.test.js, audited every minute)
  const W = mk({ seed: 20261204, start: 0 }); let trips = 0, problems = 0, audits = 0; const wt0 = W.t, brk = {};
  W.onTrip = () => { trips++; };
  while (W.t < wt0 + 7 * 86400) { W.step(60); audits++; problems += W.audit().length; W.people.forEach((p) => { if (p.brk && W.t > p.brk.end && p.brk.key >= wt0) brk[p.id + p.brk.key] = p.brk.done; }); }
  const b = Object.values(brk), food = Object.values(W.food.done);
  return { rooms, snaps, days, drill, full, all, back, week: { trips, problems, audits, breaks: [b.filter((x) => x).length, b.length], food: [food.filter((x) => x).length, food.length] } };
})();
const LDATA = JSON.stringify(LIFE).replace(/</g, '\\u003c');
const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Santa Fe crew roster</title>
<style>
:root{--bg:#0d0d0f;--card:#141012;--line:#3a2e2a;--amber:#e8a06a;--ink:#f0e2cc;--ink2:#cdbfa8;--ink3:#9a8678;--teal:#8ECFD0;--duty:#cf8447;--off:#1d9aa8;--sleep:#8c6fe0}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.5 system-ui,sans-serif}main{max-width:1100px;margin:0 auto;padding:20px 14px 60px}
h1{font-weight:600;letter-spacing:.06em;color:var(--amber);font-size:22px;margin:0 0 4px}h2{margin:0;font-size:20px;line-height:1.2;color:var(--amber);font-weight:600}h3{font-size:16px;color:var(--ink);margin:16px 0 6px}
p{color:var(--ink2);margin:8px 0}b{color:var(--ink)}.sub{color:var(--ink3);font-size:14px}
.dk{border:2px solid var(--line);border-radius:14px;padding:14px 12px 12px;margin:18px 0;background:var(--card)}.dk .hd{display:flex;align-items:center;gap:12px}
.dk .lt{flex:none;width:44px;height:44px;border-radius:50%;background:var(--amber);color:var(--bg);font:700 24px/44px system-ui,sans-serif;text-align:center}
.tw{overflow-x:auto;margin-top:10px;-webkit-overflow-scrolling:touch}table{border-collapse:collapse;font-size:14px;min-width:100%}th,td{text-align:left;padding:6px 8px;border-bottom:1px solid #2a211e;vertical-align:top}
th{color:var(--ink3);font-weight:600;white-space:nowrap;position:sticky;top:0;background:var(--card)}td.n{white-space:nowrap}tr:hover td{background:#1c1517}
.sw{display:inline-block;width:12px;height:12px;border-radius:3px;margin-right:6px;vertical-align:-1px;border:1px solid #0006}
.chip{display:inline-block;font-size:12px;padding:1px 7px;border-radius:9px;background:#2a211e;color:var(--ink2);margin:1px 2px 1px 0;white-space:nowrap}
.w{font-weight:700;color:var(--ink)}.lo{color:var(--ink3)}.ok{color:#9fd39b}.warn{color:#f0c36a}
details{margin-top:8px}summary{cursor:pointer;color:var(--amber);font-weight:600;min-height:32px;padding-top:4px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px;margin-top:10px}.tile{background:#1c1517;border-radius:10px;padding:10px}.tile .v{font-size:26px;font-weight:700;color:var(--ink)}.tile .k{font-size:13px;color:var(--ink3)}
input[type=search]{width:100%;box-sizing:border-box;font:16px system-ui,sans-serif;background:var(--bg);color:var(--ink);border:1px solid #5a4638;border-radius:10px;padding:10px;margin-top:10px}
.lg{display:flex;flex-wrap:wrap;gap:4px 16px;font-size:14px;color:var(--ink2);margin-top:8px}
.chart{position:relative;margin-top:10px}.chart svg{width:100%;height:auto;display:block}.tip{position:absolute;pointer-events:none;background:#241b18;border:1px solid #5a4638;border-radius:8px;padding:6px 9px;font-size:13px;color:var(--ink);white-space:nowrap;display:none;z-index:2}
ul.calls{margin:8px 0 0;padding-left:20px;color:var(--ink2)}ul.calls li{margin:4px 0}
.room{display:inline-block;background:#1c1517;border-radius:8px;padding:5px 8px;margin:3px 4px 3px 0;font-size:13px;vertical-align:top;max-width:100%}.room b{color:var(--amber)}.room.sp{opacity:.55}
.nb{margin-top:14px;border-top:1px solid var(--line);padding-top:12px}.nb textarea{width:100%;box-sizing:border-box;min-height:84px;font:16px/1.4 system-ui,sans-serif;background:var(--bg);color:var(--ink);border:1px solid #5a4638;border-radius:10px;padding:10px}.nb textarea:focus{outline:2px solid var(--amber)}
.nb button{margin-top:8px;min-height:44px;padding:0 18px;border:0;border-radius:10px;background:var(--amber);color:var(--bg);font:600 16px system-ui,sans-serif}.nb button:disabled{opacity:.5}.nb .st{font-size:14px;color:var(--ink3);margin-left:10px}
.nl{list-style:none;padding:0;margin:10px 0 0}.nl li{background:#211a17;border-radius:10px;padding:10px 12px;margin:8px 0;font-size:15px;white-space:pre-wrap}.nl li small{display:block;color:var(--ink3);margin-top:4px}.nl li button{margin:6px 0 0;min-height:36px;background:var(--line);color:var(--ink);font-size:14px}
.rp{margin-top:12px;background:#17222a;border-left:4px solid var(--teal);border-radius:8px;padding:10px 12px;font-size:15px;white-space:pre-wrap}.rp b{color:var(--teal)}
</style></head><body><main>
<h1>USS SANTA_FE · CREW ROSTER</h1>
<p class="sub">Crew stages 1 and 2 of 5: the ship’s company as data (js/roster.js) and the ship’s day as logic (js/crewsim.js). Who they are, where they stand watch, where they go at red alert, where they sleep, and now a whole day of them moving about, worked out by the same code the ship will run. Still no 3D figures (stage 3). Leave notes in the boxes and I’ll work them in.</p>
<div id="app"></div>
</main>
<script type="application/json" id="roster">${DATA}</script>
<script type="application/json" id="life">${LDATA}</script>
<script>{
const R = JSON.parse(document.getElementById('roster').textContent);
const E = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const POST = Object.fromEntries(R.posts.map((p) => [p.id, p])), BY = Object.fromEntries(R.people.map((p) => [p.id, p]));
const W3 = ['A', 'B', 'G'], WN = { A: 'Alpha', B: 'Beta', G: 'Gamma', D: 'Day' };
const room = (id) => R.rooms[id] ? R.rooms[id].n + ' · D' + R.rooms[id].d : id;
const col = (d) => R.colours[R.depts[d].col];
const sw = (d) => '<span class="sw" style="background:' + col(d) + '"></span>';
const who = (id) => { const p = BY[id]; return p ? E(p.short) : ''; };
function stationAt(p, watch, level) {
  const on = p.watch === watch, P0 = POST[p.post], manned = P0.kind === 'watch' && P0.watches.includes(p.watch) && P0.min[level] > 0;
  if (level === 2) return on && !p.fixed && manned ? p.post : p.battle;
  if (level === 1) return p.yellow || (on ? p.post : null);
  return on || (p.watch === 'D' && watch === 'A') ? p.post : null;
}
// state at hour h: 'duty' | 'off' | 'sleep' (the watch blocks; the galley's early watches move their whole day)
const inB = (h, [a, b]) => [h, h + 24].some((x) => x >= a && x < b);
function stateAt(p, h) { const W = R.watches[p.watch], sh = p.off <= -90 ? p.off / 60 : 0, x = ((h - sh) % 24 + 24) % 24;
  if (inB(x, W.on)) return 'duty'; if (inB(x, W.sleep)) return 'sleep'; return 'off'; }
const app = document.getElementById('app'), cards = [];
function card(key, letter, title, body) { const d = document.createElement('div'); d.className = 'dk'; d.dataset.card = key;
  d.innerHTML = '<div class="hd"><div class="lt">' + letter + '</div><h2>' + title + '</h2></div>' + body; app.appendChild(d); cards.push(d); return d; }

// ---------- 1. the ship's company ----------
{ const by = {}; R.people.forEach((p) => { by[p.dept] = (by[p.dept] || 0) + 1; });
  const tier = (t) => R.people.filter((p) => p.tier === t).length, berths = Object.values(R.rooms).filter((r) => r.b && r.type !== 'guest').reduce((a, r) => a + r.b, 0);
  let h = '<p>Two hundred people: the ship’s company, a marine platoon and the fighter wing. Shoulder colours as you picked them.</p><div class="grid">' +
    [['200', 'aboard'], [tier('o'), 'officers'], [tier('c'), 'chiefs'], [tier('p'), 'petty officers and NCOs'], [tier('e'), 'crewmen and junior marines'], [berths - 200, 'spare berths (of ' + berths + ')']].map(([v, k]) => '<div class="tile"><div class="v">' + v + '</div><div class="k">' + k + '</div></div>').join('') + '</div>';
  h += '<div class="tw"><table><tr><th>Department</th><th>People</th><th>Shoulders</th></tr>' + Object.entries(R.depts).map(([k, d]) => '<tr><td>' + sw(k) + E(d.n) + '</td><td>' + by[k] + '</td><td>' + E(d.col) + '</td></tr>').join('') + '</table></div>';
  card('company', '1', 'The ship’s company', h); }

// ---------- 2. a day aboard: the 24-hour timeline ----------
{ const hrs = [...Array(24).keys()], S = hrs.map((h) => { const c = { duty: 0, off: 0, sleep: 0 }; R.people.forEach((p) => { c[stateAt(p, h)]++; }); return c; });
  const Wd = 720, Ht = 260, L = 34, B = 24, bw = (Wd - L) / 24, y = (v) => Ht - B - v * (Ht - B - 8) / 200, KEYS = [['duty', 'On duty', 'var(--duty)'], ['off', 'Off duty, awake', 'var(--off)'], ['sleep', 'Asleep', 'var(--sleep)']];
  let svg = '<svg viewBox="0 0 ' + Wd + ' ' + Ht + '" role="img" aria-label="People on duty, off duty and asleep for each hour of the ship\\'s day">';
  [0, 50, 100, 150, 200].forEach((v) => { svg += '<line x1="' + L + '" x2="' + Wd + '" y1="' + y(v) + '" y2="' + y(v) + '" stroke="#2a211e" stroke-width="1"/><text x="' + (L - 6) + '" y="' + (y(v) + 4) + '" fill="#9a8678" font-size="11" text-anchor="end">' + v + '</text>'; });
  hrs.forEach((h) => { let base = 0; KEYS.forEach(([k, , c], i) => { const v = S[h][k]; if (!v) return; const y0 = y(base), y1 = y(base + v), gap = base ? 1 : 0;
      svg += '<rect x="' + (L + h * bw + 2) + '" y="' + y1 + '" width="' + (bw - 4) + '" height="' + Math.max(0, y0 - y1 - gap) + '" rx="' + (i === 2 || (k === 'off' && !S[h].sleep) ? 3 : 0) + '" fill="' + c + '"/>'; base += v; });
    if (h % 2 === 0) svg += '<text x="' + (L + h * bw + bw / 2) + '" y="' + (Ht - 7) + '" fill="#9a8678" font-size="11" text-anchor="middle">' + String(h).padStart(2, '0') + '</text>';
    svg += '<rect class="hit" data-h="' + h + '" x="' + (L + h * bw) + '" y="0" width="' + bw + '" height="' + (Ht - B) + '" fill="transparent"/>'; });
  [8, 16].forEach((h) => { svg += '<line x1="' + (L + h * bw) + '" x2="' + (L + h * bw) + '" y1="4" y2="' + (Ht - B) + '" stroke="#e8a06a" stroke-dasharray="3 4" stroke-width="1"/>'; });
  svg += '<line x1="' + L + '" x2="' + L + '" y1="4" y2="' + (Ht - B) + '" stroke="#e8a06a" stroke-dasharray="3 4" stroke-width="1"/></svg>';
  let h = '<p>Three watches: <b>Alpha 0800–1600, Beta 1600–0000, Gamma 0000–0800</b> (dashed lines); day workers keep Alpha-like hours (0800–1700); the galley, mess and coffee bar run two hours early. At 1400: <b>' + S[14].duty + '</b> on duty, <b>' + S[14].off + '</b> off and awake, <b>' + S[14].sleep + '</b> asleep. At 0300: ' + S[3].duty + ' / ' + S[3].off + ' / ' + S[3].sleep + '.</p>';
  h += '<div class="lg">' + KEYS.map(([, n, c]) => '<span><span class="sw" style="background:' + c + '"></span>' + n + '</span>').join('') + '</div><div class="chart" id="tl">' + svg + '<div class="tip"></div></div>';
  h += '<div class="tw"><table><tr><th>Watch</th><th>On duty</th><th>Up, wash, eat</th><th>Free time</th><th>Asleep</th></tr>' + ['A', 'B', 'G', 'D'].map((w) => { const W = R.watches[w], f = (b) => b.map((x) => String(Math.floor(x % 24)).padStart(2, '0') + (x % 1 ? '30' : '00')).join('–');
    return '<tr><td class="w">' + WN[w] + '</td><td>' + f(W.on) + '</td><td>' + f(W.up) + '</td><td>' + f(W.free) + '</td><td>' + f(W.sleep) + '</td></tr>'; }).join('') + '</table></div>';
  h += '<details><summary>The hour-by-hour numbers</summary><div class="tw"><table><tr><th>Hour</th><th>On duty</th><th>Off, awake</th><th>Asleep</th></tr>' + hrs.map((x) => '<tr><td>' + String(x).padStart(2, '0') + '00</td><td>' + S[x].duty + '</td><td>' + S[x].off + '</td><td>' + S[x].sleep + '</td></tr>').join('') + '</table></div></details>';
  h += '<p class="sub">Meals: breakfast 0630–0900, lunch 1130–1400, dinner 1700–2000, the night-watch meal 2330–0100. Off-duty people move every 5–20 minutes between their interests (the next card shows a simulated day).</p>';
  card('day', '2', 'A day aboard', h);
  const box = document.getElementById('tl'), tip = box.querySelector('.tip');
  box.querySelectorAll('.hit').forEach((r) => { const show = (ev) => { const h = +r.dataset.h, s = S[h], bb = box.getBoundingClientRect(), rb = r.getBoundingClientRect();
      tip.innerHTML = '<b>' + String(h).padStart(2, '0') + '00</b><br>On duty ' + s.duty + '<br>Off, awake ' + s.off + '<br>Asleep ' + s.sleep; tip.style.display = 'block';
      tip.style.left = Math.min(bb.width - 130, Math.max(0, rb.left - bb.left + rb.width / 2 - 60)) + 'px'; tip.style.top = '4px'; r.setAttribute('fill', 'rgba(232,160,106,0.08)'); };
    r.addEventListener('mouseenter', show); r.addEventListener('click', show); r.addEventListener('mouseleave', () => { tip.style.display = 'none'; r.setAttribute('fill', 'transparent'); }); }); }

// ---------- 3. a day in the life: the ledger (js/crewsim.js) run for a whole day in tools/make_crew_page.js ----------
{ const L = JSON.parse(document.getElementById('life').textContent), PE = R.people;
  const ACTS = ['duty', 'cover', 'round', 'errand', 'food', 'battle', 'break', 'meal', 'leisure', 'visit', 'home', 'up', 'sleep'];
  const CAT = [['On duty', '#cf8447'], ['Off duty, awake', '#1d9aa8'], ['Walking or in a lift', '#d05f7e'], ['Asleep', '#8c6fe0']];
  const catOf = (a) => (a === 'sleep' ? 3 : a === 'break' || ACTS.indexOf(a) >= 6 ? 1 : 0);
  const AW = { duty: 'on duty', cover: 'covering a post', round: 'on rounds', errand: 'on an errand', food: 'carrying food up', battle: 'at battle stations', break: 'meal break', meal: 'eating', leisure: 'off duty', visit: 'visiting a friend', home: 'in their quarters', up: 'getting up', sleep: 'asleep' };
  const GW = { duty: 'to their post', cover: 'to cover a post', round: 'on rounds to', errand: 'on an errand to', food: 'carrying food to', battle: 'to their battle station', break: 'for a meal break', meal: 'for a meal', leisure: 'to', visit: 'to a friend’s cabin', home: 'home', up: 'home', sleep: 'to bed' };
  const rn = (i) => { const id = L.rooms[i], r = R.rooms[id]; return r ? r.n + ', Deck ' + r.d : id; };
  const hm = (m) => String(Math.floor(m / 60) % 24).padStart(2, '0') + String(m % 60).padStart(2, '0');
  const tile = (v, k, c) => '<div class="tile"><div class="v">' + v + '</div><div class="k">' + (c ? '<span class="sw" style="background:' + c + '"></span>' : '') + k + '</div></div>';
  const W = L.week, b = L.drill;
  let h = '<p>The ledger running: every one of the 200, minute by minute, through one simulated day (seeded, so it comes out the same every time), worked out by <b>js/crewsim.js</b>, the code the ship will run. Drag the clock, or follow one person.</p>';
  // the clock
  h += '<h3>The ship at <span id="lf-t" style="color:var(--amber);font-size:22px">1400</span></h3><div style="display:flex;gap:10px;align-items:center"><button type="button" id="lf-play" style="min-height:44px;min-width:64px;border:0;border-radius:10px;background:var(--amber);color:var(--bg);font:600 16px system-ui">Play</button><input id="lf-c" type="range" min="0" max="143" value="84" aria-label="Ship’s clock" style="flex:1;accent-color:#e8a06a;min-height:32px"></div>';
  h += '<div class="grid" id="lf-tiles"></div><div class="tw"><table id="lf-decks"></table></div><p class="sub" id="lf-mv"></p>';
  // the whole day, stacked
  h += '<h3>The whole day</h3><div class="lg">' + CAT.map(([n, c]) => '<span><span class="sw" style="background:' + c + '"></span>' + n + '</span>').join('') + '</div><div class="chart" id="lf-day"></div>';
  // one person
  h += '<h3>Follow one person</h3><select id="lf-who" aria-label="Choose a person" style="width:100%;font:16px system-ui;background:var(--bg);color:var(--ink);border:1px solid #5a4638;border-radius:10px;padding:10px;margin-top:6px">' +
    Object.entries(R.depts).map(([k, d]) => '<optgroup label="' + E(d.n) + '">' + PE.filter((p) => p.dept === k).map((p) => '<option value="' + PE.indexOf(p) + '">' + E(p.short + ' · ' + p.job) + '</option>').join('') + '</optgroup>').join('') + '</select>';
  h += '<div class="chart" id="lf-strip"></div><div class="lg" id="lf-sum"></div><details><summary>Their day, step by step</summary><div class="tw" style="max-height:420px;overflow-y:auto"><table id="lf-ev"></table></div></details>';
  // the red alert drill
  h += '<h3>Red alert at 1410</h3><p>On Alpha, with the Gamma watch asleep. Every post reached its red-alert minimum <b>' + L.full + ' seconds</b> after the alarm (the test allows 5 minutes); everyone was at their battle station after <b>' + L.all + ' seconds</b>. Sleepers wake 20–60 seconds after the alarm and everyone runs. After the stand-down at 1440 they drift back over a few minutes: ' + L.back.find((x) => x[1] <= 5)[0] / 60 + ' minutes later only ' + L.back.find((x) => x[1] <= 5)[1] + ' were still at battle stations, each keeping a post at its minimum while its holder took the meal break the alert had held up.</p><div class="chart" id="lf-red"></div>';
  // the week
  h += '<h3>A checked week</h3><p>Seven simulated days, the whole ledger checked from scratch every minute: no post below its minimum, nobody in two places, no venue over capacity, every trip a real route along the corridors and lifts. (The tests run three such weeks, at normal, yellow and red, every 30 seconds.)</p><div class="grid">' +
    tile(W.problems === 0 ? '0' : W.problems, 'problems in ' + W.audits.toLocaleString() + ' checks') + tile(W.trips.toLocaleString(), 'trips, every one on the corridor graph') + tile(W.breaks[0] + ' / ' + W.breaks[1], 'meal breaks taken') + tile(W.food[0] + ' / ' + W.food[1], 'food runs to the bridge and CIC') + '</div>';
  const c = card('life', '3', 'A day in the life', h);
  // ---- the clock: tiles, decks, who's moving ----
  const clk = c.querySelector('#lf-c'), tEl = c.querySelector('#lf-t'), tiles = c.querySelector('#lf-tiles'), decks = c.querySelector('#lf-decks'), mv = c.querySelector('#lf-mv');
  const DN = ['Bridge', 'Officers', 'Medical and officers', 'Crew deck', 'Weapons and transport', 'Cargo and engineering', 'Engineering and CIC', 'Propulsion', 'Lower engineering'];
  function at(k) { const s = L.snaps[k]; tEl.textContent = hm(k * 10);
    tiles.innerHTML = tile(s.c[0], 'on duty', CAT[0][1]) + tile(s.c[1], 'off duty, awake', CAT[1][1]) + tile(s.c[2], 'walking (' + s.lift + ' in a lift)', CAT[2][1]) + tile(s.c[3], 'asleep', CAT[3][1]);
    decks.innerHTML = '<tr><th>Deck</th><th>In rooms</th><th>Walking</th></tr>' + s.d.map(([n, w], i) => '<tr><td class="n">' + (i + 1) + ' · <span class="lo">' + DN[i] + '</span></td><td>' + n + '</td><td>' + (w ? '<b>' + w + '</b>' : '<span class="lo">0</span>') + '</td></tr>').join('');
    mv.innerHTML = s.mv.length ? 'On the move on Decks 3–5 right now: ' + s.mv.map(([i, r, a]) => '<b>' + E(PE[i].short) + '</b> ' + E(GW[ACTS[a]] || 'to') + (['home', 'up', 'sleep', 'visit', 'duty', 'battle', 'cover'].includes(ACTS[a]) ? (ACTS[a] === 'duty' ? ' (' + E(rn(r)) + ')' : '') : ' ' + E(rn(r))) ).join(' · ') : 'Nobody walking on Decks 3–5 at this moment.'; }
  clk.addEventListener('input', () => at(+clk.value)); at(84);
  let timer = null; const pb = c.querySelector('#lf-play');
  pb.addEventListener('click', () => { if (timer) { clearInterval(timer); timer = null; pb.textContent = 'Play'; return; } pb.textContent = 'Stop';
    timer = setInterval(() => { clk.value = (+clk.value + 1) % 144; at(+clk.value); }, 350); });
  // ---- the whole day: stacked bars every half hour, hover for the numbers, tap to set the clock ----
  { const Wd = 420, Ht = 210, Lm = 30, B = 22, n = 48, bw = (Wd - Lm) / n, y = (v) => Ht - B - v * (Ht - B - 8) / 200;
    let g = '<svg viewBox="0 0 ' + Wd + ' ' + Ht + '" role="img" aria-label="On duty, off duty, walking and asleep through the simulated day">';
    [0, 50, 100, 150, 200].forEach((v) => { g += '<line x1="' + Lm + '" x2="' + Wd + '" y1="' + y(v) + '" y2="' + y(v) + '" stroke="#2a211e"/><text x="' + (Lm - 6) + '" y="' + (y(v) + 4) + '" fill="#9a8678" font-size="11" text-anchor="end">' + v + '</text>'; });
    for (let i = 0; i < n; i++) { const s = L.snaps[i * 3]; let base = 0;
      [0, 1, 2, 3].forEach((k) => { const v = s.c[k]; if (!v) return; const y0 = y(base), y1 = y(base + v); g += '<rect x="' + (Lm + i * bw + 1) + '" y="' + y1 + '" width="' + (bw - 2) + '" height="' + Math.max(0, y0 - y1 - (base ? 2 : 0)) + '" fill="' + CAT[k][1] + '"/>'; base += v; });
      if (i % 8 === 0) g += '<text x="' + (Lm + i * bw + bw / 2) + '" y="' + (Ht - 6) + '" fill="#9a8678" font-size="11" text-anchor="middle">' + hm(i * 30).slice(0, 2) + '00</text>';
      g += '<rect class="hit" data-i="' + i + '" x="' + (Lm + i * bw) + '" y="0" width="' + bw + '" height="' + (Ht - B) + '" fill="transparent"/>'; }
    const box = c.querySelector('#lf-day'); box.innerHTML = g + '</svg><div class="tip"></div>'; const tip = box.querySelector('.tip');
    box.querySelectorAll('.hit').forEach((r) => { const i = +r.dataset.i, s = L.snaps[i * 3];
      const show = () => { const bb = box.getBoundingClientRect(), rb = r.getBoundingClientRect(); tip.innerHTML = '<b>' + hm(i * 30) + '</b><br>' + CAT.map(([nm], k) => nm + ' ' + s.c[k]).join('<br>'); tip.style.display = 'block';
        tip.style.left = Math.min(bb.width - 170, Math.max(0, rb.left - bb.left - 60)) + 'px'; tip.style.top = '4px'; r.setAttribute('fill', 'rgba(232,160,106,0.12)'); };
      r.addEventListener('mouseenter', show); r.addEventListener('mouseleave', () => { tip.style.display = 'none'; r.setAttribute('fill', 'transparent'); });
      r.addEventListener('click', () => { show(); clk.value = i * 3; at(i * 3); }); }); }
  // ---- one person's day: a strip (walking drawn thin) and the events ----
  const sel = c.querySelector('#lf-who'), strip = c.querySelector('#lf-strip'), ev = c.querySelector('#lf-ev'), sum = c.querySelector('#lf-sum');
  function person(i) { const D = L.days[i], p = PE[i], Wd = 420, Ht = 84, Lm = 8, x = (m) => Lm + m * (Wd - 2 * Lm) / 1440, segs = [];
    D.forEach((e, k) => { const m1 = k + 1 < D.length ? D[k + 1][0] : 1440, walk = e[1] >= 100, a = ACTS[walk ? e[1] - 100 : e[1]]; if (m1 > e[0] || walk) segs.push({ m0: e[0], m1, walk, a, r: e[2], lift: e[3] }); });
    let g = '<svg viewBox="0 0 ' + Wd + ' ' + Ht + '" role="img" aria-label="' + E(p.short) + '’s day">';
    const tot = [0, 0, 0, 0];
    segs.forEach((s) => { const k = s.walk ? 2 : catOf(s.a); tot[k] += s.m1 - s.m0; const w = Math.max(1, x(s.m1) - x(s.m0)); g += s.walk ? '<rect x="' + x(s.m0) + '" y="24" width="' + w + '" height="12" fill="' + CAT[2][1] + '"/>' : '<rect x="' + x(s.m0) + '" y="8" width="' + Math.max(1, w - 1) + '" height="44" fill="' + CAT[k][1] + '"/>'; });
    for (let hh = 0; hh <= 24; hh += 6) g += '<line x1="' + x(hh * 60) + '" x2="' + x(hh * 60) + '" y1="56" y2="62" stroke="#9a8678"/><text x="' + x(hh * 60) + '" y="78" fill="#9a8678" font-size="11" text-anchor="' + (hh === 0 ? 'start' : hh === 24 ? 'end' : 'middle') + '">' + String(hh % 24).padStart(2, '0') + '00</text>';
    strip.innerHTML = g + '</svg>';
    sum.innerHTML = '<span><b>' + E(p.name) + '</b>, ' + E(R.ranks[p.rank][0]) + ' · ' + E(p.job) + ' · ' + WN[p.watch] + ' watch · quarters ' + E(room(p.quarters)) + '</span>' + CAT.map(([n, cc], k) => '<span><span class="sw" style="background:' + cc + '"></span>' + n + ' ' + (tot[k] / 60).toFixed(1) + ' h</span>').join('');
    // the events, with runs of rounds and short hops folded together
    const rows = []; segs.forEach((s) => { const txt = s.walk ? 'walks ' + (GW[s.a] || 'to') + (['home', 'up', 'sleep', 'visit', 'battle', 'cover'].includes(s.a) ? '' : ' ' + rn(s.r)) + (s.lift ? ' (Lift ' + s.lift + ')' : '') + ' · ' + (s.m1 - s.m0 < 1 ? 'under a minute' : (s.m1 - s.m0) + ' min')
        : (AW[s.a] || s.a) + (['sleep', 'up', 'home'].includes(s.a) ? ' (' + rn(s.r) + ')' : ': ' + rn(s.r));
      rows.push('<tr><td class="n">' + hm(s.m0) + '</td><td' + (s.walk ? ' class="lo"' : '') + '>' + E(txt) + '</td></tr>'); });
    ev.innerHTML = rows.join(''); }
  sel.addEventListener('change', () => person(+sel.value)); const first = PE.findIndex((p) => p.id === 'C043'); sel.value = first; person(first);
  // ---- the drill: posts short of their red minimum, second by second ----
  { const Wd = 420, Ht = 190, Lm = 30, B = 24, xs = (s) => Lm + s * (Wd - Lm - 10) / 360, mx = Math.max(...b.map((x) => x[1])), y = (v) => Ht - B - v * (Ht - B - 10) / mx;
    let g = '<svg viewBox="0 0 ' + Wd + ' ' + Ht + '" role="img" aria-label="Posts short of their red-alert minimum after the alarm">';
    [0, Math.round(mx / 2), mx].forEach((v) => { g += '<line x1="' + Lm + '" x2="' + Wd + '" y1="' + y(v) + '" y2="' + y(v) + '" stroke="#2a211e"/><text x="' + (Lm - 6) + '" y="' + (y(v) + 4) + '" fill="#9a8678" font-size="11" text-anchor="end">' + v + '</text>'; });
    [0, 120, 240, 360].forEach((s) => { g += '<text x="' + xs(s) + '" y="' + (Ht - 6) + '" fill="#9a8678" font-size="11" text-anchor="' + (s === 360 ? 'end' : s ? 'middle' : 'start') + '">' + (s / 60) + ' min</text>'; });
    g += '<line x1="' + xs(300) + '" x2="' + xs(300) + '" y1="6" y2="' + (Ht - B) + '" stroke="#e8a06a" stroke-dasharray="3 4"/><text x="' + (xs(300) - 4) + '" y="16" fill="#e8a06a" font-size="11" text-anchor="end">limit</text>';
    g += '<polyline fill="none" stroke="#d05f7e" stroke-width="2" points="' + b.map(([s, v]) => xs(s) + ',' + y(v)).join(' ') + '"/>';
    b.forEach(([s, v, m]) => { g += '<circle cx="' + xs(s) + '" cy="' + y(v) + '" r="10" fill="transparent" class="hit" data-s="' + s + '" data-v="' + v + '" data-m="' + m + '"/>'; });
    const box = c.querySelector('#lf-red'); box.innerHTML = '<p class="sub" style="margin:0">Posts short of their red-alert minimum</p>' + g + '</svg><div class="tip"></div>'; const tip = box.querySelector('.tip');
    box.querySelectorAll('.hit').forEach((r) => { const show = () => { const bb = box.getBoundingClientRect(), rb = r.getBoundingClientRect(); tip.innerHTML = '<b>' + r.dataset.s + ' s</b><br>' + r.dataset.v + ' posts short<br>' + r.dataset.m + ' people still running'; tip.style.display = 'block'; tip.style.left = Math.min(bb.width - 160, Math.max(0, rb.left - bb.left - 40)) + 'px'; tip.style.top = '20px'; r.setAttribute('fill', 'rgba(208,95,126,0.35)'); };
      r.addEventListener('mouseenter', show); r.addEventListener('click', show); r.addEventListener('mouseleave', () => { tip.style.display = 'none'; r.setAttribute('fill', 'transparent'); }); }); }
}

// ---------- 4. the bridge watch bill ----------
{ const br = R.posts.filter((p) => p.room === '1-bridge');
  let h = '<p>Every station is stood round the clock but Damage Control (red alert only). <b>13 on the bridge every watch</b>; 14 on Alpha’s forenoon when the XO sits beside the captain; <b>16 at red</b> (the captain takes the chair, the XO beside, Damage Control filled, a second marine at the door). Food is brought up; nobody leaves a station.</p>';
  h += '<div class="tw"><table><tr><th>Station</th><th>Alpha</th><th>Beta</th><th>Gamma</th><th>Red alert</th></tr>' + br.map((p) => {
    const cell = (w) => p.hold && p.hold[w] ? p.hold[w].map((id) => '<span style="white-space:nowrap">' + sw(BY[id].dept) + who(id) + '</span>').join('<br>') : '<span class="lo">–</span>';
    const red = R.people.filter((q) => q.battle === p.id && (q.fixed || POST[q.post].room !== '1-bridge' || q.post !== p.id)).map((q) => who(q.id)).join(', ');
    return '<tr><td style="min-width:130px">' + E(p.n) + '</td><td>' + cell('A') + '</td><td>' + cell('B') + '</td><td>' + cell('G') + '</td><td class="lo">' + (p.kind === 'red' ? 'manned: ' + red : p.id === 'bridge-cmd' ? 'the captain' : p.id === 'bridge-guard' ? 'joined by ' + R.people.filter((q) => q.battle === 'bridge-guard').map((q) => who(q.id)).join(', ') : 'the watch stays') + '</td></tr>'; }).join('') + '</table></div>';
  h += '<p class="sub">At red the XO goes down to the CIC, the battle bridge, and the second officer takes the XO’s chair beside the captain. Off-watch bridge people go to their own battle stations: the CIC (intelligence), the shuttlebay booth (helm), Transporter room 1 (ops), the torpedo room (tactical), main engineering, life support, the phasers, the sensor rooms, damage control.</p>';
  card('bridge', '4', 'The bridge watch bill', h); }

// ---------- 5. posts and their cover, per watch ----------
{ const wp = R.posts.filter((p) => p.kind === 'watch' && p.room !== '1-bridge');
  const meals = (p, w) => { const m = typeof p.meals === 'string' ? p.meals : p.meals[w]; return m === 'brought' ? 'food brought' : m === 'post' ? 'eats at the post' : m === 'break' ? (p.hold[w].length > p.min[0] ? 'a spare hand on the post' : (p.cover[w] || []).length ? 'break; cover: ' + p.cover[w].slice(0, 3).map(who).join(', ') + (p.cover[w].length > 3 ? ' +' + (p.cover[w].length - 3) : '') : '<span class="warn">no cover</span>') : ''; };
  let h = '<p>The rule: <b>a post’s holder may leave only if the post still meets its minimum</b>, so a single-person post needs its cover standing there first. Minimums are normal / yellow / red. Each department’s watch has a spare hand who covers breaks and runs errands (marked ↻).</p>';
  h += '<div class="tw"><table><tr><th>Watch post</th><th>Min</th><th>Alpha</th><th>Beta</th><th>Gamma</th></tr>' + wp.map((p) => {
    const cell = (w) => !p.watches.includes(w) ? '<span class="lo">not stood</span>' : p.hold[w].map((id) => who(id) + (BY[id].rover ? ' ↻' : '')).join(', ') + '<br><span class="lo">' + meals(p, w) + '</span>';
    return '<tr><td>' + sw(p.dept) + E(p.n) + '<br><span class="lo">' + E(room(p.room)) + (p.round ? ' · a round' : '') + '</span></td><td class="n">' + p.min.join(' / ') + '</td><td>' + cell('A') + '</td><td>' + cell('B') + '</td><td>' + cell('G') + '</td></tr>'; }).join('') + '</table></div>';
  const dp = R.posts.filter((p) => p.kind === 'day');
  h += '<h3>Day posts (about 0800–1700)</h3><div class="tw"><table><tr><th>Post</th><th>Room</th><th>Who</th></tr>' + dp.map((p) => '<tr><td>' + sw(p.dept) + E(p.n) + '</td><td class="lo">' + E(room(p.room)) + '</td><td>' + R.people.filter((q) => q.post === p.id).map((q) => who(q.id)).join(', ') + '</td></tr>').join('') + '</table></div>';
  h += '<p class="sub">Unbuilt and sealed rooms are posts like any other (the brig, the torpedo room, hydroponics...): people will walk up to the door and go in.</p>';
  card('posts', '5', 'Posts and their cover, per watch', h); }

// ---------- 6. battle stations ----------
{ const lvl = (w, l) => { const c = {}; R.people.forEach((p) => { const s = stationAt(p, w, l); if (s) (c[s] = c[s] || []).push(p.id); }); return c; };
  const Y = W3.map((w) => lvl(w, 1)), Rd = W3.map((w) => lvl(w, 2));
  const ids = R.posts.filter((p) => p.min[2] > 0 || p.min[1] > 0).map((p) => p.id);
  let h = '<p>Everyone has a battle station. At red, someone on watch at a post that is manned at red stays there; everyone else (off watch, asleep, day workers) goes to theirs at a run. <b>Shop, galley and services crew become damage-control and stretcher parties.</b> At yellow fewer people move: security, damage control, senior officers, and the CIC fills to 8. Counts below are on Alpha / Beta / Gamma.</p>';
  h += '<div class="tw"><table><tr><th>Station</th><th>Min yellow</th><th>Yellow</th><th>Min red</th><th>Red</th></tr>' + ids.map((id) => { const p = POST[id], n = (A, i) => (A[i][id] || []).length;
    const yv = W3.map((w, i) => n(Y, i)), rv = W3.map((w, i) => n(Rd, i)), okY = Math.min(...yv) >= p.min[1], okR = Math.min(...rv) >= p.min[2];
    return '<tr><td>' + sw(p.dept) + E(p.n) + '<br><span class="lo">' + E(room(p.room)) + '</span></td><td>' + p.min[1] + '</td><td class="' + (okY ? 'ok' : 'warn') + '">' + yv.join(' / ') + '</td><td>' + p.min[2] + '</td><td class="' + (okR ? 'ok' : 'warn') + '">' + rv.join(' / ') + '</td></tr>'; }).join('') + '</table></div>';
  h += '<details><summary>Who goes where at red (on Alpha)</summary><div class="tw"><table><tr><th>Station</th><th>People</th></tr>' + Object.entries(Rd[0]).sort((a, b) => b[1].length - a[1].length).map(([id, l]) => '<tr><td class="n">' + E(POST[id].n) + ' (' + l.length + ')</td><td>' + l.map((x) => sw(BY[x].dept) + who(x)).join(', ') + '</td></tr>').join('') + '</table></div></details>';
  card('battle', '6', 'Red and yellow alert: battle stations', h); }

// ---------- 7. everyone, by department ----------
{ let h = '<p>Names are seeded and drawn from all over Earth, no repeats; ranks are naval, the marines’ their own. Interests steer where each person goes off duty.</p><input type="search" id="q" placeholder="Search a name, job or room…" aria-label="Search the roster">';
  Object.entries(R.depts).forEach(([k, d]) => { const ps = R.people.filter((p) => p.dept === k);
    h += '<details class="dept" open><summary>' + sw(k) + E(d.n) + ' · ' + ps.length + '</summary><div class="tw"><table><tr><th>Name</th><th>Rank</th><th>Job</th><th>Watch</th><th>Post</th><th>Battle station</th><th>Quarters</th><th>Off duty</th></tr>' +
      ps.map((p) => '<tr class="pr" data-s="' + E((p.name + ' ' + p.job + ' ' + room(p.quarters) + ' ' + POST[p.post].n).toLowerCase()) + '"><td class="n"><b>' + E(p.name) + '</b></td><td class="n">' + E(R.ranks[p.rank][0]) + '</td><td>' + E(p.job) + (p.rover ? ' ↻' : '') + '</td><td>' + WN[p.watch] + '</td><td>' + E(POST[p.post].n) + '</td><td>' + E(POST[p.battle].n) + '</td><td class="n">' + E(R.rooms[p.quarters].n) + '<br><span class="lo">' + E(p.quarters) + ', Deck ' + R.rooms[p.quarters].d + '</span></td><td>' + p.interests.map((i) => '<span class="chip">' + E(R.interests[i].n) + '</span>').join('') + '</td></tr>').join('') + '</table></div></details>'; });
  const c = card('people', '7', 'Everyone, by department', h), q = c.querySelector('#q');
  q.addEventListener('input', () => { const t = q.value.trim().toLowerCase(); c.querySelectorAll('tr.pr').forEach((r) => { r.style.display = !t || r.dataset.s.includes(t) ? '' : 'none'; });
    c.querySelectorAll('details.dept').forEach((d) => { if (t) d.open = [...d.querySelectorAll('tr.pr')].some((r) => r.style.display !== 'none'); }); }); }

// ---------- 8. quarters, by deck ----------
{ const occ = {}; R.people.forEach((p) => { (occ[p.quarters] = occ[p.quarters] || []).push(p); });
  let h = '<p>Captain and XO on Deck 2, with the second officer and the chief engineer in its two senior cabins. Officers on Deck 3 (the junior ones two to a room); chiefs and petty officers 1st and 2nd class in Deck 4’s two-berth cabins (engineers aft); petty officers 3rd class and crewmen in Deck 5’s quads; the marines in their own section. <b>Roommates share a department and a watch</b>, so they sleep at the same time. Guest suites stay empty; dimmed rooms are spare.</p>';
  [2, 3, 4, 5].forEach((d) => { const rs = Object.entries(R.rooms).filter(([, r]) => r.d === d && r.b).sort(([a], [b]) => a.localeCompare(b));
    const used = rs.reduce((a, [id]) => a + (occ[id] || []).length, 0), cap = rs.filter(([, r]) => r.type !== 'guest').reduce((a, [, r]) => a + r.b, 0);
    h += '<details' + (d === 2 ? ' open' : '') + '><summary>Deck ' + d + ' · ' + used + ' of ' + cap + ' berths</summary><div>' + rs.map(([id, r]) => { const l = occ[id] || [];
      return '<span class="room' + (l.length ? '' : ' sp') + '"><b>' + E(id) + '</b> ' + (r.type === 'guest' ? 'guest suite' : l.length + '/' + r.b) + (l.length ? '<br>' + l.map((p) => sw(p.dept) + E(p.short) + ' <span class="lo">' + p.watch + '</span>').join('<br>') : '') + '</span>'; }).join('') + '</div></details>'; });
  card('quarters', '8', 'Quarters, by deck', h); }

// ---------- 9. where they go off duty ----------
{ let h = '<p>Each venue has a capacity (from its floor area for now; stage 3 gives it real seats and spots). If it’s full, people choose again; nobody repeats their last activity straight away.</p><div class="tw"><table><tr><th>Venue</th><th>Kind</th><th>Holds</th><th>Open</th><th>Who</th><th>Interested</th></tr>' +
    R.venues.map((v) => { const n = R.people.filter((p) => p.interests.includes(v.interest)).length;
      return '<tr><td>' + E(v.n) + '<br><span class="lo">Deck ' + R.rooms[v.room].d + '</span></td><td>' + E(v.kind) + '</td><td>' + v.cap + '</td><td class="n">' + (v.open ? v.open.map((x) => String(x % 24).padStart(2, '0') + '00').join('–') : 'always') + '</td><td>' + E(v.who) + '</td><td>' + (v.interest === 'meal' ? 'everyone' : n || '') + '</td></tr>'; }).join('') + '</table></div>';
  h += '<p class="sub">Also: a friend’s cabin and their own quarters. Marines lean to their gym, the range and the day room; officers to the wardroom and observation lounge.</p>';
  card('venues', '9', 'Where they go off duty', h); }

// ---------- 10. calls I made ----------
card('calls', '10', 'Calls I made (check these)', '<h3>Stage 2: the ship’s day</h3><ul class="calls">' + [
  '<b>Night stewards</b> (your pick, 1 Dec): the laundry and housekeeping hands now stand Beta and Gamma as a second mess steward, so one carries food up while the other keeps the mess; they do the laundry and linen in the quiet hours. Same people, same names.',
  '<b>Battle stations are fixed when the alarm sounds.</b> A watch that changes during a long red alert doesn’t move anyone; at a handover, only the person whose watch it is stays at the post.',
  'Breaks: one 30-minute break a watch, aimed at the meal that falls most squarely in it; if no cover is free in time it’s taken later (up to an hour before the watch ends) rather than skipped. The mess keeps food out.',
  'Someone called to <b>cover</b> another post’s break has first claim on leaving their own post; once the holder is back, the cover returns.',
  'The <b>power (EPS) technician</b> walks a round of the five EPS rooms (Decks 4, 6, 7, 8, 9) and counts as on post the whole time; the security patrol walks Decks 3–6.',
  'The relief sets off to arrive 1–5 minutes early (never more than 10); the outgoing person waits until the relief has stood with them 1–3 minutes, or 45 minutes past the handover if the relief never comes.',
  'Lifts: a wait of 3–25 seconds (2–6 at red), then about 4 seconds plus 2 a deck; riders are off-screen. The shuttlebay deck (Deck 8) is entered from its gallery on Deck 7.',
  'Walking pace 1.2–1.5 m/s each; running at red (twice that), brisk at yellow.',
  'The 25 training marines stay in their ready room with errands to the equipment room and range store; the gym, range and sports hall stay off-duty venues (so their capacities hold).',
  '<b>Daytime corridors are still thin</b>: about 2–3 people walking anywhere on Deck 4 at once in working hours (busier at meals and in the evening). The knobs are in one table (CS_TUNE in crewsim.js); I’d tune them in stage 3 once you can see figures.',
].map((x) => '<li>' + x + '</li>').join('') + '</ul><h3>Stage 1: the roster</h3><ul class="calls">' + [
  'Red alert puts <b>16</b> on the bridge, not 15: one marine guard normally, two at red (your note, 1 Dec). The second is a day marine whose battle station is the bridge door.',
  '<b>The CIC is the battle bridge</b> (your call, 1 Dec): at red the XO fights the ship from there with the yeoman as talker (14 in the CIC). The second officer takes the XO’s chair on the bridge. Auxiliary control on Deck 4 is now a plain machinery room, the auxiliary power core.',
  'Off-watch bridge officers at red: helm to the shuttlebay booth, ops to Transporter room 1, tactical to the torpedo room.',
  'The <b>operations officer</b> works by day from the comms array room on Deck 4 (there’s no ops office in the plans).',
  '<b>Sickbay</b> on Beta and Gamma: the doctor and nurse get their food brought (no cover on those watches); on Alpha the CMO and head nurse cover their breaks.',
  'The two <b>computer core technicians</b> stand Beta and Gamma at the core workroom and are operations’ spare hand (they cover the transporter operator).',
  'The duty <b>shuttle pilot</b> (one a watch, in the shuttlebay booth) covers hangar launch control’s breaks.',
  'Marines: a <b>night sentry</b> on Beta and Gamma covers the armory guard; 22 marines train by day.',
  'Deck 2’s two senior officers’ cabins: the <b>second officer and the chief engineer</b>.',
  'Junior officers double up in Deck 3’s six two-berth officers’ rooms <b>and its four two-berth “crew quarters”</b> aft (20 berths, 20 used).',
  '<b>PO3s berth with the crewmen</b> in Deck 5’s quads, three to a quad (a bunk spare), and a few PO2s with no roommate join them; Deck 4 holds chiefs, PO1s and paired PO2s.',
  'The galley, mess and coffee bar keep watches <b>two hours early</b> (0600, 1400, 2200), so breakfast and the night meal are covered.',
  'The ship’s screens now show the roster’s watches (Alpha 0800–1600 was 0600–1400), 200 aboard, 5 to a pod, and the CIC watch board 3 / 8 / 12 of 12.',
  'Shoulder shades are provisional (violet #5a3f86, olive #66713a); stage 3 sets them against the ship’s palette.',
].map((x) => '<li>' + x + '</li>').join('') + '</ul>');

// ---------- note boxes (the artifact database: notes, replies/<card>) ----------
const esc = E, when = (ms) => { try { return new Date(ms).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }); } catch (e) { return ''; } };
cards.forEach((c) => { const nb = document.createElement('div'); nb.className = 'nb';
  nb.innerHTML = '<textarea placeholder="Your notes on this…" aria-label="Note"></textarea><div><button type="button">Save note</button><span class="st"></span></div><ul class="nl"></ul><div class="rp" hidden></div>';
  c.appendChild(nb); c._nb = nb; nb.querySelector('.st').textContent = 'Connecting…'; nb.querySelector('button').disabled = true; });
(async () => {
  const fail = () => cards.forEach((c) => { c._nb.querySelector('.st').textContent = 'Notes can’t connect here; open the page on claude.ai while signed in.'; });
  const timer = setTimeout(fail, 10000);
  let db = null; try { db = await claude.use('db'); } catch (e) {}
  clearTimeout(timer); if (!db) { fail(); return; }
  const notes = db.collection('notes'), replies = db.collection('replies');
  cards.forEach((c) => { const nb = c._nb, ta = nb.querySelector('textarea'), bt = nb.querySelector('button'), st = nb.querySelector('.st'), k = c.dataset.card;
    st.textContent = ''; bt.disabled = false;
    try { const lk = 'crew-note-' + k, v = localStorage.getItem(lk); if (v) ta.value = v; ta.addEventListener('input', () => { try { localStorage.setItem(lk, ta.value); } catch (e) {} }); } catch (e) {}
    bt.addEventListener('click', async () => { const t = ta.value.trim(); if (!t) return; bt.disabled = true; st.textContent = 'Saving…';
      try { await notes.doc(k + '-' + Date.now()).set({ card: k, text: t, at: Date.now() }); ta.value = ''; try { localStorage.removeItem('crew-note-' + k); } catch (e) {} st.textContent = 'Saved'; }
      catch (e) { st.textContent = 'Couldn’t save: ' + (e && e.message ? e.message : 'try again'); }
      bt.disabled = false; }); });
  const draw = (docs) => cards.forEach((c) => { const ul = c._nb.querySelector('.nl'), mine = docs.filter((d) => d.data.card === c.dataset.card).sort((a, b) => a.data.at - b.data.at);
    ul.innerHTML = mine.map((d) => '<li>' + esc(d.data.text) + '<small>Waiting for Claude · ' + esc(when(d.data.at)) + '</small><button type="button" data-id="' + esc(d.id) + '">Delete</button></li>').join(''); });
  document.addEventListener('click', async (e) => { const b = e.target.closest('.nl button'); if (!b) return; b.disabled = true; try { await notes.doc(b.dataset.id).delete(); } catch (err) { b.disabled = false; } });
  notes.onSnapshot((snap) => { const docs = []; snap.docs.forEach((d) => docs.push({ id: d.id, data: d.data() })); draw(docs); }, () => {});
  replies.onSnapshot((snap) => { const m = {}; snap.docs.forEach((d) => { m[d.id] = d.data(); });
    cards.forEach((c) => { const r = m[c.dataset.card], el = c._nb.querySelector('.rp'); if (r && r.text) { el.hidden = false; el.innerHTML = '<b>Claude · ' + esc(when(r.at)) + '</b>\\n' + esc(r.text); } else el.hidden = true; }); }, () => {});
})();
}</script></body></html>`;
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, html);
console.log('wrote ' + OUT + ' (' + Math.round(html.length / 1024) + ' KB)');
