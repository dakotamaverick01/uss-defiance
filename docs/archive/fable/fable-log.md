# Fable visual pass: log

Branch `fable-visual`. Brief: docs/handoff-fable-visual.md. Newest entry first.
Designer's direction (29 Nov, after part 1): he wants the decks **rich: a lot more "stuff" to explore and interact with**,
not lighting fixes; not "lived in" (no stray cups). His reference pictures were only for how rich a room should feel, not
a design to copy. The bridge may change if a change needs it. Accent colours: "whatever looks good and makes sense".
Tapped things should mostly tell a story, with a few per room that really do something. High effort is wanted.

## Requests (for the stage C session)
- `tools/make_grok_bundle.py`'s own FILES list: add `'engdisp'` before `'engfit'` (index.html already has it; part 4).
- `shipEngineeringLayout(5)`'s bench at [140.5, -10] is drawn as auxiliary control's console (part 5), and Deck 6's `msd`
  as a briefing table with eight seats round it. If the deck-plan page names them, "Auxiliary control" and "Briefing table"
  would match what is there now.
- The lobby door on Deck 6 (as on Deck 7) is the pale standard leaf against dark walls; a dark leaf would sit better.
- A stray door-frame post of the deck shell's stands inside main engineering on Deck 7, 0.3 m in front of the forward
  wall: mesh `shell door reveals` (sector e1), a jamb at x 4.19..4.30, z 65.80..65.86, floor to 2.6 m. It was there before
  part 4 (it shows in the before picture). Part 4 builds a rib round it so it can't be seen; it would be better gone.
- The door from Deck 7's lobby into main engineering (the deck shell's standard leaf, x -1.4..-0.2 on z 65.5) is pale
  against the room's new dark walls. If the shell can give that one door the engineering look's dark leaf, it would sit
  better; part 4 puts a dark portal with blue jamb lights round it meanwhile.
- `shipEngineeringLayout(7)` doesn't know Deck 7's new floor fittings (the chief's office, crystal store, coolant tanks,
  lockers and rack on the forward wall: positions in Part 3 below). Their collision is in place; add them to the plan if wanted.
- `shipCrewLayout` (shipgeo.js) doesn't know the lounge's new floor fittings, so the deck-plan page won't draw them:
  two window banquettes (x -8.94..-8.32, z 9.2..12.2 and 18.4..21.4), four pedestal tables (x -7.78, z 9.92, 11.48,
  19.12, 20.68, r 0.32), the keepsake wall (x -6.15..-2.55, z 8.66..8.98) and the aft panel (same x, z 21.87..21.94).
  Their collision is already in place (lounge.js adds its own kitSeg / kitObs). Add them to the plan if you want it true.
- For information, not a request: on unchanged `main`, tools/check_budget.py already reports views over the handoff's
  300-draw phone figure (Deck 2: 372, Deck 6 transporter: 350, Deck 3 sickbay: 342, Deck 7 engineering: 307). The
  check's own limit is 450, so it passes. Corridor views are about 75-145 draws.

## Part 8: a walk of the whole ship, and the handoff for the global pass (30 Nov 2026) · docs and tools only
Designer asked for a critical look at the ship as a whole and agreed a plan: **Fable does the global improvements from here
(light on Decks 3-9 and one grade, culling behind shut doors, sound, doors and one screen language, the ship reacting
as one); the other session builds the remaining hero rooms.** It is written up in `docs/handoff-fable-global.md`, with
what the walk found. No ship code changes in this part.
- New in tools/ (helpers, not checks): `fable_cap.py` (pictures from a list of spots), `fable_sheet.py` (lays them out),
  `fable_draws.py` (what a budget view draws, by object and material). docs/fable/tour-spots.json is the walk;
  docs/fable/ship-today.jpg six of its pictures.
- For the other session: the global parts will change files that are yours (deckshell.js, roomkit.js, corrkit.js,
  sound.js) and shared ones (render.js, materials.js, core.js). Each part will name its files here before it starts.

## Part 7: the transporter room (30 Nov 2026) · js/tport.js
The second half of Designer's "do the CIC and transporter room ... focus on displays ... a rich ship full of stuff". Built on
part 6. The layout is shipTransporterLayout's, unchanged. The dais, the seven pads, the shroud and its ribs, the two
emitters, the beam and the cargo pad are the other session's and are as they were (so is how energize works).
- **What the room knows.** A target that follows the system she is in (`tportTargets`: the planet's surface, with the
  advice its air calls for from `SYSTEMS`, "Open air: no suits needed" or "Suits required", or a survey platform over a
  world with no surface; the convoy's lead ship astern; Meridian Station in the first system; nothing at warp). A
  numbered log that every transport adds to. A cargo manifest (its spare field coil is the one on engineering's test
  stand; the container on the pad joins it).
- **Displays.** One image for what changes only when something happens (`tportPaint`, repainted at once on `tportSig`;
  1.5 times its design size on a desktop, its own size on a phone): the pattern buffers and the target forward, the
  log aft (the three displays the plan places), a transport schedule and a cargo manifest (new boards), the chief's
  two screens, the cargo console, the operator's two wings (pads, target), an alignment bench's panels, a buffer
  rack's front (84 modules that blink in the shader), name strips, the pads' numbers, plates. One live image, 1024 x
  512, eight times a second (`tportLive`; it is `TPORT.faces[0]`): the operator's console (the pads as they lock, three
  levels, target, range, signal, advice), the notice by the dais (PADS CLEAR / STAND CLEAR with the cycle's progress),
  the pattern signal.
- **The fit-out**, one mesh per material in a `noBatch` group (lit metal, glow, a second glow that brightens as it
  energizes, the two images, glass, additive light, multiplied shade): the operator's console rebuilt (the live face,
  the notice standing behind it, a wing each side, the room's name on its back), the cargo console, the chief's desk
  (two screens, a seat), the four buffer racks (a wall of modules each, its name over it), the four lockers (windows
  onto kit, cased gear below, their names), the three wall displays framed, a portal round the door.
  New things: an **arrival arch** inside the door; a **notice post** either side of the way up onto the dais; the pads'
  numbers on the dais; the way in marked on the deck in chevrons; **conduits overhead** from each buffer rack to the
  dais's emitter and on to the cargo emitter, with bands of light; a **cargo manifest** on the starboard wall with a
  **sled** parked under it; a **first-response alcove** to port (kits behind glass, a folded litter); an **alignment
  bench** under the buffers' display; a **schedule** aft; ribs and a beam.
- When it energizes, more of the room answers: the conduits' bands, the racks' edge lights, the chevrons, the posts'
  lamps and the displays' underlines all brighten with the beam (one material, `glowK`), the notices turn to STAND
  CLEAR and count the cycle, and the log gains an entry.
- Things that do something: **Energize** and the **cargo pad** (theirs, kept first and second on `tpcon` for
  tools/check_eng.py), **Next target** (third on `tpcon`), the cargo console's own cargo button, and the chief's
  **Run a buffer check** (six seconds: the racks' lights and the signal run up, then "All four buffer racks pass").
- New stations: `tp:cargo`, `tp:chief`, `tp:buffers`, `tp:target`, `tp:log`, `tp:manifest`, `tp:schedule`, `tp:arch`,
  `tp:lockers`, `tp:med`, `tp:sled`, `tp:bench`.
- Also, in engdisp.js (it is in part 6's commit, because the CIC's boards use it): **the watch on the boards follows the ship's clock** (`shipWatch`: Alpha 0600 to
  1400, Beta to 2200, Gamma to 0600; the clock on the live panels is the player's own). Engineering's watch bill and
  duty display, the CIC's watch board and ticker and the transporter's schedule all use it (they said "Beta" whatever
  the clock read). The duty display's "5 open" work orders now agrees with the board's 7.
- Cost (tools/check_budget.py, Deck 6 transporter): 333 draw calls before, 290 after; 60,596 triangles. The room's own share is 59: the fit-out is eight meshes, and the dais's, the emitters' and the cargo pad's parts that share a material (steel, the ice-blue lines, dark trim, the hazard edging, the cargo plates) are now gathered into one mesh each with kitGeo. The other 230 are the deck round it (corridors, the shell, doors), which is the other session's.
- Checks run on parts 6 and 7 together: check_eng 25/25, check_budget (every view passes), check_deck6 29/29, check_stations (desktop and phone, no errors; all 36 CIC and transporter stations opened and every button pressed), check_sectors 22/22. One at a time, as in part 4's note. (check_stations took 31 minutes on this machine: the new stations add to its list.)
- For the other session: apply in order part 5, part 6, part 7. cic.js and tport.js now call lounge.js's builder and engfit.js / engdisp.js's helpers when they build (not when they load), so index.html's FILES order is fine as it is.
- Pictures: docs/fable/part7-transporter-before-after.jpg, part7-transporter-details.jpg (the first two energizing),
  part7-transporter-phone.jpg.

## Part 6: the combat information center (30 Nov 2026) · js/cic.js (rewritten), js/engfit.js (one line)
Built on part 5 with `main` at a2d1ba6 merged in (main had part 4 by then; the four files both sides touched were mine and
identical to part 4 there, so part 5's versions were kept). Designer: "go ahead and do the CIC and transporter room. looking
great. focus on displays and remember - we want a rich ship full of stuff". The layout is shipCICLayout's, unchanged: the
table, the six ring consoles, the six wall stations and the seven displays are where the plan puts them.
- **One tactical picture, shown everywhere** (`cicTracks`): the four ships of the convoy she is escorting (the game's own
  opening: "Freighters are formed up behind you"), Meridian Station in the first system, two neutrals, one to three
  unknowns out on the edge. The unknowns are hostile only at red alert or in the ship's own combat drill (`sim.drill`),
  when they are "SIM RAIDER 1-3" and close as the drill runs. At warp only the convoy keeps company. Nothing is random any
  more: the table, the forward display, the track table, the glass board and the count all agree.
- **Displays.** One image for what changes only with the ship's condition (`cicPaint`; cells packed into a sheet 2048
  wide, drawn at 1.5 times that on a desktop and at its own size on a phone; moved in the shader with ckMark / ckAnim,
  repainted at most every 3 s when `cicSig` changes): the forward tactical summary (sector, count, posture), force
  status, the threat board, long-range sensors, signals (the last three of `state.comms`), beam directors
  (`beamStrength`), defence (the four shield arcs), six ring consoles each with its own keys and readings, desks, name
  strips, the watch board and own-ship status aft, the chart, rack fronts, plates. And one live image, 1024 x 1024,
  drawn six times a second (`cicLive`; it is `CIC.faces[0]`): the plot (bow to the left, starboard up, so it lies true
  on the table), the track table, torpedoes and beams round by round (`sim.bays`, `sim.beams`), a ticker. The live plot
  and track table are also laid into the forward display, and the two middle wall displays are live.
- **The room** (one mesh per material in a `noBatch` group: lit metal, glow, the two images, glass, the glass boards'
  writing, additive light, multiplied shade; plus the picture's lines and dome):
  - the table, with **the picture standing over it in light**: range rings under a dome, the ship's own hull at the
    centre, every track at its bearing and range with a line down to the plot, moving with the plot under it;
  - a gantry hung over the table: a band of displays, light under it, emitters at its corners;
  - ring consoles with a tilted head toward their officer (who stands on the table's side, where crew.js puts them) and
    their name on the back; wall stations built up the wall: desk, riser, the display, cheeks, a hood with the name;
  - the forward wall filled: the summary, force status and the threat board, ribs between, processor racks in the corners;
  - aft: the watch board and own-ship status either side of a portal round the door, racks, a chart table with a lit
    chart and a lamp, a sealed arms locker;
  - **two edge-lit glass boards** between the ring and the wall stations: the track summary and an engagement tote,
    written as if by hand from behind (the same image drawn as light on smoked glass);
  - a compass let into the deck round the ring (000 at the bow), light channels before the wall stations, two ribs a
    side with a beam across, pools of light and painted shade under everything.
- Two things that really do something: the table's **Range scale** (60,000 / 240,000 / 720,000 km: the plot, the picture
  over it and the forward display all rescale), and the tactical officer's **Combat drill / Stop drill**, which is the
  ship's own drill (the same call as the bridge's weapons station), now with its raiders on the plot.
- Stations: `cictable` and `eng:cic` kept; new `cic:tao`, `tracks`, `weapons`, `sensors`, `ew`, `shipctl` (the ring),
  `cic:lrs`, `ident`, `signals`, `beams`, `torps`, `shields` (the wall), `cic:main`, `force`, `threat`, `watch`,
  `status`, `glassP`, `glassS`, `racks`, `chart`, `arms`. Their readings are the sim's where the sim has them.
- Kept for tools/check_eng.py: `CIC.faces` (now the one live image, still redrawn), `CIC.props.station` and `.wall`
  (the consoles' bodies stay instanced, six each; everything on them is in the merged meshes), the 'C' lights.
- cic.js now needs lounge.js, engdisp.js and engfit.js (their builder, pen and frames). `engFrameAt` takes a builder.
- Cost (tools/check_budget.py, Deck 7 cic): 132 draw calls before, 104 after; 28,294 triangles.
- Checks: run on parts 6 and 7 together (see part 7's entry).
- Pictures: docs/fable/part6-cic-before-after.jpg, part6-cic-details.jpg (the last two at red alert in a drill),
  part6-cic-phone.jpg.

## Part 5: main engineering's two galleries (30 Nov 2026) · js/engfit.js, js/engdisp.js, js/eng.js
Built on part 4 with `main` at f1b1879 merged in (no conflicts). Designer: "Good keep working." This is the second half of the
engineering pass he ordered: Deck 6's briefing table and Deck 5's auxiliary control (his picks from the part 3 questions),
to the same standard as Deck 7. Positions are the floor plan's throughout.
- A fourth image, C (`engPaintC`; designed at 2048 x 1024, drawn at twice that, half size on phones): the damage-control
  board (her plan with each hull zone coloured by its real state, where each damage-control team is, the eight zones as
  bars), work orders and the watch bill, auxiliary control's viewer (the system she is in from `sysCur`, own ship and
  shields, speed, heading, who has the conn), its two desks (helm, ship's systems), the briefing table's inlay, the coil
  test stand's readings, door plates. One more draw call for all three decks.
- **Deck 6, forward: the briefing end.** The damage-control board to port of the lobby door and the work orders to
  starboard (5.1 m x 2 m each), a rib at each outer end, a portal round the door. The plan's table there is now a
  sit-down briefing table: eight seats, the watch turnover's six items let into its top, a light hung over it. The two
  kiosks before the wall are low plot desks (as on Deck 7) so the boards stay in view.
- **Deck 6, aft:** a parts crib on the port wall (four bays of bins, a light under each shelf), a coil test stand to
  starboard (a spare field coil in a cradle under a scanner's arch, its readings beside it; it is work order 2308 on the
  board), two live panels on the upper injector's face. Beside the port stairwell, three wall repeaters (fusion, fuel,
  structural integrity: systems with no station on this deck), a bay each between the ribs.
- **Deck 5: auxiliary control**, port side forward. The plan's bench there is its console (`auxcon`: eng.js hands it
  over): helm and ship's systems on a tilted head, a row of repeaters, two seats. Its viewer is on the port wall before
  it (3.2 m x 1.5 m), its floor marked out with a line of light, a light bar over it.
- **Deck 5, over the core:** a collar and a ring on eight arms where the core meets the ceiling, and a gantry of beams
  across and along the well round it. It is what you see looking up from Deck 7.
- All three decks now share `engRibs` (ribs with a line of light, a beam from each across the ceiling; none where a
  stair climbs through), `engPipes` (pipe runs on hangers), `engPortal`, `engBoard`; `EF_RIBS` and `engKeepOut` are per
  deck. Light channels in the deck before the wall stations on Decks 5 and 6.
- Two things that really do something (the rest are readings and a note): the briefing table's **Next item** steps the
  turnover on its inlay; auxiliary control's **Take the conn here (drill)** turns its viewer and the conn reading over
  to auxiliary control and back, with a call from Engineering. Neither changes the ship's state.
- New stations: `eng:brief`, `eng:dcboard`, `eng:orders`, `eng:crib`, `eng:coil`, `eng:aux`.
- Cost (tools/check_budget.py): Deck 7 engineering **289 draws** (288 before), 122,000 triangles; Deck 6 gallery 264
  draws, 125,000 triangles (limit 450 / 450,000).
- Memory on phones: images B (the master display) and C are now painted at their design size there (2048 px wide), not
  painted at twice that and halved, so a phone holds no large canvas it only shows half of. A is as in part 4.
- Seats: the briefing table's eight and auxiliary control's two are obstacles (kitObs), not places to sit.
- Checks run on this part: check_eng (25/25) and check_budget (15/15) on the final code, each run alone; check_deck6 and
  check_deck5 (29/29 each), check_sectors (22/22), check_stations (desktop and phone: 162 stations, 41 of them
  engineering's, no errors) on the code as it stood before two last small changes (the crib's sign moved under the cable
  tray; images B and C drawn at their design size on phones, below). Phone size (844 x 390) looked at after those.
  Note for whoever runs the checks: on the 8 GB test machine a page now and then dies ("Target crashed") when two or
  three checks run at once; every one passes run alone.
- Pictures: docs/fable/part5-galleries-before-after.jpg, part5-galleries-details.jpg, part5-galleries-phone.jpg.

## Part 4: main engineering as a hero room, Deck 7 and the core (30 Nov 2026) · js/engdisp.js (new), js/engfit.js (rewritten), js/eng.js, index.html
Built on `main` at 8b14ea3 (parts 1-3 merged there; the branch was rebuilt on it first). Designer: "a serious pass on main
engineering. Displays are key ... a hero space like the bridge." He chose: a **dramatic** light (darker room; the core,
the screens and the edge lights carry it), stations **reshaped where they stand** (the floor plan's positions kept), all
three signature pieces (the ship in light over the table, a ring of gauges on the core's rail, a wall-sized master
display), and **Deck 7 and the core first**; the two galleries' own fit-out (briefing table, auxiliary control) is next.
- Two files now. `engdisp.js` is what every screen shows and how it is painted; `engfit.js` is the geometry. Load order:
  `'engdisp', 'engfit'` (index.html has it). Without both, eng.js builds the room as it did before part 3.
- Displays (`engdisp.js`): three images. A, 4096 x 2048, **full size on phones too**: each of the 22 systems' main
  display at 576 x 324 (twice part 3's detail: block column, title bar, a primary reading and three more, the system's
  own diagram, a bar strip, a figure table), eight status columns, the hoods' name strips, touch strips, the core
  ring's gauges, small faces, banners, plates. B, 4096 x 896 (halved on phones): the master systems display, the real
  hull cut through from the side with her decks and what is on them, the plan with the shield arcs, a status table and
  zone bars. L, 1024 x 512, redrawn a few times a second: four live panels (core output trace, power taps, shields and
  hull, ship's clock and orders); it is the one entry in `ENG.faces`. A and B move in the shader (ckMark / ckAnim) and
  are repainted only when the ship's condition changes, at most every 3 s (a repaint re-sends A; on a phone that is a
  short hitch when, say, the alert changes while you stand in engineering). Memory: A is about 45 MB on the graphics
  card with its smaller copies; to halve it on phones, make `ED.A.t` with `tex(A)` in `engDispInit`.
- Stations (`engStationsBuild`, all three decks; eng.js hands over the kinds in `EF.owns` with their places, and no longer
  draws them): wall stations are a kick with a line of light, a body, a sloped touch desk, a riser with a main display
  and a status column, cheeks with lit edges, and a hood carrying the system's name with a light under it. Core and rail
  consoles are a pedestal with a tilted head. Kiosks are two-sided (Deck 7's are low plot desks so the wall display
  behind stays in view). The situation table shows the cutaway under glass. The chief's desk has two screens on arms.
  Every one has a pool of light and painted shade on the deck. Who shows what is unchanged from part 3 (`engAssign`).
- Deck 7 (`engFit7`): the **master systems display** fills the forward wall to starboard of the door (9.4 m x 2 m, two panels of one picture either side of a rib); the
  damage-control and duty boards and four suit lockers to port; a dark portal with blue jamb lights round the lobby door.
  **The ship in light** turns over the situation table: her real hull from `shipHull`, the nacelles, spars and pod, in
  lines with a faint skin, the core marked inside her (it goes red at red alert). **The core ring**: 24 gauges on the
  rail, tipped out to whoever stands there. Round the core, a cage of eight struts from the pit to Deck 5's ceiling
  with ring trusses, field-coil blocks and feeds into its foot. Eleven structural ribs on the long walls with a line of
  light down each and a beam across the ceiling (`EF_RIBS`; `engKeepOut` keeps eng.js's pilasters and wall boxes off
  them and off the forward wall). Pipe runs on hangers under the ceiling. The chief's glass office, crystal store and
  coolant tanks are kept from part 3, the office now with a wall of screens (two live). Light channels let into the
  deck; a blue ring at the rail. The parts rack and the zone signs of part 3 are gone (the hoods name each station).
- Light and surfaces (set at the top of engfit.js, so they go with it): the ceiling panels are slim strips at half
  their strength (`ENG.dim` 0.5, read by eng.js for the 'R' lights on all three decks), the core's light is up
  (`ENG.coreK` 1.45), each station's amber is up; eng.js's painted metals (ENGM.cab, dark, slab, ceil) get surfaces.js's
  world-mapped detail (no edge wear); the deck plate is rougher and darker (roughness 0.14 -> 0.3), which ends the
  blotchy mirror of the ceiling. The plasma's pulses now run in to the reaction drum from above and below. No new
  real-time lights; the probe grid is the same one, computed from the same list.
- Stations: `eng:s:<KEY>` as before (two per kiosk), plus `eng:s:MSD`, `eng:holo`, `eng:ring`; `eng:crystals`,
  `eng:coolant`, `eng:lockers`, `eng:chief` kept. All are readings and a note; nothing to operate.
- Cost: the whole fit-out is one mesh per material in a `noBatch` group under ENGROOT (lit metal, glow, images A, B and
  L, glass, additive light, multiplied shade) plus the hologram's two. tools/check_budget.py, Deck 7 engineering:
  **297 -> 288 draws**, about 107,000 triangles (limit 450 / 450,000).
- Not done, said plainly: no moving shadows and no bake (ruled out by the brief); no stools; the galleries (Decks 5 and
  6) have the new stations and light but not yet their own fit-out; the crew figures are untouched (Designer: later).
- Checks run on this part: check_eng (25/25), check_budget (all 15 views pass; Deck 7 engineering 288,
  Deck 6 gallery 263), check_deck6 and check_deck5 (25/25 each), check_sectors (19/19), check_stations (desktop and phone:
  156 stations, 35 of them engineering's, no errors). The first check_stations run lost its page ("Target crashed") while
  three browsers were running on the test machine at once; run again with two, it passed. Phone size (844 x 390) looked at.
- Pictures: docs/fable/part4-engineering-before-after.jpg, part4-engineering-details.jpg, part4-engineering-phone.jpg.

## Part 3: main engineering, displays (all three decks) and Deck 7's fit-out (29 Nov 2026) · js/engfit.js (new), js/eng.js, index.html
Built on `main` at 87b029b (merged into fable-visual first; the one clash was index.html's FILES: keep 'roomkit' and add
'lounge', 'engfit' after 'mess'). Designer: "focus specifically on the displays ... not functional, but logical"; he chose a
glass office for the chief on Deck 7, a briefing table on Deck 6 (not built yet), amber on black, Deck 7 first.
- Displays: every console now shows a named system (22 in `ENG_SYS`) with its own diagram and four readings taken from
  the ship's real state (speed, alert, sim.js reactor, shields, zones, teams, torpedoes); the outlines are shipSide /
  shipPlan. One 2048-square image, full size on phones, one merged mesh for about fifty screens on all three decks
  (eng.js hands engfit.js every ENGM.face / face2 / msd part; without engfit.js the old three faces still work). They
  move in the shader (ckMark / ckAnim) and are repainted when the ship's state changes (2 s at most). `ENG.faces` is now
  one live canvas (the core's output trace). Tap any console: stations `eng:s:<KEY>` (readings only, nothing to operate).
- Who shows what (`engAssign`): Deck 7 starboard, fore to aft: computer core, power distribution, fusion, impulse, warp
  field, port nacelle, starboard nacelle, fuel; port: life support, atmosphere and water, then shields, deflector,
  structural integrity; round the core: reaction control, containment, coolant, injectors and crystals. Galleries:
  secondary systems on 6, weapons power and drive on 5.
- Deck 7 fit-out (`engFit7`): the chief's glass office round the existing desk (x -7.7..-3.5, z 70.9..74.3, door to
  starboard); the master systems display (a cutaway of the real hull with its decks) and the damage-control and duty
  boards on the forward wall; four suit lockers; a parts rack; six zone signs; banners on the gallery's edge; the live
  trace on the injector; a crystal store (7.2, 83); two coolant tanks (-7.3, 86.3 / 88.7); painted floor lines; status
  lamps round the reaction drum. The situation table now reads from the door's side.
- The core: its plasma runs faster and brighter at warp, slower at rest (`engFitFrame`), and the floor pool breathes.
Numbers: Deck 7 engineering view 306 -> **297 draws** (76k -> 86k triangles); Deck 6 gallery 283 -> 274. The upper
injector housing is now drawn as the lower one (two draws fewer; it gains an amber line).
Checks: check_eng 25/25, check_budget pass, check_deck6 25/25. check_stations was still running when this was written
(not confirmed for the new stations). Not run: check_deck5, check_sectors, check_deck2/3/4, check_lifts, check_hull, check_walk.
Pictures: docs/fable/part3-engineering-before-after.jpg, docs/fable/part3-engineering-details.jpg.
Not done / rough: Decks 5 and 6 have the new displays but no fit-out yet (briefing table on 6 is Designer's pick); the
deck-plate floor's blotchy reflections; the "plain grey cone" I mentioned to Designer is the aft plasma pipe seen end on, left
as it is. Deck build time on the check machine was about 1.7 s before this part and about 2.0 s with it; the displays'
image is now painted at load, not at build.

## Part 2: the crew lounge, rebuilt as the showpiece (29 Nov 2026) · js/lounge.js (new), js/mess.js, index.html
The template for the rooms to come. mess.js keeps the lounge's outline, walls, glass wall and layout collision;
`loungeBuild` (lounge.js) builds everything inside it. Read lounge.js's header first.
What is in the room now:
- Architecture: two white portal ribs with lit edges (three zones), light trays over the two window lounges, a timber
  slat canopy with light behind it over the bar, a nine-panel luminous ceiling over the middle, a polished stone floor
  with brass inlay round the bar, a stone-and-brass medallion (crest, name, motto) under the game table, rugs.
- The bar: counter fronted in backlit amber stone behind bronze fins, stone top, brass rail, taps, lamps, pendants, a
  rack of hanging glasses, five stools, and a back bar of three lit arches with about 45 bottles and a brass clock
  (set from the real time when the deck is built). A bartender.
- Window booths (oxblood banquettes, pedestal tables with lamps), navy sofas and tan armchairs, lit bookcases, a keepsake
  wall (a model of the ship as exterior.js draws her, a globe of Kessra IV, the deck league cup, a glowing crystal, a
  sextant), the ship's bell, a music console, the quiz board, hull plate 0001, an orrery turning over the game table,
  three framed star charts in the passage.
- 15 stations (was 2). Things that do something: order a drink (a glass appears; hand it back and it goes), the
  lighting panel by the door (Day / Evening / Night watch: the room really dims and warms), strike the bell (the right
  number of bells for the time), play a track, answer the quiz, turn the orrery to another system or to where the ship
  is, borrow a book, take a sextant sight. The rest tell a short story.
How it is built (reuse this):
- `loungeBuilder()`: buckets of triangles per material with a colour per vertex, so the whole room is one mesh per
  material: 12 materials, about 14 draws, in a `noBatch` group (batch.js would drop the vertex colours). One 2048x1024
  image (`LG.atlas`) holds every rug, picture, screen, label and light gradient; `LG.atlas.redraw(cell)` repaints a
  screen. Palette `LG_PAL` is in linear albedo (the deck's even light is strong: a mid-tone is 0.05-0.1).
- Light is faked: unlit glowing surfaces, additive pools of light (`pool`), shading in the vertex colours (the carpet
  darkens under furniture and along walls). `loungeFrame` (from messFrame) turns the orrery, fades the lighting scene by
  tinting the room's own materials, and gives the glow the alert colour (it pulses red at red alert).
Numbers: the lounge view went from 218 draws / 62k triangles to **180 draws / 106k triangles** (the old furniture cost
about 80 draws; the new room about 14 plus crew). The lounge itself is about 55k triangles and builds in about 160 ms on
the check machine (Deck 4 as a whole: 957 ms here; not measured before this part, so treat the split as unknown).
Checks (all pass): check_deck4 26/26 (incl. "under 300 draws from where you stand": 255), check_budget, check_sectors
19/19, check_stations (all 15 lounge stations opened and every button pressed, desktop and phone, no errors).
Not run: check_deck2/3/5/6, check_eng, check_lifts, check_hull, check_walk (untouched since part 1's runs).
Pictures: docs/fable/part2-lounge-before-after.jpg, docs/fable/part2-lounge-details.jpg.
Known rough edges: crew figures don't dim with the evening / night scenes (their materials are shared ship-wide); the
lounge's walls behind the fittings are still the plain 'mess' wall; the old `D4.lights` / `D4.coves` entries for the
lounge are gone (nothing read them: Deck 4 uses the even light); the gym is untouched.
Next (suggested): Designer reviews the lounge on his phone and says what to push further; then roll the same kit through
the gym and passage, then Deck 2 (props and materials only, to keep the bake), sickbay, engineering, CIC, transporter.

## Part 1: corridors, Decks 4-9 (29 Nov 2026) · js/corrkit.js only
What changed (all in the shared detail image, CK.atlas, plus one thin new mesh):
- Saucer upper wall colour `#a49c8f` -> `#8d8371` (it was washing out to near-white; the trim and panels now read).
- Panels have more depth: stronger bevels (`inset`), a shadow under each panel's head and left edge, a light catch on
  its sill, more tone difference from panel to panel.
- The cove under the cornice now lights the top of the wall (a warm wash that falls off toward the rail) in place of a
  dark band; frames get the same; the foot of the lower band catches the kick strip.
- New: `corridor kit shade`, one see-through mesh per sector (material `A.shade`, atlas cell `SHADE` with sub-cells
  `GLOWF` and `AOC`): a pool of light on the floor beside every kick strip with a dark contact line at the wall's foot,
  and shade where the ceiling meets the cornice. It is in `stripMats`, so it follows the alert colour. Cost: +1 draw per
  visible sector, 4 triangles a bay, no lights.
Where to look: any corridor on Decks 4-7, e.g. Deck 4 outer ring by Arrivals; Deck 6 spine at the m 100 bulkhead.
Pictures: docs/fable/part0-survey.jpg (the ship before any change), docs/fable/part1-corridors-before-after.jpg.
Checks (all pass): check_sectors 19/19, check_budget, check_deck4 26/26, check_deck5 20/20, check_deck6 23/23,
check_eng 25/25. Not run this part: check_deck2, check_deck3, check_lifts, check_hull, check_stations, check_walk
(their files weren't touched).
Known rough edges: the floor pool and ceiling shade stop square at a span's end (at doors); the ceiling itself and the
engineering deck plate are unchanged (the floor and ceiling meshes are built in deckshell.js; `corrKitCeil` and
`ENGM.floor` are the places to work).
Next (suggested): Part 2 the overall picture (exposure deck to deck: Deck 2 dim and brown, sickbay blown out), or the
near-black Lift 2 lobbies on Decks 5-7; then ceiling detail via `corrKitCeil`.

## From the other session (Nov 30): red alert, shared files touched
- `js/render.js`: the red-alert pulse is slower (`Math.sin(elapsed * 2.0)`, was 4): Designer chose "dim, red pulse" (a slow
  breath). Everything driven by that `k` (stripMats, slotMats, MAT.wall, bakeLevels, d3Alert) breathes at the new rate.
- `js/ui.js` setAlert calls `ckAlertApply(a)` (corrkit.js): corridor screens and the standard rooms' screens show a
  RED ALERT banner at red. `js/sound.js`: a new, lower klaxon (same `klaxon(cycles)` / `klaxonStop()`).
- If a hero room's displays should show the same banner, `ckAlertPaint(g, x, y, w, h, keepAlpha)` paints it on any canvas.
- (Nov 30, later) The red-alert change-over (Designer: "clunk, then a red wave") and red-alert screens are in corrkit.js
  (RA, RA_U, raPatch: a patchMat 'ra' on every glowing material, raAmb() for the room light, raFrame from
  ckAlertFrame; ckScreensRed redraws each deck's screen image by kind: deck maps with a route to the nearest lift,
  directories as a Condition Red board, system screens as tactical status), roomkit.js rkAlertScreens (the atlas's
  screen and sys regions as red boards) and render.js (bakeLevels at red multiplied by raAmb()). These files are
  yours now under Designer's new split; Designer chose "ours now, brief Fable" for the bridge and hero rooms: the same
  red-alert look (CK_SCR_PAL.red, ckScrBoard) and the change-over (raPatch on their glowing materials) would match.

## From the other session (Nov 30): hero rooms on the kit's door (roomkit.js, small)
- `js/roomkit.js`: `RK.hero` (room id → builder). `rkLive(s)` is also true for a room in it, so its door is a kit door
  (slides as you walk up), and `rkBuildRoom` calls the builder instead of the standard fill (floor, ceiling, walls,
  furniture, rkInteract are skipped). A builder gets `(R, B, M)`, may put things in `B` like any room, and returns its
  own meshes; they join `R.g` (drawn only while the door is open or you're inside) and count in `R.tris`. Nothing
  else in roomkit changed. First user: `js/bowmess.js` (the bow mess hall, 4-mess).
- `js/mess.js` (Deck 4): messFloor asks `bmFloor` (the hall's window lounge is a 0.2 m step), messFrame calls
  `bowMessFrame` (the hall's glow takes the alert's colour and raAmb()).
- For your culling pass: standing in the mess hall's window lounge looking aft, the deck draws about 520 calls (the
  corridors and rooms behind the hall's back wall are in view and drawn). The hall itself is 11 draws.
