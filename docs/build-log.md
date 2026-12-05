# USS Santa Fe: build log (the ship-build plan's detail)

The full technical entries for each finished part, oldest first. The plan's status block (project doc
claude/ship-build-plan.md) keeps one line per part and points here. Fable's own logs are in docs/archive/fable/.
Add a full entry here at the end of every part, and one line in the plan.

**Stage A (`e4a181b`):** SHIPGEO.plans for Decks 3-9 (262 rooms with id/type/level/b/win), shipCorridorGraph(n) (graph +
wall slots), side view, check_plan. **Stage B:** js/deckshell.js deckShellBuild(n, K, {hand, lifts, keep}) builds a planned
deck (corridor floors/ceilings/walls, kick strips, soffit/cove/pipe trim, ribs, light panels, sealed labelled doors in one
door-label atlas, lift landings, collision via deckShellSegs' 6 m grid, readout, deckShellLight even light); Deck 4
(mess.js, hand zone lounge/gym), Decks 5-8 (eng.js D5-D8, each a group under ENGROOT shown only on its deck, sharing
ENG.segs/obs/rooms; deckDef lightOut boxes give the even fallback inside engineering's probe grid), Deck 9 (eng.js D9, own
deck). Lifts 3/4 (lift.js SHAFTS faces[n]; Decks 3-6). Lift 2 opens on 3, 5-9. Stage G first pass: deckShellDress fills
wall slots with flat-fronted fittings. Corridor look pass 1 (`681b654`). Decks 7-9 (`0415c34`).

**Sectors (Nov 29, `0811928`):** deckshell.js deckShellSectors cuts everything a shell built into sectors (SECTOR_KEY: plan
m < 100 eight slices round (58, 0), inner r < 24 / outer; m >= 100 15 m sections; triangles crossing sectors and long runs
go to 'all'; instanced sets split by instance; groups noBatch) and works out which sectors see which (0.5 m raster of
corridor + hand-zone floor, adjacency + sample lines). deckShellCull (render.js, each frame) shows only your sector's set;
in a lift car all. Deck 4: 23 sectors (155 ms), 70-145 of 387 shell draws shown in the outer ring; Deck 5 19 sectors.
tools/check_sectors.py (pictures, no holes at the far end of long views). Budget tests in check_deck4/5/6 measure draws
shown from where you stand.

**Corridor pass part 1 (Nov 29, `5596f68`):** js/corrkit.js. One detail image (CK.atlas, painted from a palette, normal map
from a half-res height image, painted at idle after load); deckShellBuild(opts.kit) hands its wall runs to corrKitBuild:
spans (split at >12 deg turns, u always to your right facing the wall) of ~2.4 m bays bent onto the wall line; lower band,
accent rail, 6 upper variants, cornice + cove (SLOT), base + kick (STRIP), slim frames, end caps, coffer ribs; features by
seeded rules (CK_DENSITY per deck, Designer: busier 2-7, calmer below; CK_BEHIND by room type; displays near hubs, fire ~24 m,
arms near security; graph slots first), door keypads; light strip (downlightMat) down every centreline in a channel. Five
draws per sector. Kit decks get plain-box doors. deckshell: wall/opening edges bisected to 1 cm (fixed star gaps at
side-corridor corners, all decks).

**Corridor pass part 2 (Nov 29, `821d35f`):** kit on Decks 4-9 (opts.kit on every deckShellBuild; deckShellDress and the old
walls/ribs/panels unused on kit decks). CK.atlas 2048x4096: crew cells on top, engineering cells ('e' + name,
CK_LOOKED/CK_LOOKSET) and shared extras below. Looks (Designer: amber like main engineering): ckPieceLook(q) per corridor
piece: 'eng' if its line is all aft of m 99.5, 'crew' if all forward of 100.5, else 'split' at m 100 (CK_ENG_M); a bay's
look by its piece + centre m; ckFaces maps region names through look.e. Eng: gunmetal panels, glowing amber rail, amber-on-
black displays, deck-plate floor (ENGM.floor) and gunmetal ceiling (corrKitCeil(true)) cut at m 100 (deckshell clipM).
Bulkhead frame + floor hazard band + overhead name where a split piece crosses m 100 (S.kitBulk). Viewports (Designer: only
real hull spots): a 'hull' bay whose probe (march into the wall at eye height vs shipDeckOutline(n).at(m, 4)) hits the hull
within 3.6 m before any room or corridor; STARS cell, 26 on Decks 4-7 (S.kitWindows: x, z, n, w, hull, for stage E).
Alcoves (bench, planter, replicator, water; only behind store/mach/hull (CK_ALC_OK), probe clear 0.8 m, one per 14 m, same
kind 40 m; let 0.3-0.5 m into the wall: S.kitAlcoves (k, x, z, n, d); rooms work round them: rkAlcoves). Junctions: lit
ring in a dark ceiling disc over every graph junction (degree > 2) where the corridor is 2 m wide. Signs per approach leg
(ckSection: outer 01-08, inner 11-18, eng 21+; rows from Dijkstra on shipCorridorGraph; 'corridor signs' kitAtlas per
deck). Deck 4: 633 bays (160 eng), 10 windows, 12 alcoves, 86 signs, 46 rings, 2 bulkheads, 115k tris, 240 draws from the
landing, build ~0.85 s. tools/kit_check.py (kit_js) in check_deck4/5/6 and check_sectors: viewports have hull behind, no
alcove backs a cabin, every sign row names a real door no nearer than stated. Card K2.

**Corridor pass part 3, round 1 (Nov 29, `e6e93c4`):** Designer's phone test: stars round doorways (rooms standing up to 0.3 m
back from the corridor wall: deckshell 'shell door reveals'/'thresholds' line every such sealed door, all decks); Deck 4's
landing sign got a direction plaque (opts.keep in mess.js); deck signs z-fought their backing plates (plane +0.026,
shellLandingSign); eng/crew floors and ceilings z-fought at junctions (eng floor y 0.004, ceiling HC - 0.003); junction
boss at the strip's height (HC - 0.045); flicker likely perf.js auto resolution see-sawing (2 slow s to step down, 8 easy s
under 15 ms to step up, 6 s between changes). Polish: junction coffers in CEILD with a thin lit ring; upper panels with a
second bevel, fasteners, ID plates, louvres, paint patches; conduit bands muted; planters as crossed leaf cards (PLANT cell,
A.leaf alphaTest material, 'corridor kit leaf'). Card K3. Flicker: Designer says it comes back intermittently; parked.

**Part 3, round 2 (Nov 29, `bf306f3`):** perf.js settings v3: phones default to Designer's tested settings (res 'full' x2, ao,
aaM, screens normal, view paused, auto on; not under navigator.webdriver). Corner slits: deckshell wall test WT 0.02 +
wall/opening edge bisected across a loop's edges + 'shell corner posts' over gaps <= 0.25 m (S.cornerGaps); kit_check fails
on open gaps. LCARS makeover (Designer: gently live, real ship info, minimal keypads): per-deck screen image (ckScreens, 512x288
cells): 'map' by hubs, 'dir' (rooms within 22 m), 'sys' (shared). KEYPAD 96x192, STATUS 256x384, RMENU 128x256. Movement:
alpha codes in the images (ckMark: blink 230-253, pulse 205-229, sweep 160-204) read by CK_ANIM_PATCH from CK_T. Perf:
deckshell inQ/inPl and corrkit inPl allocate nothing; rooms behind bays in a 4 m grid; ckPieceLook in a WeakMap. Card K4.

**Lift 2 on Deck 4 (Nov 29, `0c95ca2`):** SHAFTS[2].open adds 4; Deck 4 lifts [1, 2, 3, 4], door2; deck sign facing it
(shellLandingSign({ G: DECK4 }, ..., -2.8, 126.75)); check_deck4 rides it.

**Navigation (Nov 29, `b16677c`):** overhead signs (boards over the centreline ~2.6 m before each junction, plain arrows;
S.kitSigns { x, z, f, code, rows }), bow-up deck map panels ('deckmap' feature at hubs, max 10, 384x608 cells; ckDeckMap),
the navigator (js/nav.js, after lift): every display/deckmap gets addHit { station: 'nav' }; ui.js openStation runs
STATIONS[id].custom; full-screen UI (deck tabs 3-9, lifts / main / all rooms, search), navPath (Dijkstra from your place on
your corridor's line), navTurns, cross-deck by the cheapest shared lift, chevron trail (NAV_TRAIL shader), re-route when
> 5 m off, cleared within 1.9 m of the door; navFrame from render.js. Card K5.

**Navigator in hand (Nov 29, `cd4f00a`):** NAV.btn '#nav-btn' in the top bar and KeyM (navCanOpen). navPlanFrom for decks
with a graph; from decks 1-2 a { liftOnly, lift, then } first leg. Phone header: h2 ellipsis. controls.js lists "Find your
way". Card K6.

**Stage C session 1, living spaces (Nov 29, `62410ae`):** js/roomkit.js (after corrkit). RK.live types (cabin, guest, quad,
mquad, washroom, restroom): deckshell marks their doors auto; rkDeck (after sectors) adds instanced leaves (rkLeaves) and
a DOORS entry per door (fake L/Rr, render.js eases open, collision.js uses its seg), the rooms (rkClean + rkInset) and a
readout entry. deckShellCull calls rkFrame: nearest unbuilt room within 9 m built (one a frame), visible while
door.open > 0.01 or inside; segs/obs pushed into K. A room: walls (rkWalls, door hole), floor, ceiling and one 'room kit'
mesh (rkPiece, cached by kind+size, one 1024 atlas RK_SWATCHES), ~5 draws a room. Layout rooms use shipRoomLayout. Wet rooms:
rkWet walks the inset outline from the door, programmes by fraction, SAT overlap, door zone + entry lane. Wall images
rkWallCanvas 'live' and 'wet'. tools/room_check.py (room_js) in check_deck4/5/6. Card C1.

**Fable parts 1-3 merged (Nov 30, `8b14ea3`):** corridors (corrkit.js atlas tones, 'corridor kit shade'), crew lounge
(js/lounge.js, loungeBuilder: one mesh per material, vertex colours, LG atlas, 15 stations), engineering displays + Deck 7
fit-out (js/engfit.js, ENG_SYS). Card F1.

**Stage C session 2, working spaces (Nov 30, `f1b1879`):** RK.live adds office, lab, store, machinery, dc, refuse (88 rooms).
rkWorkKind(s); rkWork: rkAlcoves (casing behind each corridor niche), rkAlong (shared wall-walk; RK_WK, RK_WFIT, RK_WFALL),
rkIslands (rows along the longest wall, RK_ISL), rkWorkPut, rkGridLights. Walls/floors by use ('live' cream; lab wetFloor;
'work' wall image on a deck-plate floor M.plate). Atlas swatches 28-43 (rkSwXY), 'sys' screen region. 4-5 draws a room;
biggest (4-shields) 79k tris. room_check.work_js in check_deck4/5/6 and check_sectors. Card C2. Possible notes from Designer:
plate floor pale, DC racks red.

**Fable part 4 (Nov 30, `5fda05c`):** main engineering as a hero room (js/engdisp.js, engfit.js rewritten, eng.js). Card F2.

**Pillar + Fable part 5 (Nov 30, `a2d1ba6`, `e9b67e0`):** a rib hid the EPS power room's door frame poking through
engineering's wall; 7-eps now `d: [128.7, 4.3]` (shipgeo + docs/master-systems-display.html, which check_plan keeps
identical). Fable part 5: galleries (Deck 6 briefing end, Deck 5 auxiliary control). Cards F2, F3.

**Life in the rooms (Nov 30, `3416d15`):** roomkit rkInteract: rk:<id>:desk (rkPeople, RK_LOGS, rkShip), rk:<id>:repl
(rkReplPlace), rk:<id> (rkWorkStation by R.kind; max 8 hits). rkHits adds hidden addHit boxes to R.g. Card C3. Designer
declined Deck 10 for now.

**Red alert part 1 (Nov 30, `02dabbd`):** sound.js klaxon (lower, more sinister than the ship's); render.js pulse
sin(2t); corrkit CK_SCRS + ckAlertPaint/ckAlertScreen, ckAlertFloor (guides to the nearest lift, CK_GUIDE shader),
ckAlertFrame; roomkit rkAlertScreens; ui.js setAlert -> ckAlertApply. Card K7.

**Red alert part 2 (Nov 30, `d1ea7f0`):** corrkit RA timeline (0.45 s blackout, 1.4 s inward wave from 45 m; green: dip,
outward wave), raPatch on glowing materials, raAmb() for room light (render.js bakeLevels), ckScreensRed, rkAlertScreens.
Card K8.

**Fable parts 6-8 (Nov 30, `972bc3d`):** CIC, transporter room, whole-ship walk. Then Fable's global passes (feel: sound per
space (js/feel.js), shut-door culling (js/shut.js), the ship reacting as one (js/react.js, shipNow()); light: shaped light
and one grade Decks 3-9, the two-tone door). Logs in docs/archive/fable/. Card F4 and later.

**Bow mess hall part 1 (Nov 30, `ba52fc1`):** js/bowmess.js (after lounge). roomkit RK.hero hook (id -> builder(R, B, M)
returning meshes; rkLive true; standard fill skipped). Polar layout about (m 58, x 0): back wall r 37.7, bow windows
r 52.4-54.8, sides ±24°. loungeBuilder meshes with painted vertex light (shade bins, pendant pools, BM_PAL linear,
carpet/matte/gloss colour 0.6). Window lounge raised 0.2 m (bmFloor via messFloor), 3.3 m deep; rows r 42.8 round /
45.2 long / 47.6 round (38 tables, 198 seats); serving line r 38.95-39.75, |θ| < 0.305 (soffit, heat lamps, 3 LCARS menus,
drinks stations); bowMessFrame alert colour x raAmb. 11 draws, ~80k tris. room_check.hero_js in check_deck4. Card H1.

**Bow mess part 2, the galley (Nov 30, `e2a9eef`, `76a8977`):** js/galley.js (after bowmess in FILES and make_grok_bundle).
RK.hero['4-galley'] = gyBuild (loungeBuilder, bmMats, painted light; 7 draws, ~29k tris, ~50 ms). ~5 m deep (inner wall
r ~32.8, front r 37.7, ±0.38 rad). Pass: GY_OPEN, four windows (θ ±0.04-0.125, ±0.205-0.29), y 1.42-2.4; gyRuns(P2, a, c)
cuts a wall run at their edges, used by bowmess's back wall and the galley's front wall (gyOpenAt for the battens). Pass
counter + ticket rail, hot line HL r 34.4-35.6 in two runs under one hood, prep islands radial at the two ends, bakery
(port) and scullery (starboard), cooler doors, light panels. roomkit RK_LINK { '4-mess' <-> '4-galley' }. check_deck4
42/42. Card H2.

**Room doors (Nov 30, `0c19166`):** bridge.js doorAt below the bridge (deck >= 2, not lifts) uses shellLeafGeo(look, hw) +
SHELL_DOORM ('e' when station starts with 'eng', else 'c'). eng 25/25, deck2 48/48.

**Stray jamb (Nov 30, `708360b`):** deckshell door reveals skip a jamb whose centre is inside opts.hand (Fable's jamb in
main engineering on Deck 7). eng 25/25, deck4 42/42. Not seen in a picture yet.

**Docs tidy (Nov 30):** this log split out of the plan; Fable's logs and handoffs moved to docs/archive/fable/; the old
project handoffs folded into the project doc claude/history.md.

**Crew stage 1, the roster as data (Dec 1):** claude/crew-design.md (approved Dec 1). tools/make_roster.js (seed
20261201; `--check` exits 1 if js/roster.js isn't what it makes) writes js/roster.js: `const ROSTER` (also module.exports;
not loaded by index.html yet, stage 2 adds it with crewsim.js). people[200] {id C001.., name, rank key (ROSTER.ranks:
title, short, tier o/c/p/e, seniority), dept (cmd flt fmx ops tac eng med sci svc mar, ROSTER.depts with shoulder colour,
ROSTER.colours provisional), job, post, watch A/B/G/D, off (handover offset min; galley -120 moves the whole day), battle,
yellow, fixed (captain, XO, second officer, assistant chief: battle station holds even on watch), rover (department's spare
hand), quarters, interests[2-3], skin/hair (crew.js CREW_SKIN/CREW_HAIR), calls (XO in bridge-xo 1000-1200)}. posts[87]
{id, room (plan ids; Decks 1-2 hand ids 1-bridge, 2-capt, 2-xo, 2-sen1/2, 2-ward, 2-obs), kind watch/day/red, watches,
staff/min [normal, yellow, red], meals brought/post/break (per watch where it differs), off group, jit, spot (bridge.js
station id), round (roving beats), coverBy, hold{w}, cover{w} (spare hand first, juniors first)}. venues[31] (cap from
floor area / kind; open hours; who). errands by dept (+ steward: bridge, CIC, sickbay). rooms: every room referred to.
Red rule: on watch at a post manned at red -> stays (unless fixed); else -> battle. Yellow: yellow station or schedule.
Counts: bridge 13 every watch, 16 at red (17 on Gamma: three guards), CIC 3/8/12; officers 51 (Deck 2: 4, Deck 3: 46,
ten junior pairs in the six officers' doubles and the four "crew quarters"); Deck 4 chiefs/PO1/paired PO2 (engineers aft);
PO3 + crewmen three to a quad; marines 5-M01..M11 (B and G watchstanders a quad each). 200 of 272 berths, guest suites
empty. tests/roster.test.js (11 tests: generator up to date, counts, ids, rooms, berths, roommates, spare scatter, the
bridge, minimums per watch at all three levels, cover, food brought) + sim 12 = 23/23. Numbers: screens.js and ui.js crew
200; exterior.js 5 a pod; cic.js watch board 3 / 8 / 12 of 12 (was 12-or-6, and cicLevel 1 read as 12); engdisp.js
shipWatch and the watch bill now Alpha 0800-1600 / Beta 1600-0000 / Gamma 0000-0800 (was 0600/1400/2200), engineering
"on deck" 17 Alpha / 7 otherwise. Review page "Santa Fe crew roster" (artifact c3a310fb-7743-477d-bc4a-64edc391c7b5,
tools/make_crew_page.js builds it from roster.js; db notes {card, text, at}, replies/<card>; cards company, day, bridge,
posts, battle, people, quarters, venues, calls).

**Crew roster note (Dec 1):** one bridge guard every watch, exactly two at red (the second a day marine, battle station
bridge-guard; off-watch guards to the armory); the test now wants exactly 16 on the bridge at red and 2 guards.

**The CIC is the battle bridge (Dec 1, Designer):** 4-aux is now "Auxiliary power core" (type machinery, kind e: the kit's
machinery fill, so cheap; SHIPGEO.rooms row and docs/master-systems-display.html synced; lift.js's Deck 4 list says
"Library and theatre"). Roster: the XO's battle station is the CIC (fixed), with the yeoman as talker (CIC red min 14);
the second officer takes bridge-xo at red; off-watch helm -> bay-booth, ops -> tport1, tactical -> torp; the ops officer's
day post 'ops-day' is 4-aftsens; posts 'aux' and 'aux-day' gone. Fable's "auxiliary control" console in main engineering
(Deck 5, engfit 'auxcon', STATIONS['eng:aux']) is untouched. **Identities kept:** tools/roster_people.json holds each
person's name, sex, skin, hair and interests keyed by role slot (dept/job/n); make_roster.js reads it, gives new slots new
people, drops vanished slots, and uses separate random streams (names, looks, interests; post jitter seeded per post), so
rule and post changes no longer rename anyone (seeded from the roster Designer reviewed: 0 of 200 changed). Tests 24/24
(new: every person matches roster_people.json); check_plan ALL OK; check_deck4 42/42.

**Crew stage 2, the ship's day as logic (Dec 1):** js/crewsim.js (no three.js; module.exports for node; not loaded by
index.html yet: stage 3 wires it in, off the critical path, since the six-hour warm-up and the deck graphs cost ~1 s).
`crewSimMap(graphFn)`: shipCorridorGraph for Decks 3-9 plus hand graphs for Decks 1-2 (CS_HAND: bridge, ready room and
conference off the Lift 1 car; Deck 2's lobby, corridor and doors from deck2.js D2_*), joined by lift links between every
pair of decks a lift opens on (CS_LIFTS from lift.js SHAFTS; Lift 2 3-9), cached Dijkstra (lift edges costed 12 s wait +
4 + 2.2 s a deck at 1.35 m/s); 8-bay is entered through 7-bay's door (CS_ENTER). `crewSimCreate({ seed, start, log,
onTrip, map })`: start hour random 3-in-4 in 0700-2300 unless given; everyone placed by schedule six hours earlier and run
up to it at 10 s steps. Per person a 24 h template (sleep/up/duty/lunch/free from ROSTER.watches; duty shifted by off + the
post's jit; off <= -90 shifts the whole day). think() compares want() with what they're doing; the one rule is canLeave:
someone counted at a post leaves only if cnt - 1 - (others there already called to cover elsewhere) >= minNow (normal min
while one of the post's watches is on, max with yellow min at yellow, red min alone at red). Handovers: the relief sets off
travel + 1-5 min early (straight away with under 5 min to fill), the outgoing person waits for their paired relief (next
watch's holder at the same index) to stand 1-3 min, or 45 min past the hour. Breaks: one 30 min break a watch where meals
are 'break', aimed at the meal most inside the watch, taken late (to an hour before the end) rather than skipped; single-
person posts call the first free person on post.cover (askCover), who comes, counts, and returns when the holder is back.
Errands: from ROSTER.errands (night stewards: errands.night), never from 'brought' posts, not in a watch's first 15 / last
20 min; rovers every ~30 min, others ~60 (CS_TUNE). Food runs: once a watch (A 1200, B 1815, G 0030) a galley/mess holder
who can leave carries food to 1-bridge, 7-cic (and 3-01 when sickbay's meals are brought). Round posts (eps, sec-patrol)
count while walking the round. Off duty: meals when open and not yet eaten, else interests (weight 3) and the usual places,
late evening pulls home, venue capacity minus the staff who may stand there (visitors reserve on setting off), opening
hours, who; friends are four from their department. Red: battle station fixed at the alarm (own post if on watch by the
clock, the post is manned at red and not fixed; else battle); sleepers wake 20-60 s; run x2, lift waits 2-6 s; trips
reroute from the next node. Yellow: those with a yellow station go. Stand-down: drift 0-4 min. S.where/doing/clock/audit.
Roster change (Designer's pick): laundry and housekeeping become night stewards (second mess holder on B and G, keyed by their
old jobs so names kept); 'laundry'/'housekeep' day posts gone; ROSTER.errands.night. tests/crewsim.test.js (8 tests: every
room reachable; start hours; a week at normal, a week of yellow alerts, a week of red alerts incl. a 12 h one, audited every
30 s with trips checked node by node and handovers checked for the relief; red battle stations exact (16 on the bridge,
14 in the CIC with the XO); determinism; where/doing) + roster 12 + sim 12 = 32/32 in ~13 s. Red drill at 1410: every red
minimum met in 130-140 s. Daytime walkers: ~2-3 anywhere on Deck 4 (thin; CS_TUNE for stage 3). Review page: card 3 "A
day in the life" (make_crew_page.js runs a seeded day, a red drill and a checked week in node and embeds them; clock
scrubber, whole-day stack, follow one person, the drill, the week), calls card split into stage 2 and stage 1.
**Phone memory and a start-deck choice (Dec 1, Designer: the page reloading on his iPhone):** measured in a phone-sized
headless Chrome (/tmp tour script: bridge -> 2 -> 4 -> 7 -> 4 -> 1): nothing was ever freed, so after a tour every deck's
shapes and images stayed on the graphics chip and ~560 MB of canvases sat in memory. js/decks.js now: `deckMemChanged`
(lift.js liftSetDeck, after the visibility switch) unparks the new deck's screens, unpacks its packed canvases (the deck is
held hidden until they're in, a lift ride's worth) and, 8 s later (window.DEFIANCE_EVICT_MS), `deckEvict`: every hidden
deck root's geometries and textures not also used by the current deck / lift / exterior are dispose()d (three.js re-uploads
on next draw), its `screens` canvases shrink to 1 px (s.parked; redrawn by drawScreen on return), and its canvases of
512x512 or more (not screens, not RK.A, which keeps red-alert copies) are packed to PNG (deckPack; DECKFROZEN) and shrunk;
deckUnpack restores them and resets ED/CIC/TPORT sig so the live art repaints. `deckDropStatic` (phones, TEX_HALF): drawn-
once atlases marked userData.static (kitAtlas: corridor signs and door labels; corrKitAtlas map and normal map) keep only
core.js texHalf's half-size copy; texHalf's getter no longer redraws from a 1 px canvas. corrkit ckScreensRed sizes its red
copy with deckCanvasSize (a packed canvas's real size). Result on the same tour: canvases ~220 MB at the end (~300 MB on
Deck 7, where engineering's live display art stays), and only the current deck on the graphics chip. decknav.js: the landing
screen has "Or start on a deck" (2 Officers, 3 Medical, 4 Crew, 7 Engineering, 8 Shuttlebay; DEFIANCE_DECKS.go). Checks:
check_lifts 10/10, check_deck4 42/42 (alone), a leave-and-return test (start on Deck 4, go to Decks 2 and 7, red alert while away, back): same pictures, no errors. check_stations was running when the session stopped.

**Crew stage 3, part 1: figures in the ship (Dec 1).** index.html loads roster.js and crewsim.js after shipgeo, and the new
js/crewlive.js before render. crewlive.js boots ~20 frames in (after BAKE.ready): a Blob worker importScripts js/shipgeo.js
and posts back the corridor graphs of Decks 3-9 (~2 s in headless Chrome; fallback: a deck per idle callback here), then
crewSimMap + crewSimCreate({ warm: 'slice' }) and S.warmStep(6) a frame until ready (15-35 s in swiftshader, a few seconds
on a real device). Then S.step(real dt, capped 5 s) and setAlert(state.alert) on change. Four InstancedMeshes (crew.js
crewLiveGeo stand/sit/walk/lie, one material, 48 each) in `scene`, `userData.keep` (lift.js sweeps every other scene
child into Deck 1's group the first time you leave the bridge) so deckEvict never frees them. Drawn: walkers on LIFT.deck
(S.leg: keep right 0.45 m tapered to 0 within 1.5 m of a door/lift node; fade 0.45 s at a trip's first/last leg and out of
a lift; standing 0.55 m back from the lift door while waiting, fading in the wait's last 0.6 s; swing 0.45 rad, 0.7 at red;
phase from speed), the bridge (BRIDGE_SEATS by post spot; the systems table at (0, 4.75) and guards at (-3.6/-1.6, 5.75)
standing facing forward; anyone else counted there stands aft; sitting in the captain's chair moves the officer of the
watch to stand at (0.8, 0.95)), and kit rooms whose R.g is shown (not RK.hero): sleepers on beds/bunks from shipRoomLayout
(y 0.53, upper bunk 1.59, head to the far wall), one at the desk chair, the rest standing at spots sampled in R.wp clear of
R.obs and the door; a spot is kept while the person stays. Only in drawn sectors (Decks 1-2 unsectored), and not while the
deck root is hidden (unpacking) or the lift stub shows; the nearest 40. Kit-room doors open for crew (render.js: `d.crewT >
elapsed`). collision.js: `CREW_OBS` (people standing within 8 m, r 0.25). core.js `shipDate()`: the ledger's time once
ready; engdisp's watch and ship's clock, the CIC clock, the lounge clock and bell use it. The checks pin the ledger with
window.DEFIANCE_CREW_SEED / DEFIANCE_CREW_START. tools/check_crew.py (9 checks: ledger builds and runs, clock, bridge crewed
13-14 all drawn, crew add ~3 draws, standing crew stop you, walkers drawn on Deck 4, memory falls back after Deck 4 -> 7 -> 4,
no page or console errors) and three pictures. Not yet: hero rooms' crews (static crews stay), lift doors opening for crew,
the look-at label, CS_TUNE (Deck 4 by day still thin: often 0-3 walkers on the whole deck).

**Crew stage 3, part 2: crews in the hero rooms, busier halls (Dec 1).** crew.js `CREW_HERO[room]` = [{ root, spots, statics }]:
`crewPlace(K, people, name, seed, room)` registers its spots for the live crew (and marks its posed meshes noBatch, no
obstacles); `crewHeroSpots(room, root, spots)` for builders with no posed crew. Registered: 7-cic, 7-eng (Deck 7 consoles;
Deck 6's gallery keeps its posed pair), 6-tport, 7-bay (booth), 8-bay, 4-lounge (every sofa when live), 4-mess (all 174
dining seats, bowmess.js, root `() => R.g`). crewlive.js clHero: the ledger's people in a hero room take its spots in order
(post holders first), keep them while they stay, fade in; drawn while the root and its parents are visible; more people
than spots are not drawn (CIC at red: 14 for 6 spots). The posed crews are hidden (and count 0) once the live crew runs.
Seated bridge crew sit 0.15 m forward of BRIDGE_SEATS (Designer: a little far back). Uniform body darker (crewSuit 0x1c1e22).
CS_TUNE: errands rover 600 s / other 1000 s, stays 120-420 s, leisure 240-780, home 420-1200, visit 420-1100: Deck 4 walkers
by day ~3-4 (was ~2), evenings 8-10, night under 1 (simulated day in node). check_crew now goes to Deck 7 by Lift 2 (Lift 1
showed only the sealed lobby there, so the old memory line never built Deck 7) and checks the lounge, mess, CIC and
engineering. Not done: lift doors opening for crew (the lift model has one car; crew fade out at the closed doors instead),
sickbay (no spots yet), Decks 2-3 hand-built quarters, the transporter and shuttlebay spots not covered by a check.
Designer's phone test (Dec 1): the crew appears in under a second; smooth; one crash opening the navigator in Deck 4's
engineering end (phone memory, open item 8); intermittent flicker, worse when looking around fast.

**Phone memory: standard rooms freed (Dec 1).** Designer's iPhone crashed opening the navigator in Deck 4's engineering end after a
long walk. Measured headless (390x760 phone view): opening the navigator adds nothing; the growth is the standard rooms,
built within 9 m as you pass and never freed (machinery rooms 8-10 MB of geometry each, cabins ~1 MB; a walk past all 85
of Deck 4's took geometry from ~75 to ~200 MB). roomkit.js rkFreeRoom: a standard room (not a hero or linked room) hidden
for 20 s (RK_FREE_MS; window.DEFIANCE_RKFREE_MS for checks) and over 30 m away is freed, one a frame: removed, geometries
disposed, its walls/obstacles taken out of the deck's collision lists, its look-at targets out of hitVolumes; it builds
again as you come near. Checked: a 160-stop tour with 3 s freed 588 rooms and rebuilt them as needed, no detached look-at
targets; check_deck4 42/42.

**Crew stage 4: the look-at card and the navigator's crew tab (Dec 1).** crewlive.js crewLookFrame (5 a second): the
centre-screen ray against each drawn figure (three spheres r 0.3: head/chest/legs, or along the bed), within 8 m, not
through OCCLUDERS; a card (#crewtag) above the aim: name, rank · job, quarters (room, deck), now (S.doing). nav.js: a
CREW category: all 200 by department, then rank, then family name; search by name, job, rank or department; each line
shows where they are now; tapping one routes to their room's door, or the nearest corridor node to a walker (a lift rider:
the deck they're going to); people on Decks 1-2 get "take Lift 1". check_crew 17 checks (look at someone, look away,
the crew tab lists 200, tap someone on Deck 4 gives a route).
Designer's notes (Dec 1, late): the crew list on the phone showed only 2-3 names and clipped people's second line (where they
are, what they're doing), so a good share looked as if they had no assignment: nav.js list rows no longer shrink, the
portrait navigator scrolls as one page and the map is 24vh in the crew list. The mess's steward on duty sat at the tables:
CREW_HERO spots can be `post` spots; in a room that has them, people on duty there take post spots and nobody else does.
The mess has three behind the serving line (bowmess.js, r = SV.r0 - 0.6, facing the hall). check_crew 16/17 before the
look-away check was changed to look up at the ceiling (turning round found another person).
CS_TUNE busier (Designer's pick, Dec 1 late: more time in corridors): errands rover 400 s / other 600 s, stays 90-300, leisure 180-540, home 300-900, visit 300-780: Deck 4 walkers by day ~4.5-6 (was ~3-4), evenings ~10, night under 1. Node tests 32/32. Routing along main corridors not done (would change crewSimMap's edge weights).

**Lift: never stuck shut (Dec 2).** Designer found Lift 2's car shut on Deck 7 with him inside ("Lift 2 · Deck 7"); it doesn't reproduce headless. lift.js: a watchdog (a ride or fetch not finished in 25 s arrives and opens), the car panel's new "Open doors" button, and choosing the deck you're on opens the doors. check_eng 24/25 (the miss, "Lift 1 on Deck 5 ... saucer showing", predates this and is still to look at).

**Fix-up pass (Dec 2).** (1) Phone: leaving a deck (lift.js liftSetDeck, eng.js engSwitch) frees its standard rooms at
once (roomkit.js rkFreeDeck) before the next deck builds; deckEvict only freed the graphics copies, the rooms' own data
stayed for every deck visited (Designer's crash switching decks from main engineering). (2) check_eng's miss was the check's
timing (the arriving deck shows once its images are unpacked): it now waits 300 ms; 25/25. (3) Narrow corridor openings:
a scan of every corridor graph edge on Decks 3-9 (walking each with collide) and of every point at least 0.4 m inside
the corridor plan on Deck 4 found nothing blocked, so the spot Designer found is off the corridor plan (an alcove mouth or
a junction the graph doesn't use): waiting for his map screenshot (test list card 'gap'). check_deck4 41/42 with two
checks running at once (only the 1 s build-time limit, as before when two run).

**Crew stage 5: crew react to alerts, the drawn side (Dec 2).** The ledger already moves everyone (stage 2); this pass
gives the battle stations places to stand: the CIC 16 spots (its 6 consoles + the rest of the ring and walls + 4 round
the holo table; 14 drawn at red), main engineering 17 (every core console and Deck 7 wall station), sickbay 22 (deck3.js:
the duty station and surgery consoles, beside each biobed, the CMO's chair; 15 drawn at red). In a room with `post`
spots, people on duty take a post spot first, then any; nobody else takes post spots. Walkers' swing 0.75 when running
(the ledger doubles their pace at red), 0.6 at red otherwise. The bridge at red: 16 drawn (DMG, the XO, the second
guard). Waking 10-45 min before breakfast (was 15-25), so the morning walk to the mess spreads out (Designer's queue).
check_crew 22/23 (fast-forwards the ledger 3 min after setAlert('red'): bridge 16/16, CIC 14/14, sickbay 15/15,
engineering 12/12; the one miss is the check's look-away, changed again).

**The arboretum, part 1 (Dec 2).** js/arbor.js, RK.hero['4-arbor'] (index.html loads it after galley): the plan's box
(x -23.8..-11.5, z -11.8..11), door east. Raked gravel floor (0.25 m cells, rake lines following the pond, moss
patches), an elliptical pond (2.5 x 4.4 m: dark water, rim stones, lily pads), a stepping-stone loop path (4.0 x 7.2 m,
1.1 m wide) and a path in from the door, a low cedar bridge with red rails across the pond's waist (the pond's edge
collides except at the bridge; its rails collide), six maples (trunk, branches, a crown of leaf clusters: red, scarlet,
amber, one green; fallen leaves), four stone lanterns with lit windows, rocks, three benches facing the water; walls of
pale plaster behind a cedar screen of lit paper panels; the ceiling a daylight sky (a canvas: gradient, high clouds, the
sun's warmth in one corner) with a warm cove. Painted light (brighter in the middle). Crew: CREW_HERO['4-arbor']: three
post spots by the trees (the botanist), the benches, standing spots on the path. tools/check_arbor.py 7/7 (builds at
the door in ~80-180 ms, 21k triangles; walk in, round the loop, the pond stops you, the bridge takes you across; 83
draws and 117k triangles inside, all passes). Part 2: moving water, swaying leaves, birdsong; the gravel reads pale and
its rake lines faint under the room's bright light (tone it with Designer's notes).

**The arboretum, part 2 (Dec 2).** arbor.js: the pond's own surface mesh (arWaterMat: additive rings spreading from five
drifting drop points, a slow glint; CK_T time); the maples' crowns in their own mesh (arLeafMat: MeshBasicMaterial with
their painted colours, a vertex sway growing with height). feel.js: a 'garden' space for the arboretum (quiet hull, a
breath of air) with birdsong (R.bird: phrases of quick whistled sweeps, near and far) and a water trickle (R.trickle).
check_arbor 7/7.

## Dec 2 (session 2): top-bar helpers, Deck 4 passages, the sealed rooms opened (`a617996`, `b82328d`, `f934c09`)
- **hudx.js**: the alert chip is a button (green → yellow → red, anywhere); a corner readout (fps · D<deck> · position
  code "m S/P x", plan frame); a Note box (owner only) saving to the game page's database, collection `notes` {text, at,
  deck, pos, facing, ship, x, z, yaw, alert}, rules owner/owner; Claude replies by writing a `reply` field into the note
  (db_write update), shown under the box. "Continue where you were": the spot saved every 8 s to `data/users/<id>/place`
  and localStorage; decknav.js `go(n, {x, z, yaw})`. The game page had to go private for the database to be declared
  (declare_capabilities refuses to add db to a public page); Designer switched it. tools/check_hudx.py 8/8.
- **Deck 4 side passages** (Designer's two "weird corner" notes, also the parked "narrow openings" item): the runs
  `box [52, 86, ±9.1..±11.3]` ended just short of the inner ring's wall, which closed them off at m 85.7. Now
  `[52, 87.2, ...]` (shipgeo.js, synced to the MSD page); walked through both ways; check_plan ALL OK.
- **fitout.js**: the sealed showpiece rooms on Decks 4, 5, 6 and 9 (34) opened through the room kit: RK_FX.rooms maps
  id → kind (RK_WK entries), new pieces in the kit's atlas (sofas, armchairs, café and game tables, bar, planters, holo
  emitters, stage, altar, pews, theatre seats, music set, piano, carrels, torpedo casings and racks, treadmills, weight
  benches, dumbbells, gun racks, biobeds, targets, booths, grow beds, brig cells) and `centre` features laid out first on
  fxAxes (the tightest box round the room: rkAxes' longest wall misleads in curved bands): the pool, transporter pads,
  stage or altar at the far end with rows facing it, the firing range. roomkit.js hooks: rkLive, rkWorkKind, rkWork's
  centre, rkWorkPut's piece table, the walls' 'wet' option, an info panel per kind (no controls). tools/check_fitout.py
  (game time; DECK, WALK, ONLY): Deck 4 16/16 + walks, Deck 5 16/16, Deck 6 6/6, Deck 9 4/4; every room 39-99 draws and
  31k-190k triangles measured 3 m inside.
- **Still sealed** (Designer: tall rooms in their own pass): 4-sports, 5-sports, 5-hangar, 6-hangar, 7/8/9-deflector,
  5-impulse, 6-impulse, 8-core, 9-corebase; and 6-fusion (its door is in main engineering's aft wall; it leads on to the
  impulse room).
- crewlive.js: at most two extras stand aft on the bridge (Designer's note).

## Dec 2 (session 3): the tall rooms as real open voids (Designer's pick: "real open voids")
- **js/voids.js**: VOIDS (sports hall Decks 4-5, fighter hangar 5-6, main deflector 7-8, warp core shaft and base 8-9):
  each level is the plan's own room with its own corridor door, registered as RK.hero; since only the deck you're on is
  shown, each level's room builds the WHOLE space (vdMake: every level at deckY relative to its own), so the court shows
  from the gallery and the galleries from the court. Upper floors have an opening (vdHole: the largest rectangle inside
  both levels' outlines, trimming depth and width separately), railings with collision round it, the slab's edges, the
  lower level's ceiling cut to match; each level lit by rkShade with its own ceiling panels (and, under an opening, the
  panels above), then lifted into place; own meshes with bakeFor 'pr'. Contents: court (lines, keys, hoops), tiered
  seats, running track; four fighters on cradles over belly doors, carts, gantries with hoists, tool racks; the
  deflector generator's twin columns rising into Deck 7 with a beam; the core's lower column on its base with injectors
  and the antimatter feed (Fable's core continues above inside its own casing).
- **Main engineering's aft spaces** (VD_ENG, built once into ENGROOT by vdEngBuild from buildEng): Deck 5's aft passage
  (opening cut in the upper gallery's aft wall, eng.js engWalls), the impulse engines (two decks, opening on Deck 5,
  two chambers with manifolds rising into the gallery) and the fusion plant (opening in Deck 6's aft wall; two torus
  reactors either side of the aisle). Collision into ENG.segs/obs, names into ENG.rooms (the readout).
- **Light**: engineering's probe grid covers these sealed areas with no light in them: Deck 8's lightOut gets the core
  shaft; Decks 5 and 6 get VD_ENG_BOXES (eng.js), reaching between the decks where the impulse room is two decks tall.
  bake.js: lightOut boxes raised from four to six (uniform arrays and the shader loop).
- Checks: tools/check_voids.py (each level: walk in, every level present, draws looking into the void, railing stops
  you, the actual opening reported) sports/hangar/deflector/core all pass; tools/check_engaft.py 13/13 (Deck 6 through
  the fusion plant into the impulse room; Deck 5 down the aft passage to the impulse gallery's railing).
- Every room in the plan is now open but Deck 10 (Designer declined it) and Deck 5's coil workshop and fabrication shop
  (off the new aft passage; their doors draw as wall).
- Designer's in-game notes (Dec 2, 15:11-15:15): each holo-simulator gets a control panel by its door (fitout.js holo kind); the coffee bar's crew capacity 4, was 10 (tools/make_roster.js ven cap, roster.js regenerated; node tests 32/32). Parked for the hero phase: Transporter room 1 as Fable's transporter room plus a cargo pad, a hall panel outside each holo-simulator, the library (`bedc5bd`).

## Dec 3: Neon's upgrades patch, taken in and fixed (merged to main; notes for Neon: docs/neon-handoff.md)
- **Neon's patch** (29 files) applied as received (commit fb91d4f): a visual pass on screens, signs, walls, ceilings,
  lights, crew uniforms and idle motion, the exterior (radial hull plating, cowlings, sculpted launchers, plan-matched
  windows), stars, the planet's night side, yellow alert, the lift panels; fixes for the main engineering sign that
  covered Deck 5's aft passage, wall corner gaps in engineering, door leaves clipping, the viewscreen not redrawing with
  its performance option off. New: Transporter room 1 as a hero room (fitout.js fxHeroTport1), the two Deck 5
  engineering offices furnished (eng.js engBuildOffice), a barber and salon (4-shop03), a pool with animated water,
  room-family wall finishes and light moods, see-through hull windows in rooms and corridors.
- **Fixed on top** (Designer, Dec 3: keep as much as possible, fix what's needed):
  - Transporter room 1 and the offices: every fitting merged into one mesh per material (kit.js kitMergeGroup):
    about 300 objects to 37 meshes in the transporter room, 19 for both offices. The transporter room's three stations
    get look-at targets (its R.hitList; rkHits handles a hero room's own stations) and it is no longer listed as a kit
    room (the checks expect a kit room to be furnished from the kit).
  - No franchise insignia or names: the crew's chest badge removed (rank bar and belt clasp kept); "LCARS" off the
    corridor screens and deck labels; a franchise term and drink replaced.
  - Room screens: six 16:9 slots in the shared image (roomkit.js RK_REGIONS); each picture is drawn at 512 x 288 and
    scaled in (rkInSlot; rkMark carries the animation marks through the scale). They had been squeezed sideways.
  - Salon mirrors a pale finish (fully metallic ones drew black in the room kit's light); kit.js deck labels'
    patchMat call given its key; Deck 5's corridor change copied into docs/master-systems-display.html.
- Checks: check_plan ALL OK; node tests 32/32; check_budget all pass (Deck 6 gallery 277 to 332 draws, Deck 3 shield bay
  triangles 177k to 207k: Neon's engineering and Deck 3 detail); check_deck4 40/42 and check_deck3 38/39, the same
  failures as main (Transporter room 1's old sealed-door test; the phone-budget timing; Deck 3's built-and-shown);
  check_eng 25/25; check_engaft 13/13; check_orbit 5/5; check_fitout 16/16; new tools/check_neon.py (the transporter room 72-82 draws and
  the offices 134-145 from inside, stations, pictures).
- Still to look at with Designer (not checked): the see-through windows, the exterior's new look, and phone speed with the
  new furniture grain and pool water. Wall-corner posts grew to 20 cm and now stand at every junction: look in corridors.
