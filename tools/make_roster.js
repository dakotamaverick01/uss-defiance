// USS Santa Fe · tools/make_roster.js
// The crew, stage 1 (claude/crew-design.md, approved Dec 1 2026): writes js/roster.js, the ship's company as data: 200
// named people with rank, department, job, duty post and watch, battle and yellow-alert stations, quarters and interests;
// the posts (where someone must be, how many at normal, yellow and red), the off-duty venues, the watch hours and the
// duty-errand destinations. Seeded: the same seed gives the same ship. Rerun when rooms change:
//   node tools/make_roster.js          (then: node --test tests/roster.test.js)
//   node tools/make_roster.js --check  (exit 1 if js/roster.js isn't what the generator makes)
// Rooms are the plan's ids (js/shipgeo.js shipFloorPlan); Decks 1 and 2 are hand-built and have ids given here.
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const SRC = fs.readFileSync(path.join(ROOT, 'js', 'shipgeo.js'), 'utf8');
const G = new Function(SRC + '\nreturn { SHIPGEO, shipFloorPlan };')();
const SEED = 20261201;
function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
// separate random streams for each job, so changing one thing (a post, a rule) can't reshuffle another (the names)
const rName = mulberry(SEED + 2), rLook = mulberry(SEED + 3), rInt = mulberry(SEED + 4), pick = (a) => a[Math.floor(rName() * a.length)];
// Who people ARE is kept between runs in tools/roster_people.json, keyed by their role slot (department/job/number):
// name, sex, skin, hair, interests. A new slot gets a new person; a slot that goes away is dropped from the file. So
// posts, watches, stations, quarters and rules can change freely and everyone keeps their name and face. To rename a
// job without changing who holds it, give its group a key (opt.key) equal to the old job name.
const KEEP_FILE = path.join(__dirname, 'roster_people.json');
const KEEP = fs.existsSync(KEEP_FILE) ? JSON.parse(fs.readFileSync(KEEP_FILE, 'utf8')) : {};

// ---------- rooms: every plan space, plus the hand-built Decks 1 and 2 ----------
const ROOMS = {
  '1-bridge': { d: 1, n: 'Main bridge' }, '1-conf': { d: 1, n: 'Conference room' }, '1-ready': { d: 1, n: 'Ready room' },
  '2-capt': { d: 2, n: 'Captain’s quarters', b: 1 }, '2-xo': { d: 2, n: 'First officer’s quarters', b: 1 },
  '2-sen1': { d: 2, n: 'Senior officers’ cabin 1', b: 1 }, '2-sen2': { d: 2, n: 'Senior officers’ cabin 2', b: 1 },
  '2-ward': { d: 2, n: 'Officers’ wardroom' }, '2-obs': { d: 2, n: 'Observation lounge' },
};
const AREA = {};
const polyArea = (P) => { let a = 0; for (let i = 0, j = P.length - 1; i < P.length; j = i++) a += (P[j][0] + P[i][0]) * (P[j][1] - P[i][1]); return Math.abs(a / 2); };
for (const n of Object.keys(G.SHIPGEO.plans).map(Number)) for (const s of G.shipFloorPlan(n).spaces) {
  if (!s.id || s.t === 'c') continue;
  ROOMS[s.id] = { d: n, n: s.n }; if (s.b) ROOMS[s.id].b = s.b; if (s.type) ROOMS[s.id].type = s.type; AREA[s.id] = polyArea(s.poly);
}
const need = (id) => { if (!ROOMS[id]) throw new Error('no room ' + id); return id; };

// ---------- departments, ranks, watches ----------
const DEPTS = {
  cmd: { n: 'Command', col: 'red' }, flt: { n: 'Flight', col: 'purple' }, fmx: { n: 'Flight maintenance', col: 'gold' },
  ops: { n: 'Operations', col: 'gold' }, tac: { n: 'Tactical and security', col: 'gold' }, eng: { n: 'Engineering', col: 'gold' },
  med: { n: 'Medical', col: 'blue' }, sci: { n: 'Sciences', col: 'blue' }, svc: { n: 'Ship’s services', col: 'gold' }, mar: { n: 'Marines', col: 'green' },
};
// shoulder colours: provisional shades (stage 3 settles them against the ship's palette): a deep violet, an olive green
const COLOURS = { red: '#a8402f', purple: '#5a3f86', gold: '#c39a2f', blue: '#2f6f96', green: '#66713a' };
// rank key: [title, short, tier (o officer, c chief, p petty officer / NCO, e junior enlisted), seniority (0 highest)]
const RANKS = {
  CAPT: ['Captain', 'Capt', 'o', 0], CDR: ['Commander', 'Cdr', 'o', 1], LCDR: ['Lieutenant Commander', 'Lt Cdr', 'o', 2], LT: ['Lieutenant', 'Lt', 'o', 3],
  LTJG: ['Lieutenant (jg)', 'Lt (jg)', 'o', 4], ENS: ['Ensign', 'Ens', 'o', 5], MLT: ['Lieutenant', 'Lt', 'o', 3],
  MCPO: ['Master Chief Petty Officer', 'MCPO', 'c', 6], CPO: ['Chief Petty Officer', 'CPO', 'c', 7], GYSGT: ['Gunnery Sergeant', 'GySgt', 'c', 7],
  PO1: ['Petty Officer 1st Class', 'PO1', 'p', 8], PO2: ['Petty Officer 2nd Class', 'PO2', 'p', 9], PO3: ['Petty Officer 3rd Class', 'PO3', 'p', 10],
  SGT: ['Sergeant', 'Sgt', 'p', 8], CPL: ['Corporal', 'Cpl', 'p', 9], CN: ['Crewman', 'CN', 'e', 11], LCPL: ['Lance Corporal', 'LCpl', 'e', 10], PVT: ['Private', 'Pvt', 'e', 11],
};
// The three watches (Alpha 0800, Beta 1600, Gamma 0000) and day workers (D, Alpha-like hours). Hours as [from, to), 24 h,
// to past 24 wraps. A post's offset (minutes) moves its handover; an offset of an hour or more early (the galley's -120)
// moves the person's whole day with it.
const WATCHES = {
  A: { n: 'Alpha', on: [8, 16], sleep: [23, 30.5], up: [6.5, 8], free: [16, 23] },
  B: { n: 'Beta', on: [16, 24], sleep: [25, 32.5], up: [8.5, 9.5], free: [9.5, 15.5] },
  G: { n: 'Gamma', on: [0, 8], sleep: [9, 16.5], up: [16.5, 17.5], free: [17.5, 23.5] },
  D: { n: 'Day', on: [8, 17], sleep: [23, 30.5], up: [6.5, 8], free: [17, 23], lunch: [12, 13] },
};
const MEALS = { breakfast: [6.5, 9], lunch: [11.5, 14], dinner: [17, 20], night: [23.5, 25] };
const OFFSETS = { eng: -30, med: -15, bridge: 0, cic: 15, ops: 30, sec: 45, mar: 45, flt: 60, galley: -120 };

// ---------- posts ----------
// kind: 'watch' (round the clock, on the watches listed), 'day' (about 0800-1700), 'red' (red alert only).
// staff / min: [normal, yellow, red] people there / never fewer (red and yellow filled in below from the battle stations);
// meals: 'brought' (food comes to them, they never leave), 'post' (eat where they work), 'break' (30 min with cover);
// per watch where it differs. off: the handover offset group. spot: the bridge position (js/bridge.js). round: a roving
// post (the holder walks a beat). Room ids from the plans.
const P = [];
const post = (id, room, n, dept, o) => P.push(Object.assign({ id, room: need(room), n, dept, pose: 'stand', kind: 'day', watches: 'ABG', staff: [0, 0, 0], min: [0, 0, 0], meals: 'break', off: 'bridge' }, o));
// the bridge (13 a watch: the officer of the watch, eleven stations, the guard)
const BR = (id, n, dept, spot, o) => post('bridge-' + id, '1-bridge', n, dept, Object.assign({ kind: 'watch', pose: 'sit', spot, staff: [1, 1, 1], min: [1, 1, 1], meals: 'brought', off: 'bridge' }, o));
BR('cmd', 'Captain’s chair (officer of the watch)', 'cmd', 'command');
BR('xo', 'First officer’s chair', 'cmd', 'xo', { kind: 'red', staff: [0, 1, 1], min: [0, 1, 1], note: 'The XO sits beside the captain for the forenoon (1000-1200) on Alpha, and at yellow; at red the XO goes to the CIC and the second officer takes this chair.' });
BR('tac', 'Tactical (TAC·01)', 'tac', 'tac');
BR('helm', 'Flight (FLT·01)', 'flt', 'helm');
BR('ops', 'Operations (OPS·02)', 'ops', 'ops');
BR('sci', 'Science (SCI·03)', 'sci', 'science');
BR('intel', 'Intelligence (INT·04)', 'tac', 'intel');
BR('comms', 'Communications (COM·05)', 'ops', 'comms');
BR('eng', 'Engineering (ENG·06)', 'eng', 'engineering');
BR('env', 'Environment (ENV·07)', 'eng', 'env');
BR('dmg', 'Damage Control (DMG·08)', 'eng', 'damage', { kind: 'red', staff: [0, 0, 1], min: [0, 0, 1] });
BR('wpn', 'Weapons Control (WPN·09)', 'tac', 'weapons');
BR('ew', 'Electronic Warfare (EW·10)', 'tac', 'ew');
BR('table', 'Systems table (master systems display)', 'ops', 'table', { pose: 'stand' });
BR('guard', 'Marine guard (by the lift door)', 'mar', 'guard', { pose: 'stand', min: [1, 1, 2], off: 'mar' });
// combat information center
// the CIC is also the battle bridge (Designer, Dec 1): at red the XO fights the ship from here with a talker (the yeoman)
post('cic', '7-cic', 'CIC watch (the battle bridge at red)', 'tac', { kind: 'watch', pose: 'sit', staff: [3, 0, 0], min: [3, 8, 14], meals: 'brought', off: 'cic' });
post('cic-chief', '7-cic', 'Chief tactical officer’s day', 'tac', { pose: 'stand' });
post('ops-day', '4-aftsens', 'Operations officer’s day (the comms array room)', 'ops', { pose: 'sit' });
// engineering
post('warpcore', '7-eng', 'Main engineering and warp core watch', 'eng', { kind: 'watch', staff: [3, 0, 0], min: [2, 2, 9], off: 'eng' });
post('eps', '4-eps', 'Power (EPS) round', 'eng', { kind: 'watch', round: ['4-eps', '6-eps', '7-eps', '8-eps', '9-eps'], staff: [1, 0, 0], min: [1, 1, 3], off: 'eng' });
post('fusion', '6-fusion', 'Impulse and fusion watch', 'eng', { kind: 'watch', staff: [1, 0, 0], min: [1, 1, 3], off: 'eng' });
post('life', '6-life', 'Life support watch', 'eng', { kind: 'watch', staff: [1, 0, 0], min: [1, 1, 3], off: 'eng' });
post('deflector', '7-defcon', 'Deflector control watch', 'eng', { kind: 'watch', pose: 'sit', staff: [1, 0, 0], min: [1, 1, 3], off: 'eng' });
post('eng-office', '5-eoff-s', 'Engineering offices', 'eng', { pose: 'sit' });
post('dc-day', '3-41', 'Damage control and repair shop', 'eng');
['3-41', '4-DC01', '5-DC02', '6-DC01', '8-DC01'].forEach((r) => post('dc-' + r[0], r, 'Damage-control party, Deck ' + r[0], 'eng', { kind: 'red', min: [0, 1, 3] }));
post('fab', '5-fab', 'Fabrication shop', 'eng');
post('coil', '5-coil', 'Nacelle coil workshop', 'eng');
// medical (a doctor and a nurse always in sickbay)
post('sickbay-dr', '3-01', 'Sickbay: duty doctor', 'med', { kind: 'watch', coverBy: ['Chief medical officer'], staff: [1, 0, 0], min: [1, 1, 4], meals: { A: 'break', B: 'brought', G: 'brought' }, off: 'med' });
post('sickbay-rn', '3-01', 'Sickbay: duty nurse', 'med', { kind: 'watch', coverBy: ['Head nurse'], staff: [1, 0, 0], min: [1, 1, 4], meals: { A: 'break', B: 'brought', G: 'brought' }, off: 'med' });
post('sickbay-day', '3-01', 'Sickbay: the chief medical officer and head nurse', 'med');
post('medlab', '3-02', 'Medical lab', 'med');
post('counsel', '4-svc01', 'Counsellor’s office', 'med', { pose: 'sit' });
post('triage', '3-02', 'Triage (medical lab as the overflow ward)', 'med', { kind: 'red', min: [0, 0, 3] });
post('stretcher', '3-01', 'Stretcher parties (sickbay)', 'med', { kind: 'red', min: [0, 0, 4] });
// sciences
post('carto', '5-carto', 'Stellar cartography and sensor analysis', 'sci', { pose: 'sit', min: [0, 0, 2] });
post('labs', '5-lab12', 'Science labs 1 and 2', 'sci');
post('lab3', '5-lab3', 'Science lab 3', 'sci');
post('arbor', '4-arbor', 'Arboretum', 'sci');
post('hydro', '6-hydro', 'Hydroponics', 'sci');
post('lsens', '6-lsens', 'Lower sensor array room', 'sci', { kind: 'red', pose: 'sit', min: [0, 0, 3] });
// operations
post('tport', '6-tport', 'Transporter room: duty operator', 'ops', { kind: 'watch', coverBy: ['Transporter chief', 'Computer core technician'], staff: [1, 0, 0], min: [1, 1, 1], off: 'ops' });
post('tport-chief', '6-tport', 'Transporter chief’s day', 'ops');
post('tport1', '4-tport1', 'Transporter room 1', 'ops', { kind: 'red', min: [0, 0, 2] });
post('core-watch', '4-coretech', 'Computer core watch (and the operations rover)', 'ops', { kind: 'watch', watches: 'BG', staff: [1, 0, 0], off: 'ops', pose: 'sit' });
post('sensors', '4-aftsens', 'Aft sensors and the comms array room', 'ops', { pose: 'sit', min: [0, 0, 3] });
// tactical and security
post('torp', '5-torp', 'Forward torpedo room', 'tac', { min: [0, 0, 2] });
post('mag', '5-mag', 'Torpedo magazine', 'tac', { min: [0, 0, 2] });
post('phaser', '8-phaser', 'Ventral phaser array', 'tac', { min: [0, 0, 3] });
post('sec-office', '5-security', 'Security office: duty officer', 'tac', { kind: 'watch', pose: 'sit', staff: [1, 0, 0], min: [1, 2, 3], off: 'sec' });
post('sec-patrol', '5-security', 'Security patrol (a beat through Decks 3 to 6)', 'tac', { kind: 'watch', round: ['3-41', '4-DC01', '5-security', '6-DC01'], staff: [1, 0, 0], off: 'sec', note: 'A patrol, not a post to hold: it pauses while the patrol covers the office or eats.' });
post('sec-chief', '5-security', 'Chief of security’s day', 'tac', { pose: 'sit' });
post('brig', '9-brig', 'Brig and security processing', 'tac', { kind: 'red', min: [0, 0, 2] });
// flight and flight maintenance
post('launch', '6-launch', 'Hangar launch control', 'flt', { kind: 'watch', pose: 'sit', staff: [1, 0, 0], min: [1, 1, 3], off: 'flt' });
post('flt-chief', '6-launch', 'Chief flight officer’s day', 'flt', { pose: 'sit' });
post('ready', '6-ord', 'Pilots’ ready room (training, briefings, simulators)', 'flt', { pose: 'sit', min: [0, 0, 7] });
post('bay-booth', '7-bay', 'Shuttlebay flight booth: duty shuttle pilot', 'flt', { kind: 'watch', staff: [1, 0, 0], off: 'flt', pose: 'sit' });
post('fmaint', '6-fmaint', 'Fighter maintenance bay', 'fmx');
post('hangar', '6-hangar', 'Fighter hangar: launch crews', 'fmx', { kind: 'red', min: [0, 0, 5] });
post('bay-deck', '8-bay', 'Shuttlebay deck', 'fmx', { min: [0, 0, 3] });
post('smaint', '9-smaint', 'Shuttle maintenance', 'fmx');
// ship's services (the galley, mess and coffee bar keep the galley's early watches)
post('galley', '4-galley', 'Galley: duty cook', 'svc', { kind: 'watch', staff: [1, 0, 0], min: [1, 0, 0], meals: 'post', off: 'galley' });
post('chef', '4-galley', 'Chef', 'svc');
post('mess', '4-mess', 'Mess hall: duty steward', 'svc', { kind: 'watch', staff: [1, 0, 0], min: [1, 0, 0], meals: 'post', off: 'galley' });
post('coffee', '4-shop01', 'Coffee bar (0600-2200)', 'svc', { kind: 'watch', watches: 'AB', staff: [1, 0, 0], min: [1, 0, 0], meals: 'post', off: 'galley' });
[['exchange', '4-shop02', 'Ship’s exchange'], ['barber', '4-shop03', 'Barber and salon'], ['tailor', '4-shop04', 'Tailor and uniform shop'], ['postoff', '4-shop05', 'Post office'],
  ['hobby', '4-shop06', 'Hobby supplies and florist'], ['library', '4-library', 'Library'],
  ['qm', '5-qm', 'Quartermaster'], ['supply', '5-supply', 'Supply stores'], ['office', '4-svc02', 'Crew services: the ship’s office']].forEach(([id, r, n]) => post(id, r, n, 'svc'));
// marines
post('armory', '5-armory', 'Marines’ armory: guard', 'mar', { kind: 'watch', staff: [1, 0, 0], min: [1, 1, 8], off: 'mar' });
post('armory-relief', '5-armory', 'Marines’ armory: night sentry (relief and rounds)', 'mar', { kind: 'watch', watches: 'BG', staff: [1, 0, 0], off: 'mar' });
post('mardet', '5-mardet', 'Marine detachment office', 'mar', { pose: 'sit' });
post('mar-train', '5-ready', 'Marines’ training (ready room, range, gym, the sports hall)', 'mar');
post('aid', '5-aid', 'Marines’ aid station', 'mar', { min: [0, 0, 1] });
post('assault', '5-assault', 'Assault transporter', 'mar', { kind: 'red', min: [0, 0, 10] });
const POST = Object.fromEntries(P.map((p) => [p.id, p]));
// handover jitter: bridge stations change over one by one across about ten minutes, the officer of the watch last
P.forEach((p) => { const r = mulberry(SEED + [...p.id].reduce((a, c) => a * 31 + c.charCodeAt(0) | 0, 7))(); p.jit = p.id === 'bridge-cmd' ? 10 : p.room === '1-bridge' ? Math.floor(r * 9) : Math.floor(r * 7); }); // per post, so adding a post moves no one else's

// ---------- the roster (who does what): [rank/watch, ...] per group ----------
// opt: battle (post id, or one per member), yellow (post id or list; omitted = stays on schedule), fixed (battle station
// holds even on watch: the captain, the XO, the second officer), rover (last member of each watch covers the department's
// breaks), calls (scheduled extra duty)
const GROUPS = [];
const R = (dept, job, postId, members, opt = {}) => { if (!POST[postId]) throw new Error('no post ' + postId); GROUPS.push({ dept, job, post: postId, members, opt }); };
// command (5)
R('cmd', 'Commanding officer', 'bridge-cmd', ['CAPT/A'], { battle: 'bridge-cmd', yellow: 'bridge-cmd', fixed: 1 });
R('cmd', 'First officer (XO)', 'bridge-cmd', ['CDR/B'], { battle: 'cic', yellow: 'bridge-xo', fixed: 1, calls: [{ post: 'bridge-xo', at: [10, 12] }] });
R('cmd', 'Second officer', 'bridge-cmd', ['LCDR/G'], { battle: 'bridge-xo', fixed: 1 }); // at red: beside the captain, in the XO's chair
R('cmd', 'Captain’s yeoman', 'office', ['PO1/D'], { battle: 'cic' }); // the XO's talker in the CIC
R('cmd', 'Ship’s clerk', 'office', ['PO2/D'], { battle: 'dc-4' });
// flight (17)
R('flt', 'Chief flight officer', 'flt-chief', ['LCDR/D'], { battle: 'launch' });
R('flt', 'Helm officer', 'bridge-helm', ['LT/B', 'LTJG/A', 'ENS/G'], { battle: 'bay-booth' });
R('flt', 'Commander, air group (CAG)', 'ready', ['LCDR/D'], { battle: 'ready' });
R('flt', 'Fighter pilot', 'ready', ['LT/D', 'LT/D', 'LTJG/D', 'LTJG/D', 'ENS/D', 'ENS/D'], { battle: 'ready' });
R('flt', 'Shuttle pilot', 'bay-booth', ['LTJG/A', 'CPO/B', 'PO1/G'], { battle: 'bay-booth' });
R('flt', 'Hangar launch controller', 'launch', ['PO1/A', 'PO2/B', 'PO2/G'], { battle: 'launch' });
// flight maintenance (9)
R('fmx', 'Fighter maintenance and ordnance', 'fmaint', ['CPO/D', 'PO1/D', 'PO2/D', 'PO3/D', 'CN/D'], { battle: 'hangar' });
R('fmx', 'Shuttlebay deck crew', 'bay-deck', ['PO2/D', 'CN/D'], { battle: 'bay-deck' });
R('fmx', 'Shuttle maintenance', 'smaint', ['PO1/D', 'PO3/D'], { battle: 'bay-deck' });
// operations (18)
R('ops', 'Operations officer', 'ops-day', ['LCDR/D'], { battle: 'sensors' });
R('ops', 'Operations watch officer', 'bridge-ops', ['LT/A', 'LTJG/B', 'ENS/G'], { battle: 'tport1' });
R('ops', 'Communications', 'bridge-comms', ['PO1/A', 'PO1/B', 'PO2/G'], { battle: 'sensors' });
R('ops', 'Systems table', 'bridge-table', ['CPO/A', 'PO1/B', 'PO2/G'], { battle: 'dc-3' });
R('ops', 'Transporter chief', 'tport-chief', ['CPO/D'], { battle: 'assault' });
R('ops', 'Transporter operator', 'tport', ['PO2/A', 'PO2/B', 'PO3/G'], { battle: 'tport1' });
R('ops', 'Computer core technician', 'core-watch', ['PO1/B', 'PO3/G'], { battle: 'core-watch' });
R('ops', 'Sensor technician', 'sensors', ['PO2/D', 'CN/D'], { battle: 'sensors' });
// tactical and security (35)
R('tac', 'Chief tactical officer', 'cic-chief', ['LCDR/D'], { battle: 'cic', yellow: 'cic' });
R('tac', 'Tactical officer', 'bridge-tac', ['LT/A', 'LTJG/B', 'ENS/G'], { battle: 'torp' });
R('tac', 'Weapons control', 'bridge-wpn', ['CPO/A', 'LTJG/B', 'PO1/G'], { battle: 'phaser' });
R('tac', 'Electronic warfare', 'bridge-ew', ['PO1/A', 'PO1/B', 'PO2/G'], { battle: 'sensors' });
R('tac', 'Intelligence', 'bridge-intel', ['LT/A', 'ENS/B', 'PO1/G'], { battle: 'cic' });
R('tac', 'CIC watch', 'cic', ['LTJG/A', 'PO1/A', 'PO2/A', 'ENS/B', 'PO1/B', 'PO3/B', 'ENS/G', 'PO2/G', 'CN/G'], { battle: 'cic', yellow: ['cic', 'cic', null, 'cic', 'cic', null, 'cic', 'cic', null] });
R('tac', 'Torpedo room', 'torp', ['CPO/D', 'PO3/D'], { battle: 'torp' });
R('tac', 'Torpedo magazine', 'mag', ['PO2/D', 'CN/D'], { battle: 'mag' });
R('tac', 'Phaser technician', 'phaser', ['PO2/D', 'PO3/D'], { battle: 'phaser' });
R('tac', 'Chief of security', 'sec-chief', ['LT/D'], { battle: 'sec-office', yellow: 'sec-office' });
R('tac', 'Security officer', 'sec-office', ['PO1/A', 'PO2/B', 'PO3/G'], { battle: 'sec-office', yellow: 'sec-office' });
R('tac', 'Security officer (patrol)', 'sec-patrol', ['PO2/A', 'CN/B', 'PO3/G'], { battle: 'brig', yellow: 'sec-office' });
// engineering (37)
R('eng', 'Chief engineer', 'eng-office', ['LCDR/D'], { battle: 'warpcore', yellow: 'warpcore' });
R('eng', 'Assistant chief engineer', 'eng-office', ['LT/D'], { battle: 'bridge-dmg', fixed: 1 });
R('eng', 'Bridge engineering', 'bridge-eng', ['LTJG/A', 'ENS/B', 'CPO/G'], { battle: 'warpcore' });
R('eng', 'Bridge environment', 'bridge-env', ['PO1/A', 'PO1/B', 'PO2/G'], { battle: 'life' });
R('eng', 'Warp core watch', 'warpcore', ['LTJG/A', 'PO1/A', 'PO2/A', 'ENS/B', 'PO1/B', 'PO3/B', 'CPO/G', 'PO2/G', 'CN/G'], { battle: 'warpcore', rover: 1 });
R('eng', 'Power (EPS) technician', 'eps', ['PO2/A', 'PO3/B', 'CN/G'], { battle: 'eps' });
R('eng', 'Impulse and fusion', 'fusion', ['PO1/A', 'PO2/B', 'PO3/G'], { battle: 'fusion' });
R('eng', 'Life support and reclamation', 'life', ['PO1/A', 'PO2/B', 'CN/G'], { battle: 'life' });
R('eng', 'Deflector control', 'deflector', ['PO1/A', 'PO2/B', 'PO3/G'], { battle: 'deflector' });
R('eng', 'Damage control and repair', 'dc-day', ['CPO/D', 'PO1/D', 'PO2/D', 'PO3/D', 'CN/D'], { battle: ['dc-3', 'dc-4', 'dc-5', 'dc-6', 'dc-8'], yellow: ['dc-3', 'dc-4', 'dc-5', 'dc-6', 'dc-8'] });
R('eng', 'Fabrication', 'fab', ['PO1/D', 'CN/D'], { battle: ['dc-5', 'dc-6'] });
R('eng', 'Nacelle workshop', 'coil', ['PO2/D'], { battle: 'dc-8' });
// medical (11)
R('med', 'Chief medical officer', 'sickbay-day', ['LCDR/D'], { battle: 'sickbay-dr', yellow: 'sickbay-dr' });
R('med', 'Doctor', 'sickbay-dr', ['LT/A', 'LT/B', 'LTJG/G'], { battle: 'sickbay-dr' });
R('med', 'Head nurse', 'sickbay-day', ['LTJG/D'], { battle: 'sickbay-rn' });
R('med', 'Nurse', 'sickbay-rn', ['ENS/A', 'CPO/B', 'PO1/G'], { battle: 'sickbay-rn' });
R('med', 'Medical lab technician', 'medlab', ['PO2/D', 'PO3/D'], { battle: 'triage' });
R('med', 'Counsellor', 'counsel', ['LT/D'], { battle: 'triage' });
// sciences (11)
R('sci', 'Chief science officer', 'carto', ['LCDR/D'], { battle: 'carto' });
R('sci', 'Science officer', 'bridge-sci', ['LT/A', 'LTJG/B', 'ENS/G'], { battle: 'lsens' });
R('sci', 'Stellar cartography', 'carto', ['ENS/D', 'PO1/D'], { battle: 'carto' });
R('sci', 'Lab scientist', 'labs', ['LTJG/D', 'ENS/D'], { battle: 'lsens' });
R('sci', 'Lab scientist', 'lab3', ['PO2/D'], { battle: 'lsens' });
R('sci', 'Botanist (arboretum)', 'arbor', ['PO1/D'], { battle: 'dc-4' });
R('sci', 'Botanist (hydroponics)', 'hydro', ['PO3/D'], { battle: 'dc-6' });
// ship's services (21): at red the repair and stretcher parties
R('svc', 'Quartermaster', 'qm', ['MCPO/D'], { battle: 'dc-5' });
R('svc', 'Stores and supply', 'supply', ['PO2/D', 'CN/D'], { battle: ['dc-5', 'dc-6'] });
R('svc', 'Chef', 'chef', ['CPO/D'], { battle: 'stretcher' });
R('svc', 'Cook', 'galley', ['PO2/A', 'CN/A', 'PO3/B', 'CN/G'], { battle: ['dc-4', 'stretcher', 'stretcher', 'dc-4'] });
R('svc', 'Mess steward', 'mess', ['PO3/A', 'CN/B', 'CN/G'], { battle: ['stretcher', 'dc-4', 'stretcher'] });
R('svc', 'Coffee bar', 'coffee', ['PO3/A', 'CN/B'], { battle: ['dc-4', 'triage'] });
R('svc', 'Ship’s exchange', 'exchange', ['PO2/D'], { battle: 'dc-8' });
R('svc', 'Barber', 'barber', ['PO3/D'], { battle: 'stretcher' });
R('svc', 'Tailor', 'tailor', ['PO2/D'], { battle: 'dc-5' });
R('svc', 'Post office and mail', 'postoff', ['PO3/D'], { battle: 'dc-5' });
R('svc', 'Hobby supplies and florist', 'hobby', ['CN/D'], { battle: 'stretcher' });
// the night stewards (Designer, Dec 1): laundry and housekeeping move to Beta and Gamma as a second mess steward, so one can
// carry food up to the bridge, the CIC and sickbay while the other keeps the mess; they do the laundry and linen in the
// quiet hours (their errands). Keyed by their old jobs, so they keep their names and faces.
R('svc', 'Night steward (and the laundry)', 'mess', ['PO3/B'], { battle: 'dc-5', key: 'Laundry' });
R('svc', 'Night steward (and housekeeping)', 'mess', ['CN/G'], { battle: 'dc-3', key: 'Housekeeping' });
R('svc', 'Librarian and recreation coordinator', 'library', ['PO1/D'], { battle: 'triage' });
// marines (36)
R('mar', 'Platoon commander', 'mardet', ['MLT/D'], { battle: 'assault', yellow: 'mardet' });
R('mar', 'Platoon sergeant', 'mardet', ['GYSGT/D'], { battle: 'armory', yellow: 'armory' });
R('mar', 'Squad leader', 'mar-train', ['SGT/D', 'SGT/D', 'SGT/D'], { battle: ['armory', 'assault', 'assault'] });
R('mar', 'Senior medic', 'aid', ['CPL/D'], { battle: 'aid' });
// one guard on the bridge, two at red (Designer, Dec 1): the on-watch guard stays and the red-alert guard (a day marine below)
// joins them; the off-watch guards go to the armory
R('mar', 'Bridge guard', 'bridge-guard', ['CPL/A', 'CPL/B', 'LCPL/G'], { battle: 'armory' });
R('mar', 'Armory guard', 'armory', ['CPL/A', 'LCPL/B', 'LCPL/G'], { battle: 'armory' });
R('mar', 'Armory sentry', 'armory-relief', ['PVT/B', 'PVT/G'], { battle: 'armory' });
R('mar', 'Marine (the bridge’s second guard at red)', 'mar-train', ['CPL/D'], { battle: 'bridge-guard' });
R('mar', 'Marine', 'mar-train', ['CPL/D', 'CPL/D', 'LCPL/D', 'LCPL/D', 'LCPL/D', 'LCPL/D', 'LCPL/D', 'LCPL/D', 'LCPL/D',
  'PVT/D', 'PVT/D', 'PVT/D', 'PVT/D', 'PVT/D', 'PVT/D', 'PVT/D', 'PVT/D', 'PVT/D', 'PVT/D', 'PVT/D', 'PVT/D'], { battle: (i) => (i % 2 ? 'assault' : 'armory') });

// ---------- names: diverse, from all over Earth (seeded; no duplicates, no famous names) ----------
const REGIONS = [
  // [weight, given (f), given (m), family]
  [3, 'Adaeze Chiamaka Ifeoma Ngozi Yetunde Folake Amara Ebele Oluchi Temitope', 'Chinedu Emeka Obinna Tunde Babatunde Kelechi Ikenna Segun Uchenna Femi', 'Okafor Adeyemi Nwosu Eze Okonkwo Balogun Ogunleye Nnamdi Adebayo Chukwu Afolabi Onyeka Ilori Ugwu Bakare'],
  [2, 'Abena Akosua Efua Ama Esi Adwoa Afia', 'Kwame Kofi Kwabena Yaw Kojo Kwaku Kwesi', 'Mensah Owusu Boateng Asante Darko Ofori Appiah Agyeman Osei Amponsah'],
  [2, 'Wanjiru Achieng Njeri Nyokabi Atieno Zawadi Halima', 'Kamau Otieno Mwangi Baraka Juma Kipchoge Omondi', 'Kariuki Odhiambo Wekesa Mutua Njoroge Chebet Kiprono Wambua Oduya'],
  [1, 'Selam Tigist Hiwot Meron Bethlehem', 'Dawit Yonas Tesfaye Abebe Henok', 'Bekele Tadesse Haile Gebre Wolde Alemu Desta'],
  [1, 'Thandiwe Nomvula Lerato Naledi Zanele', 'Sipho Thabo Mandla Bongani Lwazi', 'Dlamini Nkosi Mokoena Ndlovu Khumalo Mahlangu Zulu'],
  [4, 'Priya Ananya Kavya Meera Lakshmi Deepa Shreya Nandini Aditi Ishita', 'Arjun Rohan Vikram Aditya Sanjay Karthik Rahul Siddharth Nikhil Pranav', 'Sharma Iyer Reddy Nair Patel Menon Gupta Rao Krishnan Desai Kulkarni Banerjee Mehta Pillai Chatterjee'],
  [1, 'Ayesha Sana Zainab Hira Mahnoor', 'Imran Bilal Usman Faisal Hamza', 'Qureshi Siddiqui Malik Chaudhry Mirza Hussain'],
  [1, 'Farzana Nusrat Tahmina Rumana', 'Rafiq Tanvir Arif Shahid', 'Rahman Hossain Chowdhury Islam Ahmed Sarkar'],
  [4, 'Mei Xiu Ying Jing Hui Lan Yan Fang Ling Qing', 'Wei Jun Hao Lei Ming Jian Tao Bo Cheng Yong', 'Wang Li Zhang Liu Chen Yang Huang Zhao Wu Zhou Xu Sun Ma Zhu Hu Guo Lin He Gao Luo'],
  [2, 'Yui Haruka Aoi Sakura Misaki Rin Nanami Ayaka', 'Haruto Ren Kaito Sota Yuto Daiki Takumi Riku', 'Takahashi Tanaka Watanabe Ito Yamamoto Nakamura Kobayashi Kato Yoshida Yamada Matsumoto Inoue Kimura Shimizu'],
  [2, 'Seo-yeon Ji-woo Min-seo Ha-eun Soo-ah Ye-jin', 'Min-jun Seo-jun Do-yun Ji-ho Hyun-woo Jae-won', 'Park Choi Jung Kang Cho Yoon Jang Lim Han Shin Oh Seo'],
  [2, 'Linh Mai Thao Huong Anh Ngoc', 'Minh Duc Tuan Quang Huy Long', 'Nguyen Tran Le Pham Hoang Vu Dang Bui Do Ngo'],
  [2, 'Maricel Jasmine Kristine Angelica Rowena Liza', 'Rodel Jomar Paolo Rommel Arnel Jericho', 'Santos Reyes Cruz Bautista Ocampo Mendoza Villanueva Aquino Dizon Manalo'],
  [2, 'Siti Dewi Putri Ayu Ratna Intan', 'Budi Agus Rizky Adi Hendra Bayu', 'Wijaya Santoso Hidayat Saputra Kusuma Pratama Setiawan Nugroho'],
  [1, 'Siriporn Kanya Ploy Nattaya', 'Somchai Anan Krit Thanawat', 'Srisai Chaiyaporn Wongsakul Boonmee Kittisak'],
  [2, 'Leila Yasmin Noor Rania Mariam Salma Huda', 'Omar Karim Tariq Youssef Samir Khalid Nabil', 'Haddad Khoury Mansour Nasser Saleh Hamdan Aziz Farouk Rahimi Kassem'],
  [1, 'Shirin Parisa Nasrin Golnar', 'Dariush Kian Babak Arash', 'Tehrani Hosseini Karimi Ahmadi Moradi Rostami'],
  [1, 'Elif Zeynep Ayse Defne Ece', 'Emre Burak Kerem Mert Can', 'Yilmaz Kaya Demir Celik Sahin Ozturk Aydin'],
  [1, 'Noa Tamar Yael Shira', 'Eitan Ariel Noam Yonatan', 'Levi Mizrahi Peretz Avraham Friedman Shapiro'],
  [3, 'Sofia Lucia Valentina Camila Isabel Paula Daniela Mariana Ximena Gabriela', 'Mateo Santiago Diego Javier Alejandro Andres Rafael Tomas Emilio Ignacio', 'Garcia Hernandez Ramirez Morales Castillo Vargas Herrera Medina Rojas Guzman Navarro Salazar Ortega Delgado Cabrera Fuentes Espinoza Acosta Paredes Ibarra'],
  [2, 'Ana Beatriz Larissa Juliana Leticia Fernanda Raquel', 'Joao Pedro Thiago Rafael Lucas Gustavo Caio Bruno', 'Silva Oliveira Souza Costa Ferreira Almeida Carvalho Ribeiro Barbosa Rocha Teixeira'],
  [1, 'Aiyana Winona Tala Halona', 'Takoda Ahanu Kele Elan', 'Yazzie Begay Tsosie Whitehorse Runningwater Redcloud'],
  [3, 'Emily Hannah Grace Megan Laura Claire Rachel Sarah Katherine Erin Abigail Molly', 'Daniel Ryan Matthew Owen Nathan Caleb Ethan Liam Connor Patrick Aaron Gavin', 'Walker Bennett Hayes Brooks Foster Murphy Sullivan Carter Fletcher Hughes Morgan Quinn Gallagher Doyle Whitfield Harper Kowalczyk Lindqvist Novak Brennan'],
  [2, 'Chloe Amelia Isla Freya Ruby Imogen', 'Oliver Harry Alfie Callum Fraser Rhys', 'Davies Evans Thomas Robertson MacLeod Campbell Price Ellison Pritchard Tennant'],
  [2, 'Camille Manon Juliette Elodie Margaux', 'Antoine Julien Mathieu Hugo Bastien', 'Moreau Lefebvre Girard Bonnet Mercier Fontaine Rousseau Lambert'],
  [2, 'Lena Johanna Katharina Anja Mareike', 'Felix Jonas Lukas Tobias Florian', 'Becker Schulz Hoffmann Wagner Fischer Braun Krause Vogel Zimmermann'],
  [1, 'Giulia Chiara Francesca Elena Martina', 'Marco Luca Matteo Davide Stefano', 'Rossi Esposito Bianchi Romano Colombo Ricci Marino Greco'],
  [1, 'Ingrid Astrid Sigrid Linnea Maja', 'Erik Anders Magnus Oskar Henrik', 'Johansson Andersen Lindberg Halvorsen Nyberg Eriksen Berg'],
  [2, 'Katarzyna Agnieszka Olena Natalia Irina Milena Daria', 'Piotr Tomasz Dmitri Mikhail Andrei Pavel Bogdan', 'Nowak Kovalenko Bondarenko Shevchenko Horvat Popescu Kovac Tkachenko Melnyk Babic Lysenko'],
  [1, 'Eleni Maria Despina Katerina', 'Nikos Giorgos Yannis Kostas', 'Papadopoulos Georgiou Dimitriou Konstantinou Nikolaidis'],
  [1, 'Aroha Mere Kiri Hine Leilani Malia', 'Tane Wiremu Rangi Sione Keoni Manu', 'Ngata Parata Tuhoe Fifita Kealoha Tupou Matagi'],
  [1, 'Aigerim Dana Madina Gulnara', 'Nurlan Timur Aidos Bekzat', 'Seitkali Zhaksybek Tokhtar Nurmagambet Omarkhan'],
  [1, 'Tsetseg Oyuunaa Saruul', 'Batbayar Temuulen Erdene', 'Bold Ganbaatar Tsogt Enkhbayar'],
].map(([w, f, m, s]) => ({ w, f: f.split(' '), m: m.split(' '), s: s.split(' ') }));
// (family names that change with gender, like -ov / -ova, are left out so none comes out mismatched)
// surnames too close to famous starship crews, and a few famous full names, are never used
const BLOCK_FAMILY = new Set('Kirk Picard Riker Worf Troi Crusher Yar Sisko Janeway Chakotay Paris Kim Torres Tuvok Archer Tucker Reed Mayweather Sato Sulu Uhura Chekov Scott McCoy Spock Pike Rand Chapel OBrien Bashir Dax Kira Odo Barclay Ogawa Shelby Burnham Saru Tilly Stamets Culber Detmer Owosekun Boimler Tendi Rutherford Freeman Ransom Mercer Kowalski Garrett'.split(' '));
const BLOCK_FULL = new Set(['Kofi Annan', 'Daniel Ryan', 'Harry Davies', 'Mei Wang', 'Liam Murphy', 'Emily Carter', 'Sarah Walker', 'Rafael Silva', 'Marco Rossi', 'Lukas Fischer', 'Thomas Thomas', 'Sanjay Gupta', 'Rahul Sharma', 'Imran Malik', 'Erik Johansson', 'Oliver Harry']);
const usedNames = new Set(), usedFamily = new Map();
Object.values(KEEP).forEach((k) => { usedNames.add(k.given + ' ' + k.family); usedFamily.set(k.family, (usedFamily.get(k.family) || 0) + 1); });
function makeName() {
  const tot = REGIONS.reduce((a, r) => a + r.w, 0);
  for (let tries = 0; tries < 500; tries++) {
    let x = rName() * tot, R0 = REGIONS[0]; for (const r of REGIONS) { x -= r.w; if (x < 0) { R0 = r; break; } }
    const sex = rName() < 0.5 ? 'f' : 'm', given = pick(R0[sex]), fam = pick(R0.s), full = given + ' ' + fam;
    if (BLOCK_FAMILY.has(fam.replace(/[^A-Za-z]/g, '')) || BLOCK_FULL.has(full) || usedNames.has(full) || given === fam) continue;
    if ((usedFamily.get(fam) || 0) >= 2) continue; // a family name at most twice aboard
    usedNames.add(full); usedFamily.set(fam, (usedFamily.get(fam) || 0) + 1);
    return { given, family: fam, sex };
  }
  throw new Error('names ran out');
}

// ---------- people ----------
const people = [], slotN = {}, kept = {};
GROUPS.forEach((g) => {
  const byWatch = {};
  g.members.forEach((m, i) => {
    const slot = g.dept + '/' + (g.opt.key || g.job), key = slot + '/' + (slotN[slot] = (slotN[slot] || 0) + 1);
    const nm = KEEP[key] || Object.assign(makeName(), { skin: Math.floor(rLook() * 6), hair: Math.floor(rLook() * 7) }); kept[key] = nm;
    const [rank, watch] = m.split('/'), R0 = RANKS[rank], p = POST[g.post];
    const opt = (v) => (typeof v === 'function' ? v(i) : Array.isArray(v) ? v[i] : v);
    const person = { id: '', name: nm.given + ' ' + nm.family, given: nm.given, family: nm.family, sex: nm.sex, rank, title: R0[0] + ' ' + nm.family,
      short: R0[1] + ' ' + nm.family, tier: R0[2], dept: g.dept, job: g.job, post: g.post, watch,
      off: (p.kind === 'watch' || p.room === '1-bridge') ? OFFSETS[p.off] : 0, battle: opt(g.opt.battle) || g.post, yellow: opt(g.opt.yellow) || null,
      fixed: g.opt.fixed ? 1 : 0, rover: 0, quarters: '', interests: nm.interests ? nm.interests.slice() : [], skin: nm.skin, hair: nm.hair, key };
    if (g.opt.calls) person.calls = g.opt.calls;
    (byWatch[watch] = byWatch[watch] || []).push(person);
    people.push(person);
  });
  if (g.opt.rover) Object.values(byWatch).forEach((l) => { l[l.length - 1].rover = 1; });
});
// ids in roster order: department heads first within each department (the order above already is)
people.forEach((p, i) => { p.id = 'C' + String(i + 1).padStart(3, '0'); });
const BY = Object.fromEntries(people.map((p) => [p.id, p]));
const sleepKey = (p) => (p.watch === 'D' ? 'A' : p.watch) + (p.off <= -90 ? 'e' : '');

// ---------- interests (2-3 each), weighted by who they are ----------
const INTEREST = {
  gym: { n: 'gym', v: ['4-gym', '5-gym2'] }, sports: { n: 'sports hall', v: ['4-sports', '5-sports'] }, pool: { n: 'pool and sauna', v: ['4-pool', '4-sauna'] },
  library: { n: 'library', v: ['4-library'] }, holo: { n: 'holo-simulators', v: ['4-holo1', '4-holo2', '4-holo3', '4-holo4'] }, games: { n: 'games room', v: ['4-rec01'] },
  music: { n: 'music room', v: ['4-rec02'] }, crafts: { n: 'crafts', v: ['4-rec03'] }, quietbar: { n: 'the quiet bar', v: ['4-rec04'] }, coffee: { n: 'coffee bar', v: ['4-shop01'] },
  arbor: { n: 'arboretum', v: ['4-arbor'] }, chapel: { n: 'chapel', v: ['4-chapel'] }, theatre: { n: 'theatre', v: ['4-theatre'] }, lounge: { n: 'crew lounge', v: ['4-lounge'] },
  dayroom: { n: 'crew day room', v: ['5-day'] }, friends: { n: 'a friend’s cabin', v: [] }, home: { n: 'own quarters', v: [] },
  range: { n: 'firing range', v: ['5-range'] }, margym: { n: 'marines’ gym', v: ['5-margym'] }, officers: { n: 'wardroom and observation lounge', v: ['2-ward', '2-obs'] },
};
const IW = { gym: 6, sports: 4, pool: 4, library: 4, holo: 5, games: 4, music: 3, crafts: 3, quietbar: 3, coffee: 5, arbor: 4, chapel: 2, theatre: 3, lounge: 5, dayroom: 3, friends: 4, home: 3 };
people.forEach((p) => {
  if (p.interests.length) return; // kept from tools/roster_people.json
  const w = Object.assign({}, IW);
  if (p.dept === 'mar') Object.assign(w, { margym: 12, range: 9, dayroom: 9, gym: 2, library: 1, crafts: 1, music: 1, chapel: 1 });
  if (p.dept === 'tac' && /Security/.test(p.job)) w.range = 4;
  if (p.tier === 'o' && p.dept !== 'mar') Object.assign(w, { officers: 8, dayroom: 0.5 });
  if (p.tier === 'e') Object.assign(w, { dayroom: 6, games: 6 });
  const out = [], k = 2 + (rInt() < 0.5 ? 1 : 0);
  while (out.length < k) { const keys = Object.keys(w).filter((x) => !out.includes(x) && w[x] > 0), tot = keys.reduce((a, x) => a + w[x], 0); let x = rInt() * tot;
    for (const q of keys) { x -= w[q]; if (x < 0) { out.push(q); break; } } }
  p.interests = out; kept[p.key].interests = out.slice();
});

// ---------- quarters ----------
// Captain and XO: Deck 2. The two Deck 2 senior officers' cabins: the second officer and the chief engineer. Officers:
// Deck 3 singles to the most senior; junior officers (Lt (jg), Ensign) who share a department and a watch double up in
// Deck 3's two-berth officers' rooms, then its four two-berth "crew quarters". Chiefs, PO1s and PO2s: Deck 4's two-berth
// cabins (engineering people in the engineering cabins aft first). PO3s and crewmen: Deck 5 quads. Marines: their own
// rooms. Roommates share a department and a watch; guest suites stay empty; spare berths scattered.
const BERTH = {}; Object.entries(ROOMS).forEach(([id, r]) => { if (r.b && r.type !== 'guest') BERTH[id] = { cap: r.b, who: [] }; });
const put = (room, p) => { const B = BERTH[room]; if (!B) throw new Error('no berths in ' + room); if (B.who.length >= B.cap) throw new Error(room + ' full'); B.who.push(p.id); p.quarters = room; };
const seniority = (a, b) => RANKS[a.rank][3] - RANKS[b.rank][3] || (/Chief|Commanding|First|Second|officer$/.test(b.job) ? 1 : 0) - (/Chief|Commanding|First|Second|officer$/.test(a.job) ? 1 : 0);
const find = (pred) => people.find(pred);
put('2-capt', find((p) => p.rank === 'CAPT')); put('2-xo', find((p) => p.rank === 'CDR'));
put('2-sen1', find((p) => p.job === 'Second officer')); put('2-sen2', find((p) => p.job === 'Chief engineer'));
const rooms = (pre, cap) => Object.keys(BERTH).filter((id) => id.startsWith(pre) && BERTH[id].cap === cap).sort();
// spread k groups over a row of rooms so the spare ones are scattered, not one empty corridor
const spread = (list, k) => { const out = []; for (let i = 0; i < k; i++) out.push(list[Math.min(list.length - 1, Math.floor((i + 0.5) * list.length / k))]); return [...new Set(out)].length === k ? out : list.slice(0, k); };
// pair people who share a department and sleep group; returns [pairs, leftovers]
function pairUp(list) {
  const groups = {}; list.forEach((p) => { const k = p.dept + '|' + sleepKey(p); (groups[k] = groups[k] || []).push(p); });
  const pairs = [], left = []; Object.values(groups).forEach((g) => { for (let i = 0; i + 1 < g.length; i += 2) pairs.push([g[i], g[i + 1]]); if (g.length % 2) left.push(g[g.length - 1]); });
  return [pairs, left];
}
{ // officers (not the marines' lieutenant)
  const off = people.filter((p) => p.tier === 'o' && p.dept !== 'mar' && !p.quarters).sort(seniority);
  const junior = off.filter((p) => p.rank === 'ENS' || p.rank === 'LTJG'), doubles = rooms('3-', 2);
  let [pairs] = pairUp(junior); pairs = pairs.slice(0, doubles.length);
  const paired = new Set(pairs.flat().map((p) => p.id)), singles = rooms('3-', 1), solo = off.filter((p) => !paired.has(p.id));
  if (solo.length > singles.length) throw new Error(`officers: ${solo.length} need singles, ${singles.length} on Deck 3`);
  spread(singles, solo.length).forEach((r, i) => put(r, solo[i]));
  // the officers' doubles first (3-08 ...), then the four crew-quarters rooms aft
  doubles.slice(0, pairs.length).forEach((r, i) => pairs[i].forEach((p) => put(r, p)));
}
{ // chiefs and petty officers 1st and 2nd class: Deck 4 (pairs first; a PO2 without a roommate goes to the quads when
  // the cabins run out)
  const po = people.filter((p) => p.dept !== 'mar' && !p.quarters && (p.tier === 'c' || p.rank === 'PO1' || p.rank === 'PO2'));
  const engC = rooms('4-C', 2).filter((id) => ROOMS[id].n.startsWith('Engineering')), engS = rooms('4-C', 1), crewC = rooms('4-C', 2).filter((id) => !ROOMS[id].n.startsWith('Engineering'));
  const units = (list) => { const [pairs, left] = pairUp(list); return pairs.concat(left.sort((a, b) => RANKS[a.rank][3] - RANKS[b.rank][3]).map((p) => [p])); };
  const place = (us, cabins) => { const n = Math.min(us.length, cabins.length), use = spread(cabins, n); us.slice(0, n).forEach((u, i) => u.forEach((p) => put(use[i], p))); return us.slice(n); };
  // engineering: its pairs in the engineering cabins aft, its singles in the two single cabins, then the rest
  const eu = units(po.filter((p) => p.dept === 'eng')), ePairs = eu.filter((u) => u.length === 2), eSingles = eu.filter((u) => u.length === 1);
  const over = place(ePairs, engC).concat(place(eSingles, engS));
  const cu = units(po.filter((p) => p.dept !== 'eng')).concat(over), cPairs = cu.filter((u) => u.length === 2), cSingles = cu.filter((u) => u.length === 1);
  const freeEng = engC.filter((c) => !BERTH[c].who.length);
  let left = place(cPairs.concat(cSingles), crewC.concat(freeEng));
  left = left.flat(); const bad = left.filter((p) => p.rank !== 'PO2');
  if (bad.length) throw new Error('Deck 4 full: ' + bad.length + ' chiefs or PO1s without a cabin');
  left.forEach((p) => { p.toQuads = 1; });
}
{ // PO3s and crewmen: Deck 5 quads, groups of up to four sharing a department and a sleep group, spread round the ring
  const jr = people.filter((p) => p.dept !== 'mar' && !p.quarters), groups = {}; jr.forEach((p) => { delete p.toQuads; });
  jr.forEach((p) => { const k = p.dept + '|' + sleepKey(p); (groups[k] = groups[k] || []).push(p); });
  const units = []; Object.values(groups).forEach((g) => { for (let i = 0; i < g.length; i += 3) units.push(g.slice(i, i + 3)); }); // three to a quad leaves a bunk spare
  const quads = rooms('5-Q', 4); if (units.length > quads.length) throw new Error('quads: ' + units.length + ' groups for ' + quads.length);
  spread(quads, units.length).forEach((q, i) => units[i].forEach((p) => put(q, p)));
}
{ // marines: the lieutenant and gunnery sergeant their cabins; the squad leaders and the medic one quad; the B and G
  // watchstanders a quad each; the rest (day and Alpha) the other six
  const mar = people.filter((p) => p.dept === 'mar');
  put('5-M01', mar.find((p) => p.rank === 'MLT')); put('5-M02', mar.find((p) => p.rank === 'GYSGT'));
  mar.filter((p) => p.job === 'Squad leader' || p.job === 'Senior medic').forEach((p) => put('5-M03', p));
  const mq = rooms('5-M', 4).filter((r) => r !== '5-M03');
  const B = mar.filter((p) => !p.quarters && p.watch === 'B'), Gm = mar.filter((p) => !p.quarters && p.watch === 'G'), rest = mar.filter((p) => !p.quarters && (p.watch === 'A' || p.watch === 'D'));
  B.forEach((p) => put(mq[mq.length - 2], p)); Gm.forEach((p) => put(mq[mq.length - 1], p));
  rest.forEach((p, i) => put(mq[Math.floor(i / 4)], p));
}

// ---------- red and yellow staffing worked out per watch (who is where when the alarm goes) ----------
// At red: someone on watch at a post that is manned at red stays there (unless their battle station is fixed); everyone
// else (off watch, asleep, day workers) goes to their battle station. Yellow: the people with a yellow station go there;
// the rest keep to their schedule (the on-watch keep their posts).
const manned = (p, lvl) => { const P0 = POST[p.post]; return P0.kind === 'watch' && P0.watches.includes(p.watch) && P0.min[lvl] > 0; };
function stationAt(person, watch, level) {
  const onWatch = person.watch === watch;
  if (level === 2) return onWatch && !person.fixed && manned(person, 2) ? person.post : person.battle;
  if (level === 1) return person.yellow || (onWatch ? person.post : null);
  return onWatch || (person.watch === 'D' && watch === 'A') ? person.post : null;
}
const count = (watch, level) => { const c = {}; people.forEach((p) => { const s = stationAt(p, watch, level); if (s) c[s] = (c[s] || 0) + 1; }); return c; };
const STAFF = {}; ['A', 'B', 'G'].forEach((w) => { STAFF[w] = [0, 1, 2].map((l) => count(w, l)); });
P.forEach((p) => { [1, 2].forEach((l) => { p.staff[l] = Math.min(...['A', 'B', 'G'].map((w) => STAFF[w][l][p.id] || 0)); }); });

// ---------- holders and cover per watch ----------
// a watch post's holders on each watch, and who covers its meal break: someone of the same department on that watch
// whose own post can spare them (staffed above its minimum, or a roving post with no minimum), or (Alpha) a day worker of
// the department at a post with no minimum.
P.forEach((p) => {
  if (p.kind !== 'watch') return; p.hold = {}; p.cover = {};
  for (const w of p.watches) {
    p.hold[w] = people.filter((q) => q.post === p.id && q.watch === w).map((q) => q.id);
    const meals = typeof p.meals === 'string' ? p.meals : p.meals[w];
    if (meals !== 'break' || p.min[0] === 0) continue;
    // in the order they'd be asked: the watch's spare hand (rover), others on the watch, then day workers, juniors first;
    // department heads only where the post names them (coverBy: a doctor's break needs a doctor)
    const order = (q) => (q.rover ? 0 : q.watch === w ? 100 : 200) - RANKS[q.rank][3];
    p.cover[w] = people.filter((q) => q.post !== p.id && q.dept === p.dept && (q.watch === w || (w === 'A' && q.watch === 'D')) && q.post && POST[q.post].room !== '1-bridge' && POST[q.post].id !== 'cic' &&
      (p.coverBy ? p.coverBy.includes(q.job) : RANKS[q.rank][3] > 2) &&
      (POST[q.post].kind === 'day' || POST[q.post].min[0] === 0 || POST[q.post].staff[0] > POST[q.post].min[0] || q.rover)).sort((a, b) => order(a) - order(b)).map((q) => q.id);
  }
});
// staff[0]: day posts, how many work there; watch posts, the fewest on any of their watches
P.forEach((p) => { if (p.kind === 'day') p.staff[0] = people.filter((q) => q.post === p.id).length; if (p.kind === 'watch') p.staff[0] = Math.min(...[...p.watches].map((w) => p.hold[w].length)); });

// ---------- venues (off duty) ----------
// cap from the floor area (stage 3 replaces it with the real seats and spots); open hours; who may use it
const V = [];
const ven = (room, kind, per, o = {}) => V.push(Object.assign({ room: need(room), n: ROOMS[room].n, kind, cap: o.cap || Math.max(4, Math.round((AREA[room] || 40) / per)), open: null, who: 'all' }, o));
ven('4-mess', 'meal', 2.4, { note: 'Meals 0630-0900, 1130-1400, 1700-2000, 2330-0100; a lounge between.' });
ven('2-ward', 'meal', 0, { cap: 18, who: 'officers', note: 'The officers dine here at dinner; their breakfast and lunch are in the mess.' });
ven('2-obs', 'social', 0, { cap: 20, who: 'officers' });
ven('4-lounge', 'social', 4); ven('5-day', 'social', 5); ven('4-rec04', 'social', 3.5, { open: [16, 26] }); ven('4-shop01', 'social', 3, { open: [6, 22], cap: 4 }); // (Designer, Dec 2: "six folks jammed into this small coffee bar")
ven('4-gym', 'fitness', 8); ven('5-gym2', 'fitness', 8); ven('5-margym', 'fitness', 8, { who: 'marines' }); ven('5-range', 'fitness', 15, { who: 'marines and security', open: [8, 22] });
ven('4-sports', 'fitness', 12); ven('5-sports', 'fitness', 14, { open: [6, 23] }); ven('4-pool', 'fitness', 10, { open: [6, 23] }); ven('4-sauna', 'fitness', 6, { open: [6, 23] });
ven('4-library', 'quiet', 6); ven('4-arbor', 'quiet', 8); ven('4-chapel', 'quiet', 5);
ven('4-holo1', 'play', 12); ven('4-holo2', 'play', 16); ven('4-holo3', 'play', 12); ven('4-holo4', 'play', 16);
ven('4-rec01', 'play', 5); ven('4-rec02', 'play', 6); ven('4-rec03', 'play', 5); ven('4-theatre', 'play', 2.5, { open: [12, 24] });
[['4-shop02', 'Ship’s exchange'], ['4-shop03', 'Barber and salon'], ['4-shop04', 'Tailor'], ['4-shop05', 'Post office'], ['4-shop06', 'Hobby supplies and florist']].forEach(([r]) => ven(r, 'shop', 8, { open: [8, 17] }));
V.forEach((v) => { v.interest = Object.keys(INTEREST).find((k) => INTEREST[k].v.includes(v.room)) || (v.kind === 'meal' ? 'meal' : v.kind === 'shop' ? 'errand' : ''); });

// ---------- duty errands: where an on-duty person may walk to and back (stage 2 picks, within the post's minimum) ----------
const ERRANDS = {
  eng: ['4-eps', '6-eps', '7-eps', '8-eps', '9-eps', '9-jt', '4-crib', '4-estores', '8-matter', '8-amatter'],
  med: ['3-02', '5-supply', '4-svc01'], cmd: ['1-bridge', '1-ready', '4-svc02', '2-ward', '7-cic'], ops: ['4-core-s', '4-core-p', '5-core-s', '4-corecool', '4-aftsens'],
  tac: ['5-mag', '8-phcap', '5-phcap-s', '5-phcap-p', '7-cicequip'], flt: ['6-hstore', '6-fmaint', '6-ord'], fmx: ['6-hstore', '9-smaint', '8-bay'],
  sci: ['6-seed', '5-supply', '5-lab3'], svc: ['4-gstores', '4-pantry-s', '5-supply', '6-bulk'], mar: ['5-equip', '5-rangestore', '5-mardet'],
  steward: ['1-bridge', '7-cic', '3-01'], // food to the bridge, the CIC and sickbay (meals brought)
  night: ['5-laundry', '4-svc03', '4-gstores'], // the night stewards' laundry and linen rounds
};
Object.values(ERRANDS).flat().forEach(need);

// ---------- write js/roster.js ----------
const lines = (arr) => '[\n' + arr.map((o) => '  ' + JSON.stringify(o)).join(',\n') + '\n]';
const roomsUsed = {}; const use = (r) => { if (r) roomsUsed[r] = ROOMS[r]; };
P.forEach((p) => { use(p.room); (p.round || []).forEach(use); }); V.forEach((v) => use(v.room)); people.forEach((p) => use(p.quarters));
Object.values(ERRANDS).flat().forEach(use); Object.keys(BERTH).forEach(use);
Object.entries(ROOMS).filter(([, r]) => r.type === 'guest').forEach(([id]) => use(id));
const out = `// USS Santa Fe · roster.js
// GENERATED by tools/make_roster.js (seed ${SEED}): don't edit by hand; change the generator and rerun it. The crew as data
// (claude/crew-design.md, stage 1): no three.js. ROSTER.people: 200 people (rank key in ROSTER.ranks; watch A Alpha, B
// Beta, G Gamma, D day; post, battle (red) and yellow stations are post ids; quarters a room id; off the handover offset in
// minutes; skin and hair index crew.js's CREW_SKIN and CREW_HAIR). ROSTER.posts: where someone must be (staff and min are
// [normal, yellow, red]; hold and cover per watch). ROSTER.venues: where off-duty people go. ROSTER.rooms: names and
// decks of every room these refer to. Files share one global scope and load in order (see index.html).
'use strict';
const ROSTER = {
  seed: ${SEED},
  depts: ${JSON.stringify(DEPTS)},
  colours: ${JSON.stringify(COLOURS)},
  ranks: ${JSON.stringify(RANKS)},
  watches: ${JSON.stringify(WATCHES)},
  meals: ${JSON.stringify(MEALS)},
  offsets: ${JSON.stringify(OFFSETS)},
  interests: ${JSON.stringify(Object.fromEntries(Object.entries(INTEREST).map(([k, v]) => [k, v])))},
  errands: ${JSON.stringify(ERRANDS)},
  rooms: ${JSON.stringify(roomsUsed)},
  posts: ${lines(P)},
  venues: ${lines(V)},
  people: ${lines(people)},
};
if (typeof module !== 'undefined') module.exports = ROSTER;
`;
const OUT = path.join(ROOT, 'js', 'roster.js');
if (process.argv.includes('--check')) { // the checked-in roster.js is what this generator makes (tests/roster.test.js)
  const same = fs.existsSync(OUT) && fs.readFileSync(OUT, 'utf8') === out; console.log(same ? 'roster.js is up to date' : 'roster.js differs from the generator: rerun node tools/make_roster.js'); process.exit(same ? 0 : 1); }
fs.writeFileSync(OUT, out);
{ const K = {}; Object.keys(kept).sort().forEach((k) => { const v = kept[k]; K[k] = { given: v.given, family: v.family, sex: v.sex, skin: v.skin, hair: v.hair, interests: v.interests }; });
  fs.writeFileSync(KEEP_FILE, '{\n' + Object.entries(K).map(([k, v]) => '  ' + JSON.stringify(k) + ': ' + JSON.stringify(v)).join(',\n') + '\n}\n'); }

// ---------- summary ----------
const by = (f) => people.reduce((a, p) => { const k = f(p); a[k] = (a[k] || 0) + 1; return a; }, {});
const berths = Object.values(BERTH).reduce((a, b) => a + b.cap, 0), used = Object.values(BERTH).reduce((a, b) => a + b.who.length, 0);
console.log(`roster: ${people.length} people · officers ${people.filter((p) => p.tier === 'o').length} · ${JSON.stringify(by((p) => p.dept))}`);
console.log(`berths: ${used} of ${berths} used (guest suites empty), ${berths - used} spare`);
['A', 'B', 'G'].forEach((w) => { const s = STAFF[w]; const br = (l) => Object.entries(s[l]).filter(([k]) => k.startsWith('bridge-')).reduce((a, [, v]) => a + v, 0);
  console.log(`watch ${w}: bridge ${br(0)} normal, ${br(1)} yellow, ${br(2)} red · CIC ${s[0].cic || 0}/${s[1].cic || 0}/${s[2].cic || 0}`); });
console.log('wrote js/roster.js (' + Math.round(out.length / 1024) + ' KB)');
