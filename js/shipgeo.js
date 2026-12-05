// USS Santa Fe · shipgeo.js
// The ship's shape in metres, shared by the bridge's master systems display (screens.js), the exterior model
// (exterior.js) and the deck-plan page (docs/master-systems-display.html, which carries an identical copy).
// Edit the page copy, then paste the block here. Files share one global scope and load in order (see index.html).
'use strict';

// SHIPGEO-BEGIN (shared verbatim with js/shipgeo.js; tools/check_plan.py keeps the two copies identical)
// The ship in metres: m = metres from the bow (0) to the stern (200), equal to the 3D z + 64; d = depth below the top of
// Deck 1 (Deck n spans 3.5(n-1) to 3.5n, negative is above); z = across the beam in the plan view, starboard negative.
// The form is a swept saucer: a lens-shaped saucer forward flowing into a slim engineering body aft, nacelles just above
// the saucer on swept pylons, and a rollbar over the back carrying the weapons pod. The hull's side and plan outlines
// (top, bottom, halfBeam) are worked out from the saucer and engineering parameters below, after the object.
// the shuttlebay's outline (plan [m, x]): the same on its two levels, Decks 7 and 8, narrowing aft with the hull
const SHUTTLEBAY_POLY = [[166.1, -10.8], [178, -10.6], [188, -9.9], [194, -9.2], [199, -8.2], [199, 8.2], [194, 9.2], [188, 9.9], [178, 10.6], [166.1, 10.8]];
const SHIPGEO = {
  // the saucer: a lens centred mc m from the bow (half-length L, half-beam W) with its mid-plane at depth dc; up and dn
  // are its half-thickness above and below at the centre; pn shapes the plan, n the cross-section. The top half has its own
  // shape (top): a broad, nearly flat back so Deck 3 has full headroom out to about 30 m from the centre (Nov 27): half-
  // thickness up, cross-section exponent n, and along the length (1 - q^qa)^ge (q = 0 at the centre, 1 at the bow or the
  // aft edge). Its centre stays below Deck 2's floor (depth 7.0), so the spine still sits on it.
  saucer: { mc: 58, L: 58, W: 50, up: 6.9, dn: 7.0, pn: 2.3, n: 2.25, dc: 15, top: { up: 7.45, n: 3.5, qa: 6, ge: 0.8 } },
  // the engineering body: half-beam, top depth and bottom depth along the ship (smooth curves); n shapes its section
  eng: { w: [[90, 0], [94, 6.8], [102, 10.6], [128, 13], [170, 12.2], [194, 9.9], [200, 8.4]], t: [[90, 15], [95, 10.2], [100, 7.6], [104, 6.8], [150, 6.8], [200, 15.5]],
    b: [[90, 15], [94.5, 23.5], [100.5, 29.5], [112, 33.2], [182, 34.5], [194, 33.4], [200, 30.5]], n: 2.4 },
  // the officers' spine on the saucer's back, faired round the rooms of Decks 1 and 2: a rounded body over Deck 2 and a
  // broad, low bridge module over Deck 1. Each is a superellipse across the beam about the centreline: half-width w and
  // top depth t along the ship (smooth curves), centre depth c, depth reach below the centre dn, exponent n. The two
  // merge with a soft fillet (k: higher is sharper). Its side and plan outlines (spineTop, spinePlan, pod) are worked
  // out after the object.
  spine: { k: 6,
    body: { w: [[49, 0.3], [53, 7.6], [59, 10.2], [93, 10.2], [98.5, 7.4], [102, 0.3]], t: [[49, 8.7], [53, 5.4], [58, 2.7], [96, 2.7], [99.5, 5.2], [102.5, 9.0]], c: 9.0, dn: 3, n: 3.2 },
    bridge: { w: [[53, 0.3], [56, 6.0], [59, 9.4], [63, 14.0], [67, 16.1], [72, 16.2], [78, 13.4], [83, 0.3]], t: [[53, 3.0], [55.8, 0.3], [59.5, -0.95], [75, -0.95], [79.5, 0.6], [83, 2.9]], c: 2.6, dn: 2.0, n: 4.2 } },
  // the rollbar: feet on the saucer's back at m foot[0], foot[1] m out to each side; it arches up and back to its crown
  // over m crown at depth top. The weapons pod rides the crown (m from, to; centre depth d; half-width w, half-height h),
  // with torpedo launchers [from m, to m, out, d, half-width, half-height]: two firing forward, one aft
  rollbar: { foot: [108, 20], crown: 128, top: -0.6 },
  wpod: { m: [114, 152], d: -3.4, w: 6.0, h: 3.0 },
  launchers: [[112.6, 119.4, -2.45, -3.3, 1.5, 1.05], [112.6, 119.4, 2.45, -3.3, 1.5, 1.05], [147.6, 153.6, 0, -3.3, 1.7, 1.1]],
  // nacelles just above the saucer: profile = [metres from the front, half-height]; w = width over height
  nacelle: { m0: 110, d: 10.2, z: 40, w: 0.88, n: 2.2, prof: [[0, 0], [0.5, 1.2], [2.5, 2.4], [8, 3.15], [18, 3.6], [60, 3.6], [72, 3.25], [82, 2.3], [88, 1.0], [90, 0]] },
  // the swept pylons out to the nacelles: side view [m, d] and plan [m, out], leading root, trailing root, trailing tip, leading tip
  spar: [[134, 16.4], [160, 17.4], [172, 10.6], [148, 10.6]], sparPlan: [[134, 11], [160, 11], [172, 38.2], [148, 38.2]],
  lifts: [[70.2, 72.5, 1, 6, 'LIFT 1'], [124, 129, 3, 10, 'LIFT 2']], core: [140, 152, 6, 10],
  // rooms[deck-1] = [from m, to m, name, status (w walkable, n next, p planned), kind (w command, l living, s systems,
  // x weapons, e engineering), side ('' full, 's' starboard, 'p' port), note]
  rooms: [
    [[58, 70.2, 'Main bridge', 'w', 'w', '', 'Command chair, flight, ops, tactical, science, engineering and comms stations, the situation table and the viewscreen.'], [70.2, 72.5, 'Turbolift 1', 'w', 's', '', 'Forward lift. Runs Decks 1 to 6.'], [72.5, 77, 'Conference room', 'w', 'w', '', 'Senior staff briefings and battle honors, aft of the bridge.'], [77, 80, 'Ready room and head', 'w', 'w', '', 'The captain’s office off the bridge’s starboard aft corner; the head is to port.']],
    [[54.5, 58.8, 'Forward sensor and comms arrays', 'p', 's', '', 'Long-range sensor pallet and subspace antenna at the front of the spine.'], [58.8, 66.8, 'Captain’s quarters', 'w', 'l', '', 'Day cabin, sleeping cabin and a small galley, directly under the bridge.'], [66.8, 70.2, 'Lift 1 lobby', 'w', 'w', 'p', 'Where the lift doors open, with the deck directory.'], [70.2, 72.5, 'Lift 1', 'w', 's', 'p', ''], [72.5, 79, 'First officer’s quarters', 'w', 'l', 'p', 'Port viewport, desk, galley niche and a sleeping cabin aft.'], [79, 84.5, 'Officers’ passage', 'w', 'l', 'p', 'Runs aft along the wardroom’s port side to the lounge.'], [84.5, 88.5, 'Pod capacitors', 'p', 'x', 'p', 'Sealed, red-tagged bank that feeds the weapons pod.'], [66.8, 80.4, 'Senior officers’ cabins', 'w', 'l', 's', 'Two department heads’ cabins off the officers’ corridor, each with a desk and a galley.'], [81, 88.5, 'Officers’ wardroom', 'w', 'w', 's', 'Where the officers dine; double doors aft open into the observation lounge.'], [88.5, 95, 'Observation lounge', 'w', 'l', '', 'The officers’ lounge and bar at the aft end of the spine: a 10 m window looking back over the ship’s back to the rollbar and its weapons pod, with a nacelle out to either side.']],
    [[30.2, 39, 'Officers’ quarters', 'p', 'l', '', 'Junior officers’ cabins (singles about 4 x 5 m, a few doubles about 5.5 x 5.5 m) round the ring and along the spokes.'], [41.4, 56.8, 'Forward shield generator', 'p', 's', '', 'Twin generator bays either side of the forward spoke; feeds the forward shield arc.'], [59.2, 66.2, 'Sickbay', 'p', 'l', 'p', 'Eight beds, surgery and an isolation ward, under the captain’s quarters; its doors open off the Lift 1 lobby so casualties reach it fast.'], [66.3, 70.2, 'Lift 1 lobby', 'p', 'w', 'p', 'Where Lift 1 opens, on the aft spoke, between sickbay and the medical lab.'], [70.2, 72.5, 'Lift 1', 'p', 's', 'p', ''], [59.2, 74.6, 'Medical lab and morgue', 'p', 'l', 's', 'Across the lift lobby from sickbay: the lab, medical stores and the morgue.'], [77, 90.5, 'Officers’ quarters', 'p', 'l', '', ''], [100.2, 110, 'Officers’ quarters', 'p', 'l', '', ''], [110.1, 124, 'Computer core, upper', 'p', 's', '', ''], [124.1, 129, 'Damage control station', 'p', 's', 'p', 'Repair crews’ lockers and the deck’s damage control panel, opposite Lift 2.'], [124.6, 128.4, 'Lift 2', 'p', 's', 's', 'Aft lift. Runs Decks 3 to 10.'], [129.1, 140, 'Pod feeds and torpedo magazine', 'p', 'x', '', 'Torpedoes and power ride up the rollbar to the weapons pod from here.'], [140.1, 150, 'Crew quarters', 'p', 'l', '', '']],
    [[5.8, 20.5, 'Mess hall', 'p', 'l', '', 'The forward lounge, windows across the whole bow: about 250 seats, the bar, a stage for the band.'], [20.5, 26, 'Galley', 'p', 'l', '', 'Hot line, bakery, prep, scullery.'], [28.5, 33, 'Restrooms (sports hall)', 'p', 'l', 'p', ''], [28.5, 33, 'Sports equipment store', 'p', 's', 's', ''], [33, 49.8, 'Sports hall gallery', 'p', 'l', '', 'A running track and seats round the court below (the court is on Deck 5; the hall is two decks tall).'], [52, 68.8, 'Transporter room 1', 'p', 's', 'p', 'And away-team prep: one ride from the bridge (the old mess hall’s space).'], [52, 70.3, 'Transporter room 1', 'p', 's', 's', 'And away-team prep: one ride from the bridge (the old mess hall’s space).'], [68.8, 70.3, 'Lift 1 landing', 'n', 'w', 'p', 'Where Lift 1 opens: Transporter room 1 forward (the built mess hall until stage B), the crew passage aft.'], [70.3, 72.5, 'Lift 1', 'n', 's', 'p', ''], [70.3, 86, 'Gym', 'n', 'l', 's', 'Starboard of the crew passage: treadmills and bikes facing a screen, rowers, weights, a sparring mat and bags, lockers.'], [72.8, 86, 'Crew lounge', 'n', 'l', 'p', 'Port of the crew passage, aft of Lift 1: a bar along the outer wall, sofas, a game table, books, star windows.'], [86, 90, 'Docking port, port', 'p', 's', 'p', 'Airlock and docking ring in the saucer rim, with a guide-light array round it.'], [86, 90, 'Docking port, starboard', 'p', 's', 's', 'The starboard twin of the port docking ring, joined to it by a cross corridor.'], [90, 99, 'Holo-simulator 3', 'p', 'l', 'p', ''], [90, 99, 'Holo-simulator 1', 'p', 'l', 's', 'Combat and flight training.'], [101.3, 110, 'Aft sensors and the comms array room', 'p', 's', 'p', ''], [101.3, 110, 'Auxiliary power core', 'p', 'e', 's', 'Backup power for the saucer if main engineering’s feed is cut.'], [110, 124, 'Computer core, middle level', 'p', 's', '', ''], [124.8, 128.5, 'Lift 2', 'p', 's', 's', ''], [131.8, 166, 'Aft shield generators', 'p', 's', '', 'The forward pair are on Deck 3.'], [168.3, 176.3, 'Spares and tool crib', 'p', 's', 'p', ''], [168.3, 176.3, 'Engineering stores', 'p', 's', 's', '']],
    [[3.5, 13.5, 'Forward torpedo room', 'p', 'x', '', 'Tubes 1 and 2 in the saucer’s leading edge.'], [13.8, 26, 'Torpedo magazine', 'p', 'x', '', '24 rounds and a workshop; a hoist down to torpedo loading on Deck 6.'], [28.5, 33, 'Restrooms (sports hall)', 'p', 'l', 'p', ''], [28.5, 33, 'Court equipment store', 'p', 's', 's', ''], [33, 49.8, 'Sports hall', 'p', 'l', '', 'A full basketball court, two decks tall; also the marines’ drill hall.'], [52.3, 68, 'Fighter hangar, upper level', 'p', 'x', '', 'The crane gallery; its floor and belly doors are on Deck 6.'], [70.3, 72.5, 'Lift 1', 'p', 's', 'p', ''], [72.8, 86, 'Ship’s security office and main armory', 'p', 'x', 'p', ''], [72.8, 77.5, 'Restrooms', 'p', 'l', 's', ''], [77.8, 86, 'Mail and parcel room', 'p', 's', 's', ''], [90, 99, 'Air handling and power distribution', 'p', 's', 'p', ''], [90, 99, 'Gym 2', 'p', 'l', 's', 'The berthing deck’s gym: cardio, weights, a stretching floor.'], [101.3, 110, 'Cargo bay 1', 'p', 's', '', 'A cargo transporter, a freight lift to Deck 6.'], [110, 124, 'Computer core, lower level', 'p', 's', '', ''], [124, 129.5, 'Lift 2 lobby', 'n', 'w', 'p', 'Lift 2’s landing, opening aft into engineering.'], [124.8, 128.5, 'Lift 2', 'n', 's', 's', ''], [129.8, 136, 'Engineering offices', 'n', 'e', '', 'Two offices either side of a short passage to the upper gallery.'], [136, 156, 'Main engineering, upper gallery', 'n', 'e', '', 'Catwalk ring around the top of the warp core.'], [156.3, 186, 'Fabrication shop', 'p', 'e', 'p', 'Replicator-forge and machine tools.'], [156.3, 186, 'Nacelle coil workshop', 'p', 'e', 's', ''], [186.3, 194.3, 'Impulse engines', 'p', 'e', '', 'The upper level; two decks tall.']],
    [[26.5, 39.3, 'Torpedo loading', 'p', 'x', '', 'The magazine hoist and the warhead store.'], [41.5, 52.3, 'Hangar ordnance and the pilots’ ready room', 'p', 'x', '', ''], [52.5, 68, 'Fighter hangar', 'p', 'x', '', 'Four fighters on launch cradles over the belly doors (two decks tall).'], [69.8, 74.8, 'Hangar launch control', 'p', 'w', 's', ''], [70.3, 72.5, 'Lift 1', 'p', 's', 'p', 'Its lowest stop.'], [77, 89.8, 'Bulk stores and cargo bay 2', 'p', 's', 'p', 'Food, parts, medical.'], [77, 89.8, 'Reclamation plant', 'p', 's', 's', 'Refuse becomes replicator stock.'], [95, 110, 'EVA prep', 'p', 's', 'p', 'Suits and an airlock to the hull.'], [95, 110, 'Escape pod bay', 'p', 's', 's', 'Eight pods, launched down through the keel.'], [112.3, 124, 'Transporter room', 'n', 's', '', 'Forward of the Lift 2 lobby, over the CIC: the personnel platform, the cargo pad and the pattern buffers.'], [124, 129.5, 'Lift 2 lobby', 'n', 'w', 'p', 'Lift 2’s landing, opening aft into engineering.'], [124.8, 128.5, 'Lift 2', 'n', 's', 's', ''], [129.5, 166, 'Main engineering', 'n', 'e', '', 'The gallery level round the atrium: the warp core rises through the opening in its floor.'], [166.3, 186, 'Fusion plant', 'p', 'e', '', 'The ship’s “boilers”: auxiliary power.'], [186.3, 200, 'Impulse engines, lower level', 'p', 'e', '', '']],
    [[95.8, 108, 'Main deflector', 'p', 'e', '', 'The generator’s upper level (three decks, 7-9).'], [108.3, 112, 'Deflector control', 'p', 'w', '', ''], [112.3, 124, 'Combat information center', 'n', 'x', '', 'Deep in the engineering hull: the room that tracks every contact, with a big plot table and weapons and sensor operators. Lift 2 is next door.'], [124, 129.5, 'Lift 2 lobby', 'n', 'w', 'p', 'Lift 2’s landing, opening aft into engineering.'], [124.8, 128.5, 'Lift 2', 'n', 's', 's', ''], [129.5, 166, 'Main engineering and warp core', 'n', 'e', '', 'The main floor: the warp core stands in a three-level atrium, the ship’s power plant.'], [166.3, 199, 'Shuttlebay, gallery level', 'p', 's', '', 'The upper half of the two-deck bay: the flight control booth and a catwalk round the walls.']],
    [[99.3, 104, 'Main deflector, middle level', 'p', 'e', '', ''], [104, 116, 'Phaser capacitor banks', 'p', 'x', 'p', ''], [104, 124, 'Ventral phaser array', 'p', 'x', 's', 'The emitter room.'], [116, 124, 'Restrooms', 'p', 'l', 'p', 'Restrooms and refuse.'], [124.8, 128.5, 'Lift 2', 'p', 's', 's', ''], [131.8, 166, 'Warp core shaft, lower', 'p', 'e', '', 'The core access gallery.'], [166.3, 199, 'Shuttlebay', 'p', 's', '', 'Two decks tall: a launch and two utility shuttles on the Deck 8 floor. Clamshell doors in the stern, opened from the Flight panel.']],
    [[103.3, 110, 'Main deflector, base', 'p', 'e', '', 'The field emitters.'], [110, 117, 'Security processing', 'p', 'x', 'p', 'Prisoners come and go by the docking collar without crossing the ship.'], [110, 124, 'Brig', 'p', 'x', 's', 'Six cells and a guard post.'], [117.3, 124, 'Keel access', 'p', 's', 'p', 'The ladder down to Deck 10 and the ventral docking collar.'], [124.8, 128.5, 'Lift 2', 'p', 's', 's', 'Its lowest stop.'], [129.5, 140, 'Deuterium tanks', 'p', 'e', '', ''], [140, 152, 'Warp core base', 'p', 'e', '', 'Where the antimatter feed enters the core.'], [152, 174, 'Antimatter storage pods', 'p', 'e', '', 'Ejection chutes through the keel crawlway.'], [174, 192, 'Shuttle maintenance', 'p', 's', '', 'A cargo lift up to the bay floor.']],
    [[118, 124, 'Docking collar and fuel transfer', 'p', 's', '', 'The ventral docking collar under the keel, beside Lift 2. Supply ships dock here to pass fuel and stores.'], [124, 129, 'Lift 2', 'p', 's', '', 'Lowest stop.'], [129, 140, 'Tractor beam and keel sensors', 'p', 's', '', ''], [140, 152, 'Warp core base', 'p', 'e', '', 'Where the antimatter feed enters the core.'], [152, 182, 'Antimatter storage pods', 'p', 'e', '', 'Magnetic containment pods, with the ejection system beneath.']]
  ],
  // Floor plans, top down (roadmap B1): plans[n] for each deck drawn so far. Positions are [m, x]: m from the bow as above,
  // x across the beam, starboard positive (the 3D x). Saucer decks are rings and spokes round c; angles in degrees about c,
  // 0 aft, 90 starboard, 180 forward, 270 port. Headroom: a room needs the hull's top skin (or the spine) at least
  // room + clear metres above the floor (corridors: corr + clear), so its ceiling, ducts and plating fit (room and corr
  // match STD in js/core.js). w = corridor clear width.
  // Corridors: ring [radius, width] (centreline radius); spokes [angle, outer end radius]: each runs from the centre out.
  // Spaces: { n name, k kind (as rooms above), t type ('c' corridor-like, 'lift', 'v' void), s shape, d door [m, x], b berths }
  //   shapes: { box: [m0, m1, x0, x1] }; { arc: [r0, r1, b0, b1] } a band between radii r0 and r1, bounded by b0 and b1,
  //   each a radial line (an angle) or a line beside a spoke ([spoke angle, offset], offset positive toward larger angles);
  //   { poly: [points] }, a point being [m, x] or { r, a: [from, to] } (an arc about c). Rows of cabins:
  //   { ring: [r0, r1, quadrant angle, offset from the spokes, [widths]] } along a ring's outer wall (doors onto the ring);
  //   { spoke: [angle, offset0, offset1, [radii]] } along a spoke (doors onto the spoke); b: berths per cabin.
  //   nook: on a ring row, each cabin's bed moves into an alcove this deep off its far wall, under a window in the hull's
  //   top (the window nooks, Designer's choice, Nov 28: shipFloorPlan adds the alcove, shipRoomLayout puts the bed in it).
  plans: {
    // Decks 4-9, the whole ship below Deck 3 (stage A, Nov 29): the approved second draft (tools/plan_draft.js, the review
    // page's second draft: Designer, "looks much better, no notes"), as plan data. Every room has an id, a type (cabin, quad,
    // mquad, guest, washroom, restroom, refuse, dc, office, lab, store, machinery, hero), a level (0 sealed, 1 kit room, 2
    // hero room, built), berths (b) and windows (win: on its hull side). auto: doors are worked out where not given. The
    // saucer (Decks 4-6) is rings round c with rooms in the band between them and on the rim; aft of the cross corridor
    // (hull.mx) the engineering hull is boxes cut to the deck's outline (hbox). Built rooms keep their shapes (level 2).
    // Deck 4, the crew's deck: living, eating, leisure. The mess hall moves to the bow (Designer, Nov 28); its old room, the
    // built mess hall (mess.js, retired when Deck 4 is rebuilt in stage B), becomes Transporter room 1.
    4: { c: [58, 0], room: 2.75, corr: 2.6, clear: 0.35, w: 2.2, ring: null, spokes: [], rings: [[31, 2.2]], auto: 1,
      hull: { rim: 6.2, decks: [4, 5], gaps: [[156, 204]], spokes: [45, 90, 135, 225, 270, 315], pods: [86, 113, 139, 221, 247, 274], mx: 98.9 },
      runs: [{ ray: [180, 'rin', 25.6, 2.2] }, { box: [49.8, 52, -12.8, 12.8] }, { box: [55.4, 60.6, 26.3, 29.95] }, { box: [55.4, 60.6, -29.95, -26.3] },
        { box: [52, 87.2, 9.1, 11.3] }, { box: [52, 87.2, -11.3, -9.1] }, { box: [70.2, 89, -1.2, 1.4] },
        { hbox: [98.9, 101.1, -40, 40] }, { box: [101.1, 129.5, -1.1, 1.1] }, { box: [124, 129.5, -2.8, 1.2] }, { box: [129.5, 166, 4.4, 6.6] }, { box: [129.5, 166, -6.6, -4.4] },
        { box: [129.5, 131.7, -4.4, 4.4] }, { box: [166, 168.2, -6.6, 6.6] }, { box: [166, 177, -1.1, 1.1] }],
      spaces: [
        // the bow: the mess hall in the old observation lounge's place, windows across the whole bow (Deck 4's hull leans
        // in over it, so the glass tilts up toward the stars); the main galley behind it
        { id: '4-mess', n: 'Mess hall', note: 'The forward lounge, windows across the whole bow: about 250 seats, the bar, a stage for the band.', k: 'l', type: 'hero', win: 1, s: { band: [156, 204, 37.7, ['edge', -0.4]] } },
        { id: '4-galley', n: 'Galley', note: 'Hot line, bakery, prep, scullery.', k: 'l', type: 'hero', s: { band: [158, 202, 'in', 37.7] } },
        { id: '4-pantry-s', n: 'Galley pantry', k: 'l', type: 'store', s: { band: [156, 158, 'in', 37.7] } },
        { id: '4-pantry-p', n: 'Galley pantry', k: 'l', type: 'store', s: { band: [202, 204, 'in', 37.7] } },
        // the docking ports (where the exterior has them, the rim at m 89): arrivals and guest suites either side
        { id: '4-dock-s', n: 'Docking port, starboard', k: 's', t: 'c', minor: 1, s: { ray: [57.5, 'mid', 'edge', 3] } },
        { id: '4-dock-p', n: 'Docking port, port', k: 's', t: 'c', minor: 1, s: { ray: [302.5, 'mid', 'edge', 3] } },
        { id: '4-arr-s', n: 'Arrivals lounge and customs', note: 'The starboard docking port.', k: 'l', type: 'hero', win: 1, s: { band: [59.7, 66.5, 'ring', 'edge'] } },
        { id: '4-arr-p', n: 'Arrivals lounge and customs', note: 'The port docking port.', k: 'l', type: 'hero', win: 1, s: { band: [300.3, 293.5, 'ring', 'edge'] } },
        { id: '4-G#', n: 'Guest suite', k: 'l', type: 'guest', b: 2, win: 1, tag: 'G', s: { row: [55.3, 42.5, 2, 'ring', 'edge'] } },
        { id: '4-G#', n: 'Guest suite (ambassador)', k: 'l', type: 'guest', b: 2, win: 1, tag: 'G', s: { row: [42.5, 29, 1, 'ring', 'edge'] }, over: [{ door0: null }] },
        { id: '4-G#', n: 'Guest suite', k: 'l', type: 'guest', b: 2, win: 1, tag: 'G', s: { row: [304.7, 317.5, 2, 'ring', 'edge'] } },
        { id: '4-G#', n: 'Guest suite (ambassador)', k: 'l', type: 'guest', b: 2, win: 1, tag: 'G', s: { row: [317.5, 331, 1, 'ring', 'edge'] }, over: [{ door0: null }] },
        // crew cabins on the rim, two berths and a head each, windows; escape-pod passages between runs of them
        ...[[66.5, 85.1, 3], [86.9, 112.1, 4], [113.9, 138.1, 4], [139.9, 156, 3], [293.5, 274.9, 3], [273.1, 247.9, 4], [246.1, 221.9, 4], [220.1, 204, 3]].map((r) =>
          ({ id: '4-C#', n: 'Crew cabin', note: 'Two berths, its own head, a window.', k: 'l', type: 'cabin', b: 2, win: 1, tag: 'C', s: { row: r.concat(['ring', 'edge']) } })),
        // the band between the rings: deep fore and aft, shallow at the sides
        { id: '4-holo1', n: 'Holo-simulator 1', note: 'Combat and flight training.', k: 'l', type: 'hero', s: { band: [3, 22, 'in', 'out'] } },
        { id: '4-holo2', n: 'Holo-simulator 2', k: 'l', type: 'hero', s: { band: [22, 43.6, 'in', 'out'] } },
        { id: '4-holo3', n: 'Holo-simulator 3', k: 'l', type: 'hero', s: { band: [357, 338, 'in', 'out'] } },
        { id: '4-holo4', n: 'Holo-simulator 4', note: 'And the simulators’ control room.', k: 'l', type: 'hero', s: { band: [338, 316.4, 'in', 'out'] } },
        { id: '4-library', n: 'Library', note: 'Reading room, study carrels, archive terminals, a quiet garden window onto the arboretum.', k: 'l', type: 'hero', s: { band: [46.4, 80, 'in', 'out'] } },
        { id: '4-WC#', n: 'Restrooms', k: 'l', type: 'restroom', tag: 'WC', s: { band: [80, 88.6, 'in', 'out'] } },
        { id: '4-shop#', n: 'Ship’s shops', k: 'l', type: 'office', s: { row: [91.4, 133.6, 6, 'in', 'out'] }, names: ['Coffee bar', 'Ship’s exchange', 'Barber and salon', 'Tailor and uniform shop', 'Post office', 'Hobby supplies and florist'],
          over: [{ type: 'hero' }, { note: 'Sundries, snacks, gifts.' }, {}, {}, { note: 'Subspace mail and private message booths.' }] },
        { id: '4-theatre', n: 'Theatre', note: '100 seats for films, talks and concerts.', k: 'l', type: 'hero', s: { band: [136.4, 156, 'in', 'out'] } },
        { id: '4-gstores', n: 'Galley stores', note: 'Cold room and dry stores.', k: 's', type: 'store', s: { band: [204, 211, 'in', 'out'] } },
        { id: '4-R#', n: 'Refuse and recycling', note: 'A chute to the reclamation plant on Deck 6.', k: 's', type: 'refuse', tag: 'R', s: { band: [211, 216, 'in', 'out'] } },
        { id: '4-WC#', n: 'Restrooms', k: 'l', type: 'restroom', tag: 'WC', s: { band: [216, 223.6, 'in', 'out'] } },
        { id: '4-rec#', n: 'Recreation', k: 'l', type: 'hero', s: { row: [226.4, 268.6, 4, 'in', 'out'] }, names: ['Games room', 'Music room and practice rooms', 'Hobby and craft workshop', 'The quiet bar'],
          over: [{ note: 'Cards, tables, a ring-board league.' }, {}, {}, { note: 'Crew lounge 2.' }] },
        { id: '4-svc#', n: 'Crew services', k: 'l', type: 'office', s: { row: [271.4, 313.6, 4, 'in', 'out'] }, names: ['Counsellor’s office', 'Crew services', 'Housekeeping and linen store', 'Restrooms'],
          over: [{}, { note: 'Laundry drop, uniform issue.' }, { type: 'store', k: 's' }, { type: 'restroom', tag: 'WC' }] },
        // inside the inner ring: the sports hall (court on Deck 5, gallery here), Lifts 3 and 4 (Decks 3-6, at the ends of
        // Deck 3's side spokes) with restrooms and a refuse or damage-control room beside each
        { id: '4-L3', n: 'Lift 3', k: 's', t: 'lift', s: { box: [56.25, 59.75, 24.0, 26.3] }, d: [58, 26.3] },
        { id: '4-L4', n: 'Lift 4', k: 's', t: 'lift', s: { box: [56.25, 59.75, -26.3, -24.0] }, d: [58, -26.3] },
        { id: '4-WC#', n: 'Restrooms', k: 'l', type: 'restroom', tag: 'WC', s: { boxIn: [51.5, 55.3, 24.2, 29.8] } },
        { id: '4-WC#', n: 'Restrooms', k: 'l', type: 'restroom', tag: 'WC', s: { boxIn: [51.5, 55.3, -29.8, -24.2] } },
        { id: '4-R#', n: 'Refuse and recycling', k: 's', type: 'refuse', tag: 'R', s: { boxIn: [60.7, 64.5, 24.2, 29.8] } },
        { id: '4-DC#', n: 'Damage-control locker', k: 's', type: 'dc', tag: 'DC', s: { boxIn: [60.7, 64.5, -29.8, -24.2] } },
        { id: '4-sports', n: 'Sports hall gallery', note: 'A running track and seats round the court below (the court is on Deck 5; the hall is two decks tall).', k: 'l', type: 'hero', s: { box: [33, 49.8, -15, 15] } },
        { id: '4-sstore', n: 'Sports equipment store', k: 's', type: 'store', s: { boxIn: [28, 32.9, 1.2, 15] } },
        { id: '4-WC#', n: 'Restrooms (sports hall)', k: 'l', type: 'restroom', tag: 'WC', s: { boxIn: [28, 32.9, -15, -1.2] } },
        { id: '4-change', n: 'Changing rooms', note: 'For the court and the pool, and a physio room.', k: 'l', type: 'washroom', s: { boxIn: [33, 51.4, 15.4, 29.8] } },
        { id: '4-chapel', n: 'Chapel', note: 'A quiet room for every faith.', k: 'l', type: 'hero', s: { boxIn: [33, 51.4, -29.8, -15.4] } },
        { id: '4-pool', n: 'Pool hall', note: 'A 20 m lap pool, four lanes (its tank sits in the plant room on Deck 5).', k: 'l', type: 'hero', s: { box: [52.2, 75, 11.5, 23.8] } },
        { id: '4-arbor', n: 'Arboretum', note: 'Trees, a pond, benches; its plants help clean the air.', k: 'l', type: 'hero', s: { box: [52.2, 75, -23.8, -11.5] } },
        { id: '4-poolair', n: 'Pool hall air plant', note: 'Dehumidifiers.', k: 's', type: 'machinery', s: { boxIn: [64.6, 75, 24.2, 29.8] } },
        { id: '4-arborair', n: 'Arboretum irrigation and air plant', k: 's', type: 'machinery', s: { boxIn: [64.6, 75, -29.8, -24.2] } },
        { id: '4-sauna', n: 'Sauna and steam room', k: 'l', type: 'washroom', s: { boxIn: [75.2, 90, 11.5, 29.8] } },
        { id: '4-garden', n: 'Garden store and potting shed', k: 's', type: 'store', s: { boxIn: [75.2, 90, -29.8, -11.5] } },
        { id: '4-tport1', n: 'Transporter room 1', note: 'And away-team prep: one ride from the bridge (the old mess hall’s space).', k: 's', type: 'hero', s: { poly: [[52, -9], [52, 9], [70.2, 9], [70.2, 1.4], [68.6, 1.4], [68.6, -4.0], [70.2, -4.0], [70.2, -9]] }, d: [68.6, -2.6] },
        // built (Nov 28): Lift 1's landing, the crew passage aft beside it between the crew lounge (port) and the gym
        // (starboard), carried on to the inner ring. Fittings: shipCrewLayout
        { n: 'Lift 1 landing', k: 'w', t: 'c', s: { box: [68.6, 70.2, -4.0, 1.4] } },
        { n: 'Crew passage', k: 'w', t: 'c', s: { box: [70.2, 86, -1.2, 1.4] } },
        { id: '4-lounge', n: 'Crew lounge', k: 'l', type: 'hero', level: 2, s: { box: [72.6, 86, -9, -1.3] }, d: [79.2, -1.3] },
        { id: '4-gym', n: 'Gym', k: 'l', type: 'hero', level: 2, s: { box: [70.2, 86, 1.5, 9] }, d: [77.4, 1.5] },
        { n: 'Air handling', k: 's', t: 'v', s: { box: [70.2, 72.5, -9, -4.8] } },
        { id: '4-L1', n: 'Lift 1', k: 's', t: 'lift', s: { box: [70.2, 72.5, -4.7, -1.2] }, d: [70.2, -2.6] },
        // the engineering hull, aft of the cross corridor
        // (Designer, Dec 1: the CIC is the battle bridge; this space is a plain machinery room, cheap to draw)
        { id: '4-aux', n: 'Auxiliary power core', note: 'Backup power for the saucer if main engineering’s feed is cut: reactor housings, capacitor banks, conduits to the decks above and below.', k: 'e', type: 'machinery', s: { hbox: [101.1, 110, 1.2, 40] } },
        { id: '4-aftsens', n: 'Aft sensors and the comms array room', k: 's', type: 'machinery', s: { hbox: [101.1, 110, -40, -1.2] } },
        { id: '4-core-s', n: 'Computer core, middle level', k: 's', type: 'machinery', s: { box: [110, 124, 1.2, 5.4] } },
        { id: '4-core-p', n: 'Computer core, middle level', k: 's', type: 'machinery', s: { box: [110, 124, -5.4, -1.2] } },
        { id: '4-coretech', n: 'Core technicians’ workroom', k: 's', type: 'office', win: 1, s: { hbox: [110, 124, 5.5, 14] }, d: [117, 5.45], via: '4-core-s' },
        { id: '4-corecool', n: 'Computer core cooling plant', k: 's', type: 'machinery', s: { hbox: [110, 124, -14, -5.5] }, d: [117, -5.45], via: '4-core-p' },
        { id: '4-C#', n: 'Engineering crew cabin', note: 'Two berths, its own head, a window.', k: 'l', type: 'cabin', b: 2, win: 1, tag: 'C', s: { hrow: [129.6, 166, 7, 6.7, 14] }, over: [, , , , , , { b: 1, note: 'A single (the hull narrows aft): its own head, a window.' }] },
        { id: '4-C#', n: 'Engineering crew cabin', note: 'Two berths, its own head, a window.', k: 'l', type: 'cabin', b: 2, win: 1, tag: 'C', s: { hrow: [129.6, 166, 7, -14, -6.7] }, over: [, , , , , , { b: 1, note: 'A single (the hull narrows aft): its own head, a window.' }] },
        { id: '4-estores', n: 'Engineering stores', k: 's', type: 'store', s: { hbox: [168.3, 178, 1.2, 14] } },
        { id: '4-crib', n: 'Spares and tool crib', k: 's', type: 'store', s: { hbox: [168.3, 178, -14, -1.2] } },
        { id: '4-shields', n: 'Aft shield generators', note: 'The forward pair are on Deck 3.', k: 's', type: 'machinery', s: { box: [131.8, 165.9, -4.3, 4.3] } },
        { id: '4-WC#', n: 'Restrooms', note: 'Restrooms, refuse and a damage-control locker by Lift 2.', k: 'l', type: 'restroom', tag: 'WC', s: { hbox: [124, 129.5, -14, -2.9] } },
        { id: '4-L2', n: 'Lift 2', k: 's', t: 'lift', s: { box: [124.6, 128.4, 1.2, 4.0] }, d: [126.5, 1.2] },
        { id: '4-eps', n: 'Power distribution (EPS) room', k: 's', type: 'machinery', tag: 'DC', s: { hbox: [124, 129.5, 4.1, 14] } },
      ] },
    // Deck 5, berthing and the marines; aft, main engineering's upper gallery (built). Main engineering (Designer, Nov 28): a
    // tall atrium round the warp core, the whole space round it engineering on three levels: Deck 7 the main floor, Deck 6
    // a gallery and Deck 5 an upper gallery round the same opening (the well), stairs between them; Lift 2 lobbies on
    // each. Fittings and the shape of the opening: shipEngineeringLayout.
    5: { c: [58, 0], room: 2.75, corr: 2.6, clear: 0.35, w: 2.2, ring: null, spokes: [], rings: [[31, 2.2]], auto: 1,
      hull: { rim: 6.2, decks: [4, 5], gaps: [[158, 202]], spokes: [45, 90, 135, 225, 270, 315], pods: [68, 112, 147, 240, 306], mx: 98.9 },
      runs: [{ ray: [180, 'rin', 25.6, 2.2] }, { box: [49.8, 52, -12.8, 12.8] }, { box: [55.4, 60.6, 26.3, 29.95] }, { box: [55.4, 60.6, -29.95, -26.3] },
        { box: [52, 87, 10.6, 12.8] }, { box: [52, 87, -12.8, -10.6] }, { box: [69.8, 72.6, -1.2, 10.6] }, { box: [72.6, 89, -1.1, 1.1] }, { box: [68.1, 70.2, -4.7, 1.2] },
        { hbox: [98.9, 101.1, -40, 40] }, { box: [110, 124, -1.1, 1.1] }, { box: [128.45, 129.55, 1.1, 4.2] }],
      spaces: [
        // the bow: the forward torpedo room (two tubes in the saucer's leading edge), the magazine behind it
        { id: '5-torp', n: 'Forward torpedo room', note: 'Tubes 1 and 2 in the saucer’s leading edge.', k: 'x', type: 'hero', s: { band: [158, 202, ['out', 0.1], 'edge'] } },
        { id: '5-mag', n: 'Torpedo magazine', note: '24 rounds and a workshop; a hoist down to torpedo loading on Deck 6.', k: 'x', type: 'hero', s: { band: [160, 200, 'in', 'out'] } },
        // the rim: people, with window bays (Deck 5's hull leans out above it, so its windows sit over a deep window seat)
        ...[[23, 67.1, 7], [68.9, 111.1, 6], [112.9, 146.1, 5], [147.9, 158, 2], [276, 305.1, 4], [306.9, 337, 5]].map((r) =>
          ({ id: '5-Q#', n: 'Crew quad', note: 'Four berths (two bunks), lockers, a desk, a window seat; a shared washroom across the corridor.', k: 'l', type: 'quad', b: 4, wash: 1, win: 1, tag: 'Q', s: { row: r.concat(['ring', 'edge']) } })),
        { id: '5-M#', n: 'Marines’ quad', note: 'Four berths.', k: 'l', type: 'mquad', b: 4, wash: 1, win: 1, tag: 'M', s: { row: [202, 239.1, 6, 'ring', 'edge'] },
          over: [{ n: 'Platoon commander’s cabin', note: 'The lieutenant.', type: 'cabin', b: 1, wash: 0, tag: 'M1' }, { n: 'Platoon sergeant’s cabin', type: 'cabin', b: 1, wash: 0, tag: 'M1' }, { n: 'Squad leaders and the senior medic', note: 'Four berths.' }] },
        { id: '5-M#', n: 'Marines’ quad', note: 'Four berths.', k: 'l', type: 'mquad', b: 4, wash: 1, win: 1, tag: 'M', s: { row: [240.9, 276, 5, 'ring', 'edge'] } },
        // the band: a shared washroom opposite each run of quads; science, stores and services between
        { id: '5-gym2', n: 'Gym 2', note: 'The berthing deck’s gym: cardio, weights, a stretching floor.', k: 'l', type: 'hero', s: { band: [3, 22, 'in', 'out'] } },
        { id: '5-day', n: 'Crew day room', note: 'Tables, screens, a kitchenette.', k: 'l', type: 'hero', s: { band: [22, 43.6, 'in', 'out'] } },
        { id: '5-W#', n: 'Washroom', note: 'Showers, toilets, basins for the quads opposite.', k: 'l', type: 'washroom', tag: 'W', s: { band: [46.4, 52, 'in', 'out'] } },
        { id: '5-lab12', n: 'Science labs 1 and 2', note: 'Physics, materials.', k: 'l', type: 'lab', s: { band: [52, 72, 'in', 'out'] } },
        { id: '5-W#', n: 'Washroom', k: 'l', type: 'washroom', tag: 'W', s: { band: [72, 77, 'in', 'out'] } },
        { id: '5-lab3', n: 'Science lab 3', note: 'Biology and medical research.', k: 'l', type: 'lab', s: { band: [77, 87.6, 'in', 'out'] } },
        { id: '5-W#', n: 'Washroom', k: 'l', type: 'washroom', tag: 'W', s: { band: [92.4, 97.4, 'in', 'out'] } },
        { id: '5-carto', n: 'Stellar cartography and sensor analysis', k: 'l', type: 'hero', s: { band: [97.4, 116, 'in', 'out'] } },
        { id: '5-W#', n: 'Washroom', k: 'l', type: 'washroom', tag: 'W', s: { band: [116, 121, 'in', 'out'] } },
        { id: '5-qm', n: 'Quartermaster', note: 'Crew stores and gear issue.', k: 's', type: 'store', s: { band: [121, 133.6, 'in', 'out'] } },
        { id: '5-W#', n: 'Washroom', k: 'l', type: 'washroom', tag: 'W', s: { band: [136.4, 142, 'in', 'out'] } },
        { id: '5-phcap-s', n: 'Phaser capacitor room, starboard', note: 'Feeds the saucer’s forward arrays.', k: 'x', type: 'machinery', s: { band: [142, 160, 'in', 'out'] } },
        { id: '5-phcap-p', n: 'Phaser capacitor room, port', k: 'x', type: 'machinery', s: { band: [200, 216, 'in', 'out'] } },
        // the marines' quarter (port forward): their rooms on the rim, everything a platoon needs round their spoke
        { id: '5-W#', n: 'Marines’ washroom and showers', k: 'l', type: 'washroom', tag: 'W', s: { band: [216, 223.6, 'in', 'out'] } },
        { id: '5-mardet', n: 'Marine detachment office', note: 'The commander and platoon HQ.', k: 'x', type: 'office', s: { band: [226.4, 236, 'in', 'out'] } },
        { id: '5-ready', n: 'Marines’ ready room', note: 'Briefings and mission planning.', k: 'x', type: 'office', s: { band: [236, 246, 'in', 'out'] } },
        { id: '5-armory', n: 'Marines’ armory', note: 'Weapons vault and maintenance bench.', k: 'x', type: 'hero', s: { band: [246, 256, 'in', 'out'] } },
        { id: '5-equip', n: 'Equipment room', note: 'Armour, field packs, EVA suits.', k: 'x', type: 'store', s: { band: [256, 268.6, 'in', 'out'] } },
        { id: '5-W#', n: 'Washroom', k: 'l', type: 'washroom', tag: 'W', s: { band: [271.4, 276, 'in', 'out'] } },
        { id: '5-laundry', n: 'Ship’s laundry', k: 's', type: 'machinery', s: { band: [276, 296, 'in', 'out'] } },
        { id: '5-W#', n: 'Washroom', k: 'l', type: 'washroom', tag: 'W', s: { band: [296, 301, 'in', 'out'] } },
        { id: '5-R#', n: 'Refuse and recycling', k: 's', type: 'refuse', tag: 'R', s: { band: [301, 313.6, 'in', 'out'] } },
        { id: '5-W#', n: 'Washroom', k: 'l', type: 'washroom', tag: 'W', s: { band: [316.4, 322, 'in', 'out'] } },
        { id: '5-supply', n: 'Supply stores', k: 's', type: 'store', s: { band: [322, 343, 'in', 'out'] } },
        { id: '5-air', n: 'Air handling and power distribution', k: 's', type: 'machinery', s: { band: [343, 357, 'in', 'out'] } },
        // inside the inner ring
        { id: '5-L3', n: 'Lift 3', k: 's', t: 'lift', s: { box: [56.25, 59.75, 24.0, 26.3] }, d: [58, 26.3] },
        { id: '5-L4', n: 'Lift 4', k: 's', t: 'lift', s: { box: [56.25, 59.75, -26.3, -24.0] }, d: [58, -26.3] },
        { id: '5-WC#', n: 'Restrooms', k: 'l', type: 'restroom', tag: 'WC', s: { boxIn: [51.5, 55.3, 24.2, 29.8] } },
        { id: '5-WC#', n: 'Restrooms', k: 'l', type: 'restroom', tag: 'WC', s: { boxIn: [51.5, 55.3, -29.8, -24.2] } },
        { id: '5-R#', n: 'Refuse and recycling', k: 's', type: 'refuse', tag: 'R', s: { boxIn: [60.7, 64.5, 24.2, 29.8] } },
        { id: '5-DC#', n: 'Damage-control locker', k: 's', type: 'dc', tag: 'DC', s: { boxIn: [60.7, 64.5, -29.8, -24.2] } },
        { id: '5-sports', n: 'Sports hall', note: 'A full basketball court, two decks tall; also the marines’ drill hall.', k: 'l', type: 'hero', s: { box: [33, 49.8, -15, 15] } },
        { id: '5-cstore', n: 'Court equipment store', k: 's', type: 'store', s: { boxIn: [28, 32.9, 1.2, 15] } },
        { id: '5-WC#', n: 'Restrooms (sports hall)', k: 'l', type: 'restroom', tag: 'WC', s: { boxIn: [28, 32.9, -15, -1.2] } },
        { id: '5-change', n: 'Court changing rooms', k: 'l', type: 'washroom', s: { boxIn: [33, 51.4, 15.4, 29.8] } },
        { id: '5-aid', n: 'Marines’ aid station', note: 'Two beds, a treatment bay, a medic on duty.', k: 'x', type: 'hero', s: { boxIn: [33, 42, -29.8, -15.4] } },
        { id: '5-margym', n: 'Marines’ gym', note: 'Combat mats, bags and weights.', k: 'x', type: 'hero', s: { boxIn: [42.1, 51.4, -29.8, -15.4] } },
        // (the hangar ends 1.6 m short of Lift 1 on Decks 5 and 6 so the lift has a landing: Designer, Nov 29)
        { id: '5-hangar', n: 'Fighter hangar, upper level', note: 'The crane gallery; its floor and belly doors are on Deck 6.', k: 'x', type: 'hero', s: { box: [52.2, 68.0, -10.5, 10.5] } },
        { id: '5-poolplant', n: 'Pool plant room', note: 'The pool’s tank overhead, pumps, filters, heaters.', k: 's', type: 'machinery', s: { box: [52.2, 75, 13, 23.8] } },
        { id: '5-range', n: 'Firing range', note: 'Six lanes, 20 m.', k: 'x', type: 'hero', s: { box: [52.2, 75, -23.8, -13] } },
        { id: '5-chem', n: 'Pool chemical store', k: 's', type: 'store', s: { boxIn: [64.6, 75, 24.2, 29.8] } },
        { id: '5-rangestore', n: 'Range armoury and target store', k: 'x', type: 'store', s: { boxIn: [64.6, 75, -29.8, -24.2] } },
        { id: '5-assault', n: 'Assault transporter', note: 'Transporter room 2, a squad at a time.', k: 'x', type: 'hero', s: { boxIn: [75.2, 90, -29.8, -13] } },
        { id: '5-DC#', n: 'Deck 5 repair party station', note: 'Damage control.', k: 's', type: 'dc', tag: 'DC', s: { boxIn: [75.2, 90, 13, 29.8] } },
        { id: '5-L1', n: 'Lift 1', k: 's', t: 'lift', s: { box: [70.2, 72.5, -4.7, -1.2] }, d: [70.2, -2.6] },
        { id: '5-security', n: 'Ship’s security office and main armory', k: 'x', type: 'hero', s: { box: [72.7, 86, -10.5, -1.2] } },
        { id: '5-WC#', n: 'Restrooms', k: 'l', type: 'restroom', tag: 'WC', s: { box: [72.7, 77.5, 1.2, 10.5] } },
        { id: '5-mail', n: 'Mail and parcel room', k: 's', type: 'office', s: { box: [77.6, 86, 1.2, 10.5] } },
        // the engineering hull
        { id: '5-cargo', n: 'Cargo bay 1', note: 'A cargo transporter, a freight lift to Deck 6.', k: 's', type: 'hero', s: { hbox: [101.1, 110, -40, 40] } },
        { id: '5-core-s', n: 'Computer core, lower level', k: 's', type: 'machinery', s: { box: [110, 124, 1.2, 5.4] } },
        { id: '5-core-p', n: 'Computer core, lower level', k: 's', type: 'machinery', s: { box: [110, 124, -5.4, -1.2] } },
        { id: '5-corepow', n: 'Computer core power and cooling', k: 's', type: 'machinery', s: { hbox: [110, 124, 5.5, 14] }, d: [117, 5.45], via: '5-core-s' },
        { id: '5-cargost', n: 'Cargo bay 1 stores', k: 's', type: 'store', s: { hbox: [110.1, 124, -14, -5.5] }, d: [110.05, -9], via: '5-cargo' },
        { id: '5-WC#', n: 'Restrooms', note: 'Restrooms and refuse by Lift 2.', k: 'l', type: 'restroom', tag: 'WC', s: { hbox: [124, 129.5, -14, -2.9] } },
        { id: '5-DC#', n: 'Damage-control locker', note: 'And power distribution.', k: 's', type: 'dc', tag: 'DC', s: { hbox: [124, 129.5, 4.3, 14] } },
        // built (Nov 28): Lift 2's lobby, the engineering offices either side of a short passage to the upper gallery
        { n: 'Lift 2 lobby', k: 'w', t: 'c', s: { box: [124, 129.5, -2.8, 1.2] } },
        { id: '5-L2', n: 'Lift 2', k: 's', t: 'lift', s: { box: [124.6, 128.4, 1.2, 4.0] }, d: [126.5, 1.2] },
        { n: 'Engineering passage', k: 'w', t: 'c', s: { box: [129.5, 136, -1.1, 1.1] } },
        { id: '5-eoff-s', n: 'Engineering offices', k: 'e', type: 'office', level: 2, s: { box: [129.6, 135.9, 1.2, 12.0] }, d: [132.7, 1.2] },
        { id: '5-eoff-p', n: 'Engineering offices', k: 'e', type: 'office', level: 2, s: { box: [129.6, 135.9, -12.0, -1.2] }, d: [132.7, -1.2] },
        { id: '5-eng', n: 'Main engineering, upper gallery', k: 'e', type: 'hero', level: 2, s: { poly: [[136, -12.2], [136, 12.2], [156, 12.1], [156, -12.1]] }, d: [136, 0] },
        // aft of the gallery: a passage between the workshops to the impulse engines, entered from the gallery's aft wall
        { n: 'Aft engineering passage', k: 'w', t: 'c', s: { box: [156, 186, -1.1, 1.1] }, d: [156.05, 0], via: '5-eng' },
        { id: '5-coil', n: 'Nacelle coil workshop', k: 'e', type: 'machinery', win: 1, s: { hbox: [156.1, 186, 1.2, 14] } },
        { id: '5-fab', n: 'Fabrication shop', note: 'Replicator-forge and machine tools.', k: 'e', type: 'machinery', win: 1, s: { hbox: [156.1, 186, -14, -1.2] } },
        { id: '5-impulse', n: 'Impulse engines', note: 'The upper level; two decks tall.', k: 'e', type: 'hero', s: { hbox: [186.1, 200, -14, 14] } },
      ] },
    // Deck 6, the belly (life support, food, the hangar floor) and the engineering hull: the transporter room forward of
    // the Lift 2 lobby (Nov 28, built: shipTransporterLayout) and main engineering's gallery
    6: { c: [58, 0], room: 2.75, corr: 2.6, clear: 0.35, w: 2.2, ring: null, spokes: [], rings: [[18, 2.2]], auto: 1,
      mx: 91.5, podAt: [15, 37.5, 60, 105, 127.5, 150, 217.5, 240, 285, 307.5, 330, 352.5],
      runs: [{ ray: [0, 19.1, 35.2, 2.2] }, { box: [56.8, 59.2, 19, 24] }, { box: [56.8, 59.2, -24, -19] },
        { box: [69.8, 75.2, -1.2, 1.2] }, { box: [72.6, 75.2, -4.7, -1.2] }, { box: [68.1, 70.2, -4.7, 1.2] },
        { box: [93, 112.2, -1.1, 1.1] }, { box: [110, 126.2, -9.6, -7.4] }, { box: [110, 112.2, -7.4, -1.1] }, { box: [124, 126.2, -9.6, -2.7] },
        { box: [110, 112.2, 1.1, 9.3] }, { box: [110, 124, 7.1, 9.3] }],
      spaces: [
        { id: '6-L3', n: 'Lift 3', k: 's', t: 'lift', s: { box: [56.25, 59.75, 24.0, 26.3] }, d: [58, 24.0] },
        { id: '6-L4', n: 'Lift 4', k: 's', t: 'lift', s: { box: [56.25, 59.75, -26.3, -24.0] }, d: [58, -24.0] },
        // inside the ring: the fighter hangar's floor over its belly doors, ordnance and the pilots' ready room forward,
        // maintenance and stores along its sides, launch control beside Lift 1
        { id: '6-hangar', n: 'Fighter hangar', note: 'Four fighters on launch cradles over the belly doors (two decks tall).', k: 'x', type: 'hero', s: { box: [52.4, 68.0, -10.5, 10.5] } },
        { id: '6-ord', n: 'Hangar ordnance and the pilots’ ready room', k: 'x', type: 'hero', s: { boxIn: [41.2, 52.2, -14, 14, 16.8] } },
        { id: '6-fmaint', n: 'Fighter maintenance bay', k: 'x', type: 'machinery', s: { boxIn: [52.4, 69.6, 10.7, 17, 16.8] } },
        { id: '6-hstore', n: 'Hangar stores and fuel', k: 's', type: 'store', s: { boxIn: [52.4, 69.6, -17, -10.7, 16.8] } },
        { id: '6-launch', n: 'Hangar launch control', k: 'w', type: 'office', s: { boxIn: [69.8, 76, 1.3, 14, 16.8] } },
        { id: '6-L1', n: 'Lift 1', note: 'Its lowest stop.', k: 's', t: 'lift', s: { box: [70.2, 72.5, -4.7, -1.2] }, d: [70.2, -2.6] },
        { id: '6-WC#', n: 'Restrooms', k: 'l', type: 'restroom', tag: 'WC', s: { boxIn: [69.8, 76, -14, -4.9, 16.8] } },
        // outside the ring, from the bow round to starboard and back by port
        { id: '6-tload', n: 'Torpedo loading', note: 'The magazine hoist and the warhead store.', k: 'x', type: 'hero', s: { band: [158, 202, 19.12, 'edge'] } },
        { id: '6-lsens', n: 'Lower sensor array room', k: 's', type: 'machinery', s: { band: [136, 158, 19.12, 'edge'] } },
        { id: '6-hydro', n: 'Hydroponics', note: 'Food and air, in two bays.', k: 'l', type: 'hero', s: { band: [100, 136, 19.12, 'edge'] } },
        { id: '6-WC#', n: 'Restrooms', k: 'l', type: 'restroom', tag: 'WC', s: { band: [94.5, 100, 19.12, 'edge'] } },
        { id: '6-R#', n: 'Refuse chute room', k: 's', type: 'refuse', tag: 'R', s: { band: [78, 85.5, 19.12, 'edge'] } },
        { id: '6-seed', n: 'Hydroponics seed lab and food stores', k: 'l', type: 'lab', s: { band: [56, 78, 19.12, 'edge'] } },
        { id: '6-reclaim', n: 'Reclamation plant', note: 'Refuse becomes replicator stock.', k: 's', type: 'machinery', s: { band: [3.5, 56, 19.12, 'edge'] } },
        { id: '6-bair', n: 'Belly air handling and power', k: 's', type: 'machinery', s: { band: [202, 224, 19.12, 'edge'] } },
        { id: '6-life', n: 'Life support', note: 'The atmosphere plant: scrubbing, oxygen, pressure.', k: 's', type: 'hero', s: { band: [224, 260, 19.12, 'edge'] } },
        { id: '6-WC#', n: 'Restrooms', k: 'l', type: 'restroom', tag: 'WC', s: { band: [260, 265.5, 19.12, 'edge'] } },
        { id: '6-DC#', n: 'Damage-control locker', k: 's', type: 'dc', tag: 'DC', s: { band: [274.5, 282, 19.12, 'edge'] } },
        { id: '6-water', n: 'Water reclamation', k: 's', type: 'machinery', s: { band: [282, 304, 19.12, 'edge'] } },
        { id: '6-bulk', n: 'Bulk stores and cargo bay 2', note: 'Food, parts, medical.', k: 's', type: 'store', s: { band: [304, 356.5, 19.12, 'edge'] } },
        // the engineering hull
        { id: '6-pods', n: 'Escape pod bay', note: 'Eight pods, launched down through the keel.', k: 's', type: 'machinery', s: { hbox: [95, 110, 1.2, 14] } },
        { id: '6-eva', n: 'EVA prep', note: 'Suits and an airlock to the hull.', k: 's', type: 'store', s: { hbox: [95, 110, -14, -1.2] } },
        { id: '6-WC#', n: 'Restrooms', note: 'Restrooms and refuse.', k: 'l', type: 'restroom', tag: 'WC', s: { hbox: [112.2, 124, 9.4, 14] } },
        { id: '6-DC#', n: 'Damage-control locker', k: 's', type: 'dc', tag: 'DC', s: { hbox: [112.2, 124, -14, -9.7] } },
        { id: '6-eps', n: 'Power distribution (EPS)', k: 's', type: 'machinery', tag: 'DC', s: { hbox: [124, 129.5, 4.1, 14] } },
        // built (Nov 28)
        { id: '6-tport', n: 'Transporter room', k: 's', type: 'hero', level: 2, s: { box: [112.2, 124, -7, 7] }, d: [124, -0.8] },
        { n: 'Lift 2 lobby', k: 'w', t: 'c', s: { box: [124, 129.5, -2.8, 1.2] } },
        { id: '6-L2', n: 'Lift 2', k: 's', t: 'lift', s: { box: [124.6, 128.4, 1.2, 4.0] }, d: [126.5, 1.2] },
        { id: '6-eng', n: 'Main engineering', k: 'e', type: 'hero', level: 2, s: { poly: [[129.5, -11.9], [129.5, 11.9], [160, 11.8], [166, 11.5], [166, -11.5], [160, -11.8]] }, d: [129.5, -0.8] },
        { id: '6-fusion', n: 'Fusion plant', note: 'The ship’s “boilers”: auxiliary power.', k: 'e', type: 'hero', s: { hbox: [166.1, 186, -14, 14] }, d: [166.05, 0], via: '6-eng' },
        { id: '6-impulse', n: 'Impulse engines, lower level', k: 'e', type: 'hero', s: { hbox: [186.1, 200, -14, 14] }, d: [186.05, 0], via: '6-fusion' },
      ] },
    // Deck 7, the engineering hull: the combat information center (Designer, Nov 28: a tactical table at its heart, dark with
    // red tactical light; built: shipCICLayout), main engineering's main floor and the shuttlebay's gallery (built)
    7: { c: [146, 0], room: 2.75, corr: 2.6, clear: 0.35, w: 2.2, ring: null, spokes: [], auto: 1,
      runs: [{ box: [108.1, 124, -11.4, -9.2] }, { box: [124, 126.2, -11.4, -2.7] }, { box: [128.45, 129.45, 1.1, 4.2] }],
      spaces: [
        { id: '7-deflector', n: 'Main deflector', note: 'The generator’s upper level (three decks, 7-9).', k: 'e', type: 'hero', s: { hbox: [95, 108, -14, 14] } },
        { id: '7-defcon', n: 'Deflector control', k: 'w', type: 'office', s: { box: [108.1, 112, -9, 9] } },
        { id: '7-cicequip', n: 'CIC equipment room', k: 's', type: 'machinery', s: { hbox: [112.2, 124, 9.2, 14] }, d: [118, 9.05], via: '7-cic' },
        { id: '7-WC#', n: 'Restrooms', note: 'Restrooms, refuse, a damage-control locker.', k: 'l', type: 'restroom', tag: 'WC', s: { hbox: [126.3, 129.5, -14, -2.9] } },
        { id: '7-eps', n: 'EPS power room', k: 's', type: 'machinery', tag: 'DC', s: { hbox: [124, 129.4, 4.3, 14] }, d: [128.7, 4.3] }, // (Nov 30: its door in the 1.1 m passage by Lift 2 sat so far forward its frame came through main engineering's wall)
        // built (Nov 28)
        { id: '7-cic', n: 'Combat information center', k: 'x', type: 'hero', level: 2, s: { box: [112.2, 124, -9, 9] }, d: [124, -0.8] },
        { n: 'Lift 2 lobby', k: 'w', t: 'c', s: { box: [124, 129.5, -2.8, 1.2] } },
        { id: '7-L2', n: 'Lift 2', k: 's', t: 'lift', s: { box: [124.6, 128.4, 1.2, 4.0] }, d: [126.5, 1.2] },
        { id: '7-eng', n: 'Main engineering and warp core', k: 'e', type: 'hero', level: 2, s: { poly: [[129.5, -11.2], [129.5, 11.2], [160, 11.1], [166, 10.8], [166, -10.8], [160, -11.1]] }, d: [129.5, -0.8] },
        // the shuttlebay's gallery level (Nov 28, from Grok's brief): a mezzanine forward and catwalks along the sides round
        // the open bay, entered from main engineering's aft wall (via: its door opens into that room, not onto a corridor)
        { id: '7-bay', n: 'Shuttlebay, gallery level', k: 's', type: 'hero', level: 2, s: { poly: SHUTTLEBAY_POLY }, d: [166.1, 0], via: 'Main engineering and warp core' },
      ] },
    // Deck 8: the deflector's middle level, the ventral phaser array, the warp core's lower shaft and its injectors, and the
    // shuttlebay floor (m 166-199, built): two decks tall under the gallery, reached by its two stairs (up: 7)
    8: { c: [146, 0], room: 2.75, corr: 2.6, clear: 0.35, w: 2.2, ring: null, spokes: [], auto: 1,
      runs: [{ box: [104, 124.6, -1.1, 1.1] }, { box: [124, 129.5, -4.6, 1.2] }, { box: [129.5, 166, -6.9, -4.6] }, { box: [129.5, 166, 4.6, 6.9] }, { box: [129.5, 131.7, -4.6, 4.6] }],
      spaces: [
        { id: '8-deflector', n: 'Main deflector, middle level', k: 'e', type: 'hero', s: { hbox: [99, 104, -14, 14] } },
        { id: '8-phaser', n: 'Ventral phaser array', note: 'The emitter room.', k: 'x', type: 'machinery', s: { hbox: [104, 124, 1.2, 14] } },
        { id: '8-phcap', n: 'Phaser capacitor banks', k: 'x', type: 'machinery', s: { hbox: [104, 116, -14, -1.2] } },
        { id: '8-WC#', n: 'Restrooms', note: 'Restrooms and refuse.', k: 'l', type: 'restroom', tag: 'WC', s: { hbox: [116, 124, -14, -1.2] } },
        { id: '8-L2', n: 'Lift 2', k: 's', t: 'lift', s: { box: [124.6, 128.4, 1.2, 4.0] }, d: [126.5, 1.2] },
        { id: '8-DC#', n: 'Damage-control locker', k: 's', type: 'dc', tag: 'DC', s: { hbox: [124, 129.5, -14, -4.7] } },
        { id: '8-eps', n: 'Power distribution (EPS)', k: 's', type: 'machinery', tag: 'DC', s: { hbox: [124, 129.5, 4.1, 14] } },
        { id: '8-core', n: 'Warp core shaft, lower', note: 'The core access gallery.', k: 'e', type: 'hero', s: { box: [131.8, 166, -4.5, 4.5] } },
        { id: '8-matter', n: 'Matter injection', note: 'The deuterium feed.', k: 'e', type: 'machinery', win: 1, s: { hbox: [129.5, 147, -14, -7.0] } },
        { id: '8-amatter', n: 'Antimatter injection', k: 'e', type: 'machinery', win: 1, s: { hbox: [129.5, 147, 7.0, 14] } },
        { id: '8-field-p', n: 'Nacelle field control, port', k: 'e', type: 'machinery', win: 1, s: { hbox: [147.1, 166, -14, -7.0] } },
        { id: '8-field-s', n: 'Nacelle field control, starboard', k: 'e', type: 'machinery', win: 1, s: { hbox: [147.1, 166, 7.0, 14] } },
        { id: '8-bay', n: 'Shuttlebay', k: 's', type: 'hero', level: 2, s: { poly: SHUTTLEBAY_POLY }, up: 7 },
      ] },
    // Deck 9, the keel: the deflector's base, the brig, the warp core's base and the antimatter pods
    9: { c: [146, 0], room: 2.75, corr: 2.6, clear: 0.35, w: 2.2, ring: null, spokes: [], auto: 1,
      runs: [{ box: [110, 124.6, -1.1, 1.1] }, { box: [124, 129.5, -4.6, 1.2] }, { box: [129.5, 192, -5.2, -3.0] }, { box: [128.45, 129.45, 1.1, 4.2] }],
      spaces: [
        { id: '9-deflector', n: 'Main deflector, base', note: 'The field emitters.', k: 'e', type: 'hero', s: { hbox: [102, 110, -14, 14] } },
        { id: '9-brig', n: 'Brig', note: 'Six cells and a guard post.', k: 'x', type: 'hero', s: { hbox: [110, 124, 1.2, 14] } },
        { id: '9-secproc', n: 'Security processing', note: 'Prisoners come and go by the docking collar without crossing the ship.', k: 'x', type: 'office', s: { hbox: [110, 117, -14, -1.2] } },
        { id: '9-keel', n: 'Keel access', note: 'The ladder down to Deck 10 and the ventral docking collar.', k: 's', type: 'machinery', s: { hbox: [117.1, 124, -14, -1.2] } },
        { id: '9-L2', n: 'Lift 2', note: 'Its lowest stop.', k: 's', t: 'lift', s: { box: [124.6, 128.4, 1.2, 4.0] }, d: [126.5, 1.2] },
        { id: '9-WC#', n: 'Restrooms', note: 'Restrooms, refuse, a damage-control locker.', k: 'l', type: 'restroom', tag: 'WC', s: { hbox: [124, 129.5, -14, -4.7] } },
        { id: '9-eps', n: 'Power distribution (EPS)', k: 's', type: 'machinery', tag: 'DC', s: { hbox: [124, 129.4, 4.3, 14] } },
        { id: '9-deut', n: 'Deuterium tanks', k: 'e', type: 'machinery', s: { hbox: [129.5, 140, -2.9, 14] } },
        { id: '9-corebase', n: 'Warp core base', note: 'Where the antimatter feed enters the core.', k: 'e', type: 'hero', s: { hbox: [140, 152, -2.9, 14] } },
        { id: '9-antimatter', n: 'Antimatter storage pods', note: 'Ejection chutes through the keel crawlway.', k: 'e', type: 'machinery', s: { hbox: [152, 174, -2.9, 14] } },
        { id: '9-smaint', n: 'Shuttle maintenance', note: 'A cargo lift up to the bay floor.', k: 's', type: 'hero', win: 1, s: { hbox: [174, 192, -2.9, 14] } },
        { id: '9-jt', n: 'Jefferies trunk', note: 'Conduits and the crawlway along the keel.', k: 's', type: 'machinery', tag: 'JT', s: { hbox: [129.5, 192, -14, -5.3] } },
      ] },
    3: { c: [58, 0], room: 2.75, corr: 2.6, clear: 0.35, w: 2.2, ring: [18, 2.2], spokes: [[0, 92.2], [90, 24.0], [180, 28.4], [270, 24.0]],
      spaces: [
        { n: 'Lift 1 lobby', k: 'w', t: 'c', s: { box: [66.3, 70.2, -4.7, -1.1] } },
        { n: 'Lift 1', k: 's', t: 'lift', s: { box: [70.2, 72.5, -4.7, -1.2] }, d: [70.2, -2.6] },
        { n: 'Lift 1 machinery', k: 's', t: 'v', s: { poly: [[72.6, -1.2], [72.6, -4.7], [74.13, -4.7], { r: 16.8, a: [343.7, 355.9] }] } },
        { n: 'Sickbay', k: 'l', s: { poly: [[59.2, -1.2], [66.2, -1.2], [66.2, -4.8], [74.1, -4.8], { r: 16.8, a: [343.4, 274.1] }] }, d: [66.2, -2.9] },
        { n: 'Medical lab and morgue', k: 'l', s: { arc: [0, 16.8, [0, 1.2], [90, -1.2]] }, d: [68.2, 1.2] },
        { n: 'Forward shield generator', k: 's', s: { arc: [0, 16.8, [90, 1.2], [180, -1.2]] }, d: [56.8, 8] },
        { n: 'Forward shield generator', k: 's', s: { arc: [0, 16.8, [180, 1.2], [270, -1.2]] }, d: [56.8, -8] },
        { n: 'Officers’ quarters', k: 'l', s: { ring: [19.2, 24.2, 0, 6.3, [1, 1, 1, 1.4]] }, b: [1, 1, 1, 2] , nook: 2.35 },
        { n: 'Officers’ quarters', k: 'l', s: { ring: [19.2, 24.2, 90, 6.3, [1, 1, 1, 1.4]] }, b: [1, 1, 1, 2] , nook: 2.35 },
        { n: 'Officers’ quarters', k: 'l', s: { ring: [19.2, 24.2, 180, 6.3, [1, 1, 1, 1.4]] }, b: [1, 1, 1, 2] , nook: 2.35 },
        { n: 'Officers’ quarters', k: 'l', s: { ring: [19.2, 24.2, 270, 6.3, [1, 1, 1, 1.4]] }, b: [1, 1, 1, 2] , nook: 2.35 },
        { n: 'Officers’ quarters', k: 'l', s: { spoke: [0, 1.2, 6.2, [19.2, 23.6, 28, 32.6]] }, b: [1, 1, 2] },
        { n: 'Officers’ quarters', k: 'l', s: { spoke: [0, -1.2, -6.2, [19.2, 23.6, 28, 32.6]] }, b: [1, 1, 2] },
        { n: 'Officers’ quarters', k: 'l', s: { spoke: [90, 1.2, 6.2, [19.2, 23.6]] }, b: [1] },
        { n: 'Officers’ quarters', k: 'l', s: { spoke: [90, -1.2, -6.2, [19.2, 23.6]] }, b: [1] },
        { n: 'Officers’ quarters', k: 'l', s: { spoke: [180, 1.2, 6.2, [19.2, 23.6, 28]] }, b: [1, 1] },
        { n: 'Officers’ quarters', k: 'l', s: { spoke: [180, -1.2, -6.2, [19.2, 23.6, 28]] }, b: [1, 1] },
        { n: 'Officers’ quarters', k: 'l', s: { spoke: [270, 1.2, 6.2, [19.2, 23.6]] }, b: [1] },
        { n: 'Officers’ quarters', k: 'l', s: { spoke: [270, -1.2, -6.2, [19.2, 23.6]] }, b: [1] },
        // aft of the saucer the aft spoke carries on as the fore-aft corridor, with rooms either side
        { n: 'Officers’ quarters', k: 'l', s: { box: [100.2, 105, 1.2, 5.4] }, d: [102.6, 1.2], b: 1 },
        { n: 'Officers’ quarters', k: 'l', s: { box: [105.1, 110, 1.2, 5.4] }, d: [107.5, 1.2], b: 1 },
        { n: 'Officers’ quarters', k: 'l', s: { box: [100.2, 105, -5.4, -1.2] }, d: [102.6, -1.2], b: 1 },
        { n: 'Officers’ quarters', k: 'l', s: { box: [105.1, 110, -5.4, -1.2] }, d: [107.5, -1.2], b: 1 },
        { n: 'Computer core, upper', k: 's', s: { box: [110.1, 124, 1.2, 5.4] }, d: [117, 1.2] },
        { n: 'Computer core, upper', k: 's', s: { box: [110.1, 124, -5.4, -1.2] }, d: [117, -1.2] },
        // Lifts 3 and 4 (Decks 3-6, stage A): at the ends of the side spokes
        { id: '3-L3', n: 'Lift 3', k: 's', t: 'lift', s: { box: [56.25, 59.75, 24.0, 26.3] }, d: [58, 24.0] },
        { id: '3-L4', n: 'Lift 4', k: 's', t: 'lift', s: { box: [56.25, 59.75, -26.3, -24.0] }, d: [58, -24.0] },
        { n: 'Lift 2', k: 's', t: 'lift', s: { box: [124.6, 128.4, 1.2, 4.0] }, d: [126.5, 1.2] },
        { n: 'Damage control station', k: 's', s: { box: [124.1, 129, -5.4, -1.2] }, d: [126.5, -1.2] },
        { n: 'Pod feeds and torpedo magazine', k: 'x', s: { box: [129.1, 140, 1.2, 5.4] }, d: [134.5, 1.2] },
        { n: 'Pod feeds and torpedo magazine', k: 'x', s: { box: [129.1, 140, -5.4, -1.2] }, d: [134.5, -1.2] },
        { n: 'Crew quarters', k: 'l', s: { box: [140.1, 145, 1.2, 5.4] }, d: [142.5, 1.2], b: 2 },
        { n: 'Crew quarters', k: 'l', s: { box: [145.1, 150, 1.2, 5.4] }, d: [147.5, 1.2], b: 2 },
        { n: 'Crew quarters', k: 'l', s: { box: [140.1, 145, -5.4, -1.2] }, d: [142.5, -1.2], b: 2 },
        { n: 'Crew quarters', k: 'l', s: { box: [145.1, 150, -5.4, -1.2] }, d: [147.5, -1.2], b: 2 },
      ] },
  },
};
// a smooth curve through points (Catmull-Rom as cubic Béziers), as SVG path commands after a starting point
function shipCurve(pts, X, Y) {
  const P = (i) => pts[Math.max(0, Math.min(pts.length - 1, i))], f = (x, y) => X(x).toFixed(1) + ' ' + Y(y).toFixed(1); let s = '';
  for (let i = 0; i < pts.length - 1; i++) { const a = P(i - 1), b = P(i), c = P(i + 1), d = P(i + 2);
    s += ' C' + f(b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6) + ' ' + f(c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6) + ' ' + f(c[0], c[1]); }
  return s;
}
// the value of such a curve at m (points in increasing m), as shipCurve draws it
function shipAt(pts, m) {
  const n = pts.length, P = (i) => pts[Math.max(0, Math.min(n - 1, i))]; if (m <= pts[0][0]) return pts[0][1]; if (m >= pts[n - 1][0]) return pts[n - 1][1];
  let i = 0; while (i < n - 2 && m > pts[i + 1][0]) i++;
  const a = P(i - 1), b = P(i), c = P(i + 1), d = P(i + 2), x1 = b[0] + (c[0] - a[0]) / 6, x2 = c[0] - (d[0] - b[0]) / 6, y1 = b[1] + (c[1] - a[1]) / 6, y2 = c[1] - (d[1] - b[1]) / 6;
  let lo = 0, hi = 1; for (let k = 0; k < 26; k++) { const t = (lo + hi) / 2, u = 1 - t; if (u * u * u * b[0] + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * c[0] < m) lo = t; else hi = t; }
  const t = (lo + hi) / 2, u = 1 - t; return u * u * u * b[1] + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * c[1];
}
// the hull's cross-section at m: the smooth union of the saucer's lens and the engineering body's rounded section, both
// about the saucer's mid-plane. r(a) = distance from (0, dc) to the outline at angle a (0 to starboard, positive down);
// t, b = top and bottom depths on the centreline; w = half-beam.
function shipHull(m) {
  const G = SHIPGEO, S = G.saucer, U = S.top, E = G.eng, q = Math.min(1, Math.abs(m - S.mc) / S.L), f = Math.pow(Math.max(0, 1 - Math.pow(q, S.pn)), 1 / S.pn), gq = Math.pow(Math.max(0, 1 - q * q), 0.45);
  const gu = Math.pow(Math.max(0, 1 - Math.pow(q, U.qa)), U.ge), sa = [S.W * f, U.up * gu + 0.4 * f, S.dn * gq + 0.4 * f], ew = Math.max(0, shipAt(E.w, m)), eb = [ew, ew > 0.01 ? Math.max(0.01, S.dc - shipAt(E.t, m)) : 0, ew > 0.01 ? Math.max(0.01, shipAt(E.b, m) - S.dc) : 0];
  const se = (a, h, n, c, s) => (a < 1e-4 || h < 1e-4) ? 0 : 1 / Math.pow(Math.pow(Math.abs(c) / a, n) + Math.pow(Math.abs(s) / h, n), 1 / n);
  const r = (an) => { const c = Math.cos(an), s = Math.sin(an), k = s < 0 ? 1 : 2; return Math.pow(Math.pow(se(sa[0], sa[k], k === 1 ? U.n : S.n, c, s), 10) + Math.pow(se(eb[0], eb[k], E.n, c, s), 10), 0.1); };
  let w = 0; for (let k = -8; k <= 8; k++) { const an = k * 0.05; w = Math.max(w, r(an) * Math.cos(an)); }
  return { m, r, t: S.dc - r(-Math.PI / 2), b: S.dc + r(Math.PI / 2), w, dc: S.dc };
}
// the depth of the hull's top surface at m, x metres out from the centreline
function shipTopAt(m, x) {
  const H = shipHull(m); let lo = -Math.PI / 2, hi = 0;
  for (let k = 0; k < 30; k++) { const a = (lo + hi) / 2; if (H.r(a) * Math.cos(a) < x) lo = a; else hi = a; }
  return H.dc + H.r(lo) * Math.sin(lo);
}
// the spine (SHIPGEO.spine) at m: f(out, d) is below 1 inside and above 1 outside, out = metres across the beam
function shipSpineField(m) {
  const S = SHIPGEO.spine, at = (pts, x) => x <= pts[0][0] ? pts[0][1] : x >= pts[pts.length - 1][0] ? pts[pts.length - 1][1] : shipAt(pts, x);
  const sh = [S.body, S.bridge].filter((q) => m > q.w[0][0] && m < q.w[q.w.length - 1][0]).map((q) => ({ w: Math.max(0.05, at(q.w, m)), t: at(q.t, m), c: q.c, dn: q.dn, n: q.n }));
  return (x, d) => { let s = 0; for (const q of sh) { const h = d < q.c ? Math.max(0.05, q.c - q.t) : q.dn;
    s += Math.pow(Math.pow(Math.pow(Math.abs(x) / q.w, q.n) + Math.pow(Math.abs(d - q.c) / h, q.n), 1 / q.n), -S.k); }
    return s > 0 ? Math.pow(s, -1 / S.k) : 9; };
}
// the spine's cross-section at m, starboard half: n + 1 points [out, d] evenly spaced from its foot (where it reaches
// depth footD) up to the top of the centreline; found along rays from a point inside the body (the outermost crossing)
function shipSpineRing(m, footD, n) {
  const f = shipSpineField(m), B = SHIPGEO.spine.body, at = (pts, x) => x <= pts[0][0] ? pts[0][1] : x >= pts[pts.length - 1][0] ? pts[pts.length - 1][1] : shipAt(pts, x);
  const bt = at(B.t, m), o = bt + 0.5 * (B.c - bt);
  const bnd = (phi) => { const c = Math.cos(phi), s = Math.sin(phi); let r = 20; while (r > 0 && f(c * r, o - s * r) >= 1) r -= 0.5;
    let lo = Math.max(0, r), hi = r + 0.5; for (let k = 0; k < 14; k++) { const md = (lo + hi) / 2; if (f(c * md, o - s * md) < 1) lo = md; else hi = md; } return [c * lo, o - s * lo]; };
  let a = -Math.PI / 2 + 0.02, z = 0.6; for (let k = 0; k < 24; k++) { const md = (a + z) / 2; if (bnd(md)[1] > footD) a = md; else z = md; }
  const D = []; for (let i = 0; i <= 120; i++) D.push(bnd(z + (Math.PI / 2 - z) * i / 120));
  const L = [0]; for (let i = 1; i < D.length; i++) L.push(L[i - 1] + Math.hypot(D[i][0] - D[i - 1][0], D[i][1] - D[i - 1][1]));
  const out = []; let j = 1;
  for (let i = 0; i <= n; i++) { const t = L[L.length - 1] * i / n; while (j < L.length - 1 && L[j] < t) j++;
    const u = (t - L[j - 1]) / Math.max(1e-9, L[j] - L[j - 1]); out.push([D[j - 1][0] + (D[j][0] - D[j - 1][0]) * u, D[j - 1][1] + (D[j][1] - D[j - 1][1]) * u]); }
  out[n][0] = 0; return out;
}
// the spine's outlines: its top along the centreline (side view, closed by the hull's back) and its widest half-beam
// (plan view); the bridge module's own plan outline (pod)
(function () {
  const G = SHIPGEO, S = G.spine, top = [], wide = [], r2 = (v) => Math.round(v * 100) / 100;
  for (let m = 49.5; m <= 102.5; m += 0.5) { const ht = shipHull(m).t, R = shipSpineRing(m, ht, 16), d = R[16][1];
    if (d < ht - 0.05) { top.push([m, r2(d)]); wide.push([m, r2(Math.max(...R.map(([x]) => x)))]); } }
  G.spineTop = top; G.spinePlan = wide.map(([m, w]) => [m, -w]).concat(wide.slice().reverse().map(([m, w]) => [m, w]));
  const bw = S.bridge.w; G.pod = bw.map(([m, w]) => [m, -w]).concat(bw.slice().reverse().map(([m, w]) => [m, w]));
})();
// the side and plan outlines, sampled along the ship (smooth curves through these points)
(function () {
  const G = SHIPGEO, ms = []; for (let m = 0; m < 6; m += 0.5) ms.push(m); for (let m = 6; m < 196; m += 2) ms.push(m); for (let m = 196; m <= 200; m += 0.5) ms.push(m);
  const H = ms.map(shipHull), r2 = (v) => Math.round(v * 100) / 100;
  G.top = ms.map((m, i) => [m, r2(H[i].t)]); G.bottom = ms.map((m, i) => [m, r2(H[i].b)]).reverse(); G.halfBeam = ms.map((m, i) => [m, r2(H[i].w)]);
})();
// the rollbar's centreline, s from -1 (port foot) through 0 (crown) to 1 (starboard foot): [m, out (starboard +), d],
// with its chord (fore and aft) and thickness at s
function shipRoll(s) {
  const R = SHIPGEO.rollbar, a = Math.min(1, Math.abs(s)), footD = shipTopAt(R.foot[0], R.foot[1]) + 1.4, e = Math.pow(a, 2.5);
  return { m: R.crown - (R.crown - R.foot[0]) * Math.pow(a, 1.3), out: s * R.foot[1], d: R.top + (footD - R.top) * Math.pow(a, 2.6), chord: 4.4 + 2.2 * e, thick: 1.35 + 0.9 * e };
}
// the weapons pod's half-width and half-height at q (0 at its nose, 1 at its tail)
function shipPodAt(q) { const P = SHIPGEO.wpod, s = Math.pow(Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, q)))), 0.32); return [P.w * s * (1 - 0.16 * q), P.h * s]; }
const shipPoly = (pts, X, Y) => 'M' + pts.map(([a, b]) => X(a).toFixed(1) + ' ' + Y(b).toFixed(1)).join(' L') + ' Z';
const shipRect = ([a, b, c, d], X, Y) => shipPoly([[a, c], [b, c], [b, d], [a, d]], X, Y);
// a nacelle seen side-on (centre c on the cross axis), from its profile; k scales the profile (plan views pass nacelle.w)
function shipNacelle(c, X, Y, k = 1) {
  const N = SHIPGEO.nacelle, up = N.prof.map(([p, r]) => [N.m0 + p, c - r * k]), dn = N.prof.map(([p, r]) => [N.m0 + p, c + r * k]).reverse();
  return 'M' + X(up[0][0]).toFixed(1) + ' ' + Y(up[0][1]).toFixed(1) + shipCurve(up, X, Y) + shipCurve(dn, X, Y) + ' Z';
}
// side view: SVG path strings (also valid input for canvas Path2D)
function shipSide(X, Y) {
  const G = SHIPGEO, T = G.top, B = G.bottom, S = G.spineTop, P = G.wpod, up = [], dn = [];
  // the rollbar seen side-on: the band its sections sweep, from the feet up to the crown
  for (let i = 0; i <= 24; i++) { const r = shipRoll(1 - i / 24); up.push([r.m - r.chord * 0.5, r.d - r.thick]); dn.push([r.m + r.chord * 0.5, r.d + r.thick]); }
  const roll = up.concat([[shipRoll(0).m, shipRoll(0).d - shipRoll(0).thick]], dn.reverse());
  const pu = [], pd = []; for (let i = 0; i <= 20; i++) { const q = i / 20, [, h] = shipPodAt(q), m = P.m[0] + (P.m[1] - P.m[0]) * q; pu.push([m, P.d - h]); pd.push([m, P.d + h]); }
  return {
    hull: 'M' + X(T[0][0]) + ' ' + Y(T[0][1]) + shipCurve(T, X, Y) + ' L' + X(B[0][0]) + ' ' + Y(B[0][1]) + shipCurve(B, X, Y) + ' Z',
    spine: 'M' + X(S[0][0]) + ' ' + Y(S[0][1]) + shipCurve(S, X, Y) + ' Z',
    arch: shipPoly(roll, X, Y), pod: 'M' + X(pu[0][0]) + ' ' + Y(pu[0][1]) + shipCurve(pu, X, Y) + shipCurve(pd.reverse(), X, Y) + ' Z',
    launchers: G.launchers.map(([a, b, , d, , h]) => shipRect([a, b, d - h, d + h], X, Y)).join(' '),
    nacelle: shipNacelle(G.nacelle.d, X, Y), spar: shipPoly(G.spar, X, Y),
  };
}
// plan view, bow left, starboard up (Z takes the cross-beam metres, starboard negative)
function shipPlan(X, Z) {
  const G = SHIPGEO, H = G.halfBeam, up = H.map(([m, b]) => [m, -b]), dn = H.map(([m, b]) => [m, b]).reverse(), P = G.wpod, pu = [], pd = [];
  for (let i = 0; i <= 20; i++) { const q = i / 20, [w] = shipPodAt(q), m = P.m[0] + (P.m[1] - P.m[0]) * q; pu.push([m, -w]); pd.push([m, w]); }
  return {
    hull: 'M' + X(0) + ' ' + Z(0) + shipCurve(up, X, Z) + ' L' + X(dn[0][0]) + ' ' + Z(dn[0][1]) + shipCurve(dn, X, Z) + ' Z',
    spine: shipPoly(G.spinePlan, X, Z), pod: shipPoly(G.pod, X, Z),
    nacs: [-1, 1].map((sd) => shipNacelle(sd * G.nacelle.z, X, Z, G.nacelle.w)), spars: [-1, 1].map((sd) => shipPoly(G.sparPlan.map(([m, z]) => [m, sd * z]), X, Z)),
    // the rollbar's two halves, foot to crown (stroke them)
    rails: [-1, 1].map((sd) => { const p = []; for (let i = 0; i <= 12; i++) { const r = shipRoll(sd * (1 - i / 12)); p.push([r.m, -r.out]); } return 'M' + X(p[0][0]).toFixed(1) + ' ' + Z(p[0][1]).toFixed(1) + shipCurve(p, X, Z); }),
    wpod: 'M' + X(pu[0][0]) + ' ' + Z(pu[0][1]) + shipCurve(pu, X, Z) + shipCurve(pd.reverse(), X, Z) + ' Z',
  };
}
// the depth of the outer skin's top at m, x metres across: the hull's top, or the spine's where it covers the hull
function shipSkinTop(m, x) {
  const H = shipHull(m), ax = Math.abs(x); let t = ax < H.w ? shipTopAt(m, ax) : 99;
  if (m > 49 && m < 102.5) { const f = shipSpineField(m), d0 = Math.min(t, 12) - 0.02;
    if (f(ax, d0) < 1) { let lo = -3, hi = d0; for (let k = 0; k < 22; k++) { const md = (lo + hi) / 2; if (f(ax, md) < 1) hi = md; else lo = md; } t = Math.min(t, hi); } }
  return t;
}
// Deck n's floor plan (SHIPGEO.plans[n]) worked out: every space as a polygon [[m, x], ...] with its door, the corridors
// (ring, straight runs), and the deck's outlines as half-widths along the ship: floor (where the hull reaches the deck's
// floor) and fit (where a room has full headroom). Worked out on first use (the page, the checks and the deck's builder).
const SHIPPLAN = {};
function shipFloorPlan(n) {
  if (SHIPPLAN[n]) return SHIPPLAN[n];
  const P = SHIPGEO.plans[n]; if (!P) return null;
  const [cm, cx] = P.c, rad = Math.PI / 180, floorD = 3.5 * n, out = [], cab = { n: 0 };
  const pt = (r, a) => [cm + r * Math.cos(a * rad), cx + r * Math.sin(a * rad)];
  const bA = (b, r) => Array.isArray(b) ? b[0] + Math.asin(Math.max(-1, Math.min(1, b[1] / r))) / rad : b;
  const bLine = (b) => { const a = Array.isArray(b) ? b[0] : b, o = Array.isArray(b) ? b[1] : 0; return [Math.cos((a + 90) * rad), Math.sin((a + 90) * rad), o]; };
  const arcPts = (r, a0, a1) => { const k = Math.max(2, Math.ceil(Math.abs(a1 - a0) / 3)), o = []; for (let i = 0; i <= k; i++) o.push(pt(r, a0 + (a1 - a0) * i / k)); return o; };
  const arcShape = ([r0, r1, b0, b1]) => {
    let p = arcPts(r1, bA(b0, r1), bA(b1, r1));
    if (r0 > 0.5) p = p.concat(arcPts(r0, bA(b1, r0), bA(b0, r0)));
    else { const [a1, c1, o1] = bLine(b0), [a2, c2, o2] = bLine(b1), det = a1 * c2 - a2 * c1; p.push([cm + (o1 * c2 - o2 * c1) / det, cx + (a1 * o2 - a2 * o1) / det]); }
    return p;
  };
  const shape = (s) => s.box ? [[s.box[0], s.box[2]], [s.box[1], s.box[2]], [s.box[1], s.box[3]], [s.box[0], s.box[3]]]
    : s.arc ? arcShape(s.arc) : s.poly.flatMap((q) => Array.isArray(q) ? [q] : arcPts(q.r, q.a[0], q.a[1]));
  // ids: an explicit id (a '#' in it numbers the rooms that share it, in plan order: '4-C#' -> 4-C01, 4-C02, ...), else
  // deck-number for rooms (Deck 3's scheme); o: one room's own fields over its row's (stage A: rows with a few named rooms)
  const idc = {}, mkId = (t) => t.includes('#') ? t.replace('#', String(idc[t] = (idc[t] || 0) + 1).padStart(2, '0')) : t;
  const add = (sp0, poly, door, b, nm, o) => { const sp = o ? Object.assign({}, sp0, o) : sp0; out.push({ n: nm || sp.n, k: sp.k, t: sp.t || '', poly, door: door || null, b: (o && o.b !== undefined ? o.b : b) || 0,
    id: sp.id ? mkId(sp.id) : sp.t ? '' : n + '-' + String(++cab.n).padStart(2, '0'), nook: sp.nook || 0, via: sp.via || null, up: sp.up || 0,
    win: sp.win ? 1 : 0, wash: sp.wash ? 1 : 0, berth: sp.berth || '', type: sp.type || '', level: sp.level || 0, tag: sp.tag || '', note: sp.note || '', door0: sp.door0 || null, minor: sp.minor ? 1 : 0, line: sp.line || null }); };
  // Stage A shapes (Decks 4-9, Nov 29: the approved second draft, tools/plan_draft.js). Radii about c: a number, or 'in'
  // (the inner ring's outer wall), 'rin' (its centreline), 'out' / 'mid' / 'ring' (the hull ring's inner wall, centreline,
  // outer wall: P.hull, the outer ring that follows the hull), 'edge' (the deck's full-headroom edge, 20 cm in); [one of
  // those, metres more]
  const HR = P.hull, hw = P.w / 2, rin = (P.rings && P.rings[0]) ? P.rings[0][0] : 0, mx = HR ? HR.mx : P.mx;
  const ringR = (a) => shipHullRing(HR, a, P.c, hw), eR = (a) => shipEdgeR(n, a, P.c) - 0.2;
  const R = (r) => Array.isArray(r) ? ((f) => (a) => rAt(f, a) + r[1])(R(r[0])) : r === 'in' ? rin + hw + 0.02 : r === 'rin' ? rin : r === 'out' ? (a) => ringR(a) - hw : r === 'mid' ? ringR : r === 'ring' ? (a) => ringR(a) + hw : r === 'edge' ? eR : r;
  const rAt = (r, a) => typeof r === 'function' ? r(a) : r;
  // arcs sampled at whole multiples of 1.5 degrees (and their ends), so rooms and corridors sharing a curved wall share its chords
  const arcR = (r, a0, a1) => { const o = [pt(rAt(r, a0), a0)], st = 1.5, dir = a1 >= a0 ? 1 : -1;
    for (let a = dir > 0 ? Math.floor(a0 / st + 1e-9) * st + st : Math.ceil(a0 / st - 1e-9) * st - st; dir > 0 ? a < a1 - 1e-6 : a > a1 + 1e-6; a += dir * st) o.push(pt(rAt(r, a), a));
    o.push(pt(rAt(r, a1), a1)); return o; };
  // a room's side near a spoke, pod passage or dock keeps clear of it: the bound angle a at radius r moves out to the
  // passage's half-width + 5 cm (so a side beside a spoke runs parallel to it)
  const spk = (HR ? (HR.spokes || []).map((a) => [a, hw + 0.05]).concat((HR.pods || []).map((a) => [a, 0.65])) : []).concat((P.runs || []).filter((q) => q.ray).map((q) => [q.ray[0], q.ray[3] / 2 + 0.05]))
    .concat(P.spaces.filter((q) => q.t === 'c' && q.s.ray).map((q) => [q.s.ray[0], q.s.ray[3] / 2 + 0.05]));
  const adjA = (a, r) => { for (const [s, off] of spk) { const d = ((a - s + 540) % 360) - 180, need = Math.asin(Math.min(1, off / Math.max(r, off))) / rad; if (Math.abs(d) < 4 && Math.abs(d) > 1e-6 && Math.abs(d) < need) return s + Math.sign(d) * need; } return a; };
  const band = (a0, a1, ra, rb) => { const Ra = R(ra), Rb = R(rb), e = (r, a) => adjA(a, rAt(r, adjA(a, rAt(r, a))));
    return arcR(Rb, e(Rb, a0), e(Rb, a1)).concat(arcR(Ra, e(Ra, a1), e(Ra, a0))); };
  const rayPoly = (a, r0, r1, w) => { const u = [Math.cos(a * rad), Math.sin(a * rad)], v = [-u[1] * w / 2, u[0] * w / 2], A = rAt(R(r0), a), B = rAt(R(r1), a), p = (r, s) => [cm + u[0] * r + s * v[0], cx + u[1] * r + s * v[1]];
    return { poly: [p(A, 1), p(B, 1), p(B, -1), p(A, -1)], line: [p(A, 0), p(B, 0)] }; };
  // a box cut to a circle of radius r about c (rooms inside the inner ring)
  const boxIn = ([m0, m1, x0, x1, r]) => { const q = [], B = [[m0, x0], [m1, x0], [m1, x1], [m0, x1]], rr = r || rin - hw - 0.1;
    B.forEach((a, i) => { const b = B[(i + 1) % 4]; for (let k = 0; k < 24; k++) { const t = k / 24, m = a[0] + (b[0] - a[0]) * t, x = a[1] + (b[1] - a[1]) * t, d = Math.hypot(m - cm, x - cx);
      q.push(d > rr ? [cm + (m - cm) * rr / d, cx + (x - cx) * rr / d] : [m, x]); } }); return q; };
  // a box cut to the deck's outline (the engineering hull): its outer sides follow the full-headroom line (k 2; corridors
  // k 3) 20 cm in, over the longest stretch where that leaves the room at least 30 cm wide
  const hbox = ([m0, m1, x0, x1], k) => { const D = shipDeckOutline(n), h = (m) => D.at(Math.max(0, Math.min(200, m)), k || 2) - 0.2, ms = [];
    for (let m = m0; m < m1 + 1e-6; m = Math.min(m1, m + 0.5)) { ms.push(m); if (m >= m1) break; }
    const lo = (m) => x0 < 0 ? Math.max(x0, -h(m)) : x0, hi = (m) => x1 > 0 ? Math.min(x1, h(m)) : x1, good = ms.map((m) => hi(m) - lo(m) >= 0.3);
    let best = [0, -1], s = -1; good.forEach((g, i) => { if (g && s < 0) s = i; if ((!g || i === ms.length - 1) && s >= 0) { const e = g ? i : i - 1; if (e - s > best[1] - best[0]) best = [s, e]; s = -1; } });
    const M = ms.slice(best[0], best[1] + 1); if (M.length < 2) return [];
    return M.map((m) => [m, lo(m)]).concat(M.slice().reverse().map((m) => [m, hi(m)])); };
  const clipM = (poly, lim) => { const o = []; poly.forEach((a, i) => { const b = poly[(i + 1) % poly.length], fa = lim - a[0], fb = lim - b[0];
    if (fa >= 0) o.push(a); if ((fa >= 0) !== (fb >= 0)) { const t = fa / (fa - fb); o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } }); return o; };
  const polyArea = (p) => { let a = 0; p.forEach(([q, w], i) => { const [e, r] = p[(i + 1) % p.length]; a += q * r - e * w; }); return Math.abs(a / 2); };
  const saucer = (poly) => mx ? clipM(poly, mx) : poly; // the saucer's plan stops at the aft cross corridor (hull.mx)
  // the deck's full-headroom edge along a line out from c at angle a (roadmap 6 P3: rim rooms reach the hull), from r0
  const O = (P.rim || Object.values(P.spaces).some((q) => q.s.rim)) ? shipDeckOutline(n) : null;
  const edgeR = (a, r0, rmax) => { let r = r0; for (; r < rmax; r += 0.25) { const [m, x] = pt(r, a); if (m < 0 || m > 200 || Math.abs(x) > O.at(m, 2)) break; }
    let lo = r - 0.25, hi = r; for (let k = 0; k < 10; k++) { const md = (lo + hi) / 2, [m, x] = pt(md, a); if (m >= 0 && m <= 200 && Math.abs(x) <= O.at(m, 2)) lo = md; else hi = md; } return Math.min(lo, rmax); };
  // a rim room: from radius r0 out to the hull's full-headroom edge less `inset` (and no further than rmax), between
  // bounds b0 and b1 (angles, or [spoke angle, offset] lines)
  const rimShape = (r0, rmax, b0, b1, inset) => { const a0 = bA(b0, r0), a1 = bA(b1, r0), k = Math.max(2, Math.ceil(Math.abs(a1 - a0) / 1.5)), o = [];
    for (let i = 0; i <= k; i++) { const a = a0 + (a1 - a0) * i / k; o.push(pt(Math.max(r0 + 1, edgeR(a, r0, rmax + inset) - inset), a)); }
    return o.concat(arcPts(r0, a1, a0)); };
  for (const sp of P.spaces) {
    const s = sp.s;
    // rows of rooms round c: { arcs: [r0, r1, b0, b1, count, door ('in' on r0, 'out' on r1)] } or out to the hull:
    // { rim: [r0, rmax, b0, b1, count, inset] } (doors on r0). b: berths per room (a number or a list); names: a list to
    // name some of them (a name per room, '' keeps n)
    if (s.arcs || s.rim) { const A = s.arcs || s.rim, [r0, r1, b0, b1, k] = A, a0 = bA(b0, r0), a1 = bA(b1, r0), g = 0.15 * 30 / r0;
      for (let i = 0; i < k; i++) { const c0 = i ? a0 + (a1 - a0) * i / k + g / 2 : b0, c1 = i < k - 1 ? a0 + (a1 - a0) * (i + 1) / k - g / 2 : b1;
        const poly = s.rim ? rimShape(r0, r1, c0, c1, A[5] || 0) : arcShape([r0, r1, c0, c1]), am = (bA(c0, r0) + bA(c1, r0)) / 2;
        add(sp, poly, s.arcs && A[5] === 'out' ? pt(r1, am) : pt(r0, am), Array.isArray(sp.b) ? sp.b[i] : sp.b, sp.names && sp.names[i]); }
    } else if (s.ring) { const [r0, r1, q, o, ws] = s.ring, rm = (r0 + r1) / 2, A0 = bA([q, o], rm), A1 = bA([q + 90, -o], rm), tot = ws.reduce((x, y) => x + y, 0);
      let c = 0; ws.forEach((w, i) => { const a0 = A0 + (A1 - A0) * c / tot; c += w; const a1 = A0 + (A1 - A0) * c / tot;
        const b0 = i ? a0 + 0.15 : [q, o], b1 = i < ws.length - 1 ? a1 - 0.15 : [q + 90, -o];
        add(sp, arcShape([r0, r1, b0, b1]), pt(r0, (bA(b0, r0) + bA(b1, r0)) / 2), (sp.b || [])[i]); });
    } else if (s.spoke) { const [a, o0, o1, rs] = s.spoke, lo = o0 < 0 ? [a, o1] : [a, o0], hi = o0 < 0 ? [a, o0] : [a, o1];
      for (let i = 0; i < rs.length - 1; i++) { const r0 = rs[i] + (i ? 0.05 : 0), r1 = rs[i + 1] - (i < rs.length - 2 ? 0.05 : 0), rm = (r0 + r1) / 2, along = Math.sqrt(rm * rm - o0 * o0);
        const u = [Math.cos(a * rad), Math.sin(a * rad)], v = [Math.cos((a + 90) * rad), Math.sin((a + 90) * rad)];
        add(sp, arcShape([r0, r1, lo, hi]), [cm + u[0] * along + v[0] * o0, cx + u[1] * along + v[1] * o0], (sp.b || [])[i]); }
    // stage A: { band: [a0, a1, ra, rb] } one room between two radii; { row: [a0, a1, count, ra, rb] } a row of them
    // (0.1 degrees apart); { boxIn: [m0, m1, x0, x1, r] }; { hbox: [m0, m1, x0, x1] }; { hrow: [m0, m1, count, x0, x1] }
    // a row of hboxes fore to aft; { ray: [angle, r0, r1, width] } a straight passage out from c. Doors: d, or worked out
    // below (on the ra wall if it meets a corridor, else the longest stretch of wall on one). over: fields per room of a row
    } else if (s.band || s.row) { const [a0, a1, k, ra, rb] = s.row || [s.band[0], s.band[1], 1, s.band[2], s.band[3]], g = s.row ? 0.05 * Math.sign(a1 - a0) : 0;
      for (let i = 0; i < k; i++) { const b0 = a0 + (a1 - a0) * i / k + (i ? g : 0), b1 = a0 + (a1 - a0) * (i + 1) / k - (i < k - 1 ? g : 0), poly = saucer(band(b0, b1, ra, rb));
        if (poly.length < 3 || polyArea(poly) < (sp.b ? 20 : 1)) continue; // (a berthed room cut too small by the cross corridor: left as service space)
        add(sp, poly, sp.d || null, Array.isArray(sp.b) ? sp.b[i] : sp.b, sp.names && sp.names[i], Object.assign({ door0: [rAt(R(ra), (b0 + b1) / 2), (b0 + b1) / 2, rAt(R(rb), (b0 + b1) / 2)] }, (sp.over || [])[i] || {})); }
    } else if (s.hrow) { const [m0, m1, k, x0, x1] = s.hrow;
      for (let i = 0; i < k; i++) add(sp, hbox([m0 + (m1 - m0) * i / k + (i ? 0.05 : 0), m0 + (m1 - m0) * (i + 1) / k - (i < k - 1 ? 0.05 : 0), x0, x1]), sp.d || null, sp.b, sp.names && sp.names[i], (sp.over || [])[i]);
    } else if (s.boxIn || s.hbox) add(sp, s.boxIn ? boxIn(s.boxIn) : hbox(s.hbox), sp.d || null, sp.b);
    else if (s.ray) { const q = rayPoly(...s.ray); add(Object.assign({}, sp, { line: q.line }), q.poly, sp.d || null, sp.b); }
    else add(sp, shape(s), sp.d, sp.b);
  }
  // window nooks: each such cabin's outer wall gets an alcove for its bed(s). Worked out in the room's own frame (as
  // shipRoomLayout: u along the door's wall, v into the room): from the furniture's far edge d out to d + nook, from just
  // inside the left wall (u -0.1) to past the bed(s) (and short of the head). The outer wall's points between the alcove's
  // sides are replaced by its four corners. Kept: poly0 (the room without it, which the layout's clear rectangle comes from)
  // and nookAt { q: [baseL, backL, backR, baseR] as plan [m, x], i: their indices in poly, u0, u1, v0, v1 }.
  const n0 = n, P0 = P; out.forEach((s) => { if (!s.nook || !s.b) return; const L = shipRoomLayout(s); if (!L) return;
    const hd = L.items.find((i) => i.k === 'head'), u0 = -0.1, u1 = s.b > 1 ? hd.u0 - 0.02 : 1.25, vb = L.d + s.nook, P = s.poly, n = P.length;
    const Q = P.map((p) => [(p[0] - L.o[0]) * L.ux[0] + (p[1] - L.o[1]) * L.ux[1], (p[0] - L.o[0]) * L.uy[0] + (p[1] - L.o[1]) * L.uy[1]]);
    const cross = (us) => { let best = null; Q.forEach((a, i) => { const b = Q[(i + 1) % n]; if ((a[0] - us) * (b[0] - us) < 0) { const v = a[1] + (b[1] - a[1]) * (us - a[0]) / (b[0] - a[0]); if (!best || v > best.v) best = { i, v }; } }); return best; };
    const cl = cross(u0), cr = cross(u1); if (!cl || !cr) return;
    const run = (a, b) => { const r = []; for (let k = (a + 1) % n; k !== (b + 1) % n; k = (k + 1) % n) r.push(k); return r; };
    const fwd = cl.i === cr.i ? Q[(cl.i + 1) % n][0] > Q[cl.i][0] : run(cl.i, cr.i).every((k) => Q[k][0] > u0 && Q[k][0] < u1);
    const bL = L.at(u0, cl.v), kL = L.at(u0, vb), kR = L.at(u1, vb), bR = L.at(u1, cr.v), np = [];
    const [from, to] = fwd ? [cr.i, cl.i] : [cl.i, cr.i]; for (let k = (from + 1) % n; ; k = (k + 1) % n) { np.push(P[k]); if (k === to) break; }
    const at = np.length; np.push(...(fwd ? [bL, kL, kR, bR] : [bR, kR, kL, bL]));
    // the window: a rectangle inside the alcove (12 cm off its walls) where nothing but the hull's top skin is overhead
    // (deeper than the deck above's floor) with room for a light well over the ceiling; narrowed away from the spine
    const okAt = (u, v) => { const [m, x] = L.at(u, v), k = shipSkinTop(m, x); return k > 3.5 * (n0 - 1) + 0.05 && k < floorD - P0.room - 0.2; };
    const side = (u, a, b) => [0, 1, 2, 3].every((j) => okAt(u, a + (b - a) * j / 3));
    let a = u0 + 0.12, b = u1 - 0.12; const c0 = L.d + 0.15, c1 = vb - 0.12;
    for (let k = 0; k < 60 && b - a > 0.6; k++) { const l = side(a, c0, c1), r = side(b, c0, c1); if (l && r) break; if (!l) a += 0.05; if (!r) b -= 0.05; }
    let R = b - a > 0.6 && side(a, c0, c1) && side(b, c0, c1) && side((a + b) / 2, c0, c1) ? [a, b, c0, c1] : null;
    // where the spine cuts across the alcove (cabin 3-20), the largest clear rectangle on a 10 cm grid instead
    if (!R) { const U0 = u0 + 0.12, U1 = u1 - 0.12, g = []; for (let u = U0; u <= U1 + 1e-6; u += 0.1) { const col = []; for (let v = c0; v <= c1 + 1e-6; v += 0.1) col.push(okAt(u, v)); g.push(col); }
      let best = 0; for (let i = 0; i < g.length; i++) for (let j = i + 5; j < g.length; j++) for (let k = 0; k < g[0].length; k++) for (let l = k + 5; l < g[0].length; l++) {
        const A = (j - i) * (l - k); if (A <= best) continue; let ok = true; for (let x = i; x <= j && ok; x++) for (let y = k; y <= l && ok; y++) ok = g[x][y]; if (ok) { best = A; R = [U0 + i * 0.1, U0 + j * 0.1, c0 + k * 0.1, c0 + l * 0.1]; } } }
    const win = R ? { u0: R[0], u1: R[1], v0: R[2], v1: R[3], q: [L.at(R[0], R[2]), L.at(R[0], R[3]), L.at(R[1], R[3]), L.at(R[1], R[2])] } : null;
    s.poly0 = P; s.poly = np; s.nookAt = { q: [bL, kL, kR, bR], i: fwd ? [at, at + 1, at + 2, at + 3] : [at + 3, at + 2, at + 1, at], u0, u1, v0: L.d, v1: vb, win }; });
  // corridors: the ring (an annulus), and each spoke as a straight run from the centre
  // rings: [[radius, width], ...] for decks with more than one (P.ring, Deck 3's single ring, is the first); spokes
  // [angle, outer radius, inner radius (default 0: from the centre)]
  const [Rr, Rw] = P.ring || [0, 0], h = P.w / 2, ringsAll = (P.ring ? [P.ring] : []).concat(P.rings || []), pieces = [];
  // every corridor piece also keeps its centreline (line) and width, for the corridor graph (shipCorridorGraph)
  const piece = (poly, line, w, o) => { pieces.push(Object.assign({ poly, line, w }, o || {})); return poly; };
  const boxLine = ([m0, m1, x0, x1]) => m1 - m0 >= x1 - x0 ? [[m0, (x0 + x1) / 2], [m1, (x0 + x1) / 2]] : [[(m0 + m1) / 2, x0], [(m0 + m1) / 2, x1]];
  const runs = (P.spokes || []).map(([a, r, r0]) => {
    const u = [Math.cos(a * rad), Math.sin(a * rad)], v = [-u[1], u[0]], e = [cm + u[0] * r, cx + u[1] * r], b = [cm + u[0] * (r0 || 0), cx + u[1] * (r0 || 0)];
    return piece([[b[0] + v[0] * h, b[1] + v[1] * h], [e[0] + v[0] * h, e[1] + v[1] * h], [e[0] - v[0] * h, e[1] - v[1] * h], [b[0] - v[0] * h, b[1] - v[1] * h]], [b, e], P.w); });
  // stage A runs: { box }, { hbox, k } (cut to the deck's outline, k 3 the corridor line), { ray: [angle, r0, r1, width] }
  // (radii as for rooms), a raw polygon (older plans). The hull ring (P.hull): runs of corridor round the saucer between
  // its gaps, band spokes from the inner ring out to it, escape-pod passages (1.2 m) from it to the hull with a pod either
  // side at their ends, all stopping at the aft cross corridor (hull.mx + its width)
  (P.runs || []).forEach((q) => { if (Array.isArray(q)) { runs.push(piece(q, null, P.w)); return; }
    if (q.box) { const [m0, m1, x0, x1] = q.box; runs.push(piece([[m0, x0], [m1, x0], [m1, x1], [m0, x1]], boxLine(q.box), Math.min(m1 - m0, x1 - x0))); }
    else if (q.hbox) { const p = hbox(q.hbox, q.k || 3), [m0, m1, x0, x1] = q.hbox, ls = p.map(([, x]) => x); if (p.length) runs.push(piece(p, m1 - m0 >= x1 - x0 ? [[p[0][0], (x0 + x1) / 2], [p[p.length / 2 - 1][0], (x0 + x1) / 2]] : [[(m0 + m1) / 2, Math.min(...ls)], [(m0 + m1) / 2, Math.max(...ls)]], Math.min(m1 - m0, x1 - x0))); }
    else if (q.ray) { const r = rayPoly(...q.ray); runs.push(piece(r.poly, r.line, q.ray[3], { minor: q.minor ? 1 : 0 })); } });
  const pods = [];
  if (HR) { const cut = (p) => mx ? clipM(p, mx + P.w) : p;
    let a = 0; const spans = []; (HR.gaps || []).concat([[400, 400]]).forEach(([g0, g1]) => { if (g0 > a) spans.push([a, g0]); a = g1; }); if (a < 360) spans.push([a, 360]);
    spans.forEach(([a0, a1]) => { const p = cut(arcR((t) => ringR(t) + hw, a0, a1).concat(arcR((t) => ringR(t) - hw, a1, a0))); if (p.length < 3) return;
      const line = arcR(ringR, a0, a1).filter(([m]) => !mx || m <= mx + P.w); runs.push(piece(p, line, P.w)); });
    (HR.spokes || []).forEach((t) => { const r = rayPoly(t, 'rin', 'mid', P.w); runs.push(piece(cut(r.poly), r.line, P.w)); });
    (HR.pods || []).forEach((t) => { const r = rayPoly(t, 'mid', 'edge', 1.2); runs.push(piece(r.poly, r.line, 1.2, { minor: 1 }));
      const r1 = eR(t); [-1.1, 1.1].forEach((s) => [0.5, 1.8].forEach((dr) => pods.push(pt(r1 - dr, t + s * 60 / (r1 - dr))))); }); }
  (P.podAt || []).forEach((t) => pods.push(pt(eR(t) - 1.1, t)));
  ringsAll.forEach(([r, w]) => pieces.push({ ring: [r - w / 2, r + w / 2], line: arcPts(r, 0, 360), w, closed: true }));
  out.filter((s) => s.t === 'c').forEach((s) => pieces.push({ poly: s.poly, line: s.line || (() => { const b = s.poly.reduce((o, [m, x]) => [Math.min(o[0], m), Math.max(o[1], m), Math.min(o[2], x), Math.max(o[3], x)], [1e9, -1e9, 1e9, -1e9]); return boxLine(b); })(),
    w: 2.2, space: s, minor: s.minor }));
  const corr = { ring: P.ring ? [Rr - Rw / 2, Rr + Rw / 2] : null, rings: ringsAll.map(([r, w]) => [r - w / 2, r + w / 2]), runs, pieces };
  // doors worked out (stage A plans): a band room's on its ra wall (else its rb wall) where that meets a corridor, else
  // the middle of the longest stretch of wall along a corridor (passages to the escape pods and docks only if nothing else)
  const inPl = (Q, m, x) => { let c = false; for (let i = 0, j = Q.length - 1; i < Q.length; j = i++) { const [am, ax] = Q[i], [bm, bx] = Q[j]; if ((ax > x) !== (bx > x) && m < (bm - am) * (x - ax) / (bx - ax) + am) c = !c; } return c; };
  pieces.forEach((q) => { q.bb = q.ring ? [cm - q.ring[1], cm + q.ring[1], cx - q.ring[1], cx + q.ring[1]] : q.poly.reduce((o, [m, x]) => [Math.min(o[0], m), Math.max(o[1], m), Math.min(o[2], x), Math.max(o[3], x)], [1e9, -1e9, 1e9, -1e9]); });
  const inPiece = (q, m, x) => m >= q.bb[0] && m <= q.bb[1] && x >= q.bb[2] && x <= q.bb[3] && (q.ring ? (() => { const r = Math.hypot(m - cm, x - cx); return r >= q.ring[0] && r <= q.ring[1]; })() : inPl(q.poly, m, x));
  const corrAt = (m, x, minor) => pieces.some((q) => (minor || !q.minor) && inPiece(q, m, x));
  if (P.auto) out.forEach((s) => { if (s.door || s.t === 'c' || s.t === 'v' || s.up || s.poly.length < 3) return;
    const P2 = s.poly, inS = (m, x) => inPl(P2, m, x), probe = (p, d) => { const L = Math.hypot(d[0], d[1]) || 1, u = [d[0] / L, d[1] / L], a = [p[0] + u[0] * 0.3, p[1] + u[1] * 0.3], b = [p[0] - u[0] * 0.3, p[1] - u[1] * 0.3];
      return inS(...a) && !inS(...b) ? b : inS(...b) && !inS(...a) ? a : null; };
    if (s.door0) { const [ra, am, rb] = s.door0; for (const r of [ra, rb]) { const p = pt(r, am), q = probe(p, [Math.cos(am * rad), Math.sin(am * rad)]); if (q && corrAt(...q)) { s.door = p; return; } } }
    for (const minor of [false, true]) { const smp = []; P2.forEach((a, i) => { const b = P2[(i + 1) % P2.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), nrm = [-(b[1] - a[1]), b[0] - a[0]];
        for (let t = 0.1; t < L - 0.05; t += 0.2) { const p = [a[0] + (b[0] - a[0]) * t / L, a[1] + (b[1] - a[1]) * t / L], q = probe(p, nrm); smp.push({ p, on: !!(q && corrAt(...q, minor)), i }); } });
      let best = null, run = []; const close = () => { if (run.length && (!best || run.length > best.length)) best = run; run = []; };
      smp.concat(smp).forEach((q, j) => { if (q.on && run.length < smp.length) run.push(q); else close(); }); close();
      if (best && best.length >= 3) { s.door = best[Math.floor(best.length / 2)].p; return; } } });
  // outlines: half-widths every metre where the hull reaches the floor, and where a room has its full headroom
  const lim = floorD - P.room - P.clear, floor = [], fit = [];
  const halfAt = (m, ok) => { if (!ok(0)) return 0; let lo = 0, hi = 60; for (let k = 0; k < 18; k++) { const md = (lo + hi) / 2; if (ok(md)) lo = md; else hi = md; } return lo; };
  for (let m = 0; m <= 200; m += 1) { const H = shipHull(m);
    floor.push([m, halfAt(m, (x) => { const an = Math.atan2(floorD - H.dc, x); return Math.hypot(x, floorD - H.dc) <= H.r(an); })]);
    fit.push([m, halfAt(m, (x) => shipSkinTop(m, x) <= lim)]); }
  return (SHIPPLAN[n] = { n, P, spaces: out, corr, floor, fit, lim, limCorr: floorD - P.corr - P.clear, pods });
}
// The hull (or the spine, where it covers the hull) cut level at depth d: its half-width at m (0 where it doesn't reach d).
// Every slice of the hull is one span about the centreline, so the half-width is found by halving the step.
function shipHalfAt(m, d) {
  const H = shipHull(m), sp = m > 49 && m < 102.5 ? shipSpineField(m) : null, dy = d - H.dc;
  const inside = (x) => Math.hypot(x, dy) <= H.r(Math.atan2(dy, x)) || (sp ? sp(x, d) < 1 : false);
  if (!inside(0)) return 0; let lo = 0, hi = 60; for (let k = 0; k < 20; k++) { const md = (lo + hi) / 2; if (inside(md)) lo = md; else hi = md; } return lo;
}
// Deck n's true outline (roadmap section 6, stage P1, Nov 28): the hull cut at the deck's floor (0.3 m under it, for the
// plating and the skin, and at least 1 m of air over it), at a room's full headroom (STD room height + 0.35 m clear, as
// check_plan's headroom test) and a corridor's, and at eye height (1.6 m). rows: [m, floor, room, corr, eye] half-widths
// every half metre (room and corr never wider than the floor). A room's outer wall can stand on the room line; between it
// and the floor line is low service space. win: where eye and room differ by under 1.6 m the hull's side is steep enough
// at eye height for a side window (on the saucer's flat top and belly it isn't: Deck 3 uses window nooks overhead).
// runs: the m ranges with floor. poly: { floor, room, corr } closed outlines [m, x] per run. Worked out on first use.
const SHIPOUT = {}, SHIPDECK = { room: 2.75, corr: 2.6, clear: 0.35, under: 0.3, eye: 1.6, win: 1.6, step: 0.5 };
function shipDeckOutline(n) {
  if (SHIPOUT[n]) return SHIPOUT[n];
  const D = SHIPDECK, fl = 3.5 * n, lim = fl - D.room - D.clear, limC = fl - D.corr - D.clear, rows = [], r2 = (v) => Math.round(v * 100) / 100;
  for (let m = 0; m <= 200 + 1e-6; m += D.step) { const f = Math.min(shipHalfAt(m, fl + D.under), shipHalfAt(m, fl - 1)); // floor: structure under it and at least 1 m of air over it
    rows.push(f > 0 ? [m, r2(f), r2(Math.min(f, shipHalfAt(m, lim))), r2(Math.min(f, shipHalfAt(m, limC))), r2(shipHalfAt(m, fl - D.eye))] : [m, 0, 0, 0, 0]); }
  const runs = []; let a = null;
  rows.forEach(([m, f], i) => { if (f > 0.3 && a === null) a = i; if ((f <= 0.3 || i === rows.length - 1) && a !== null) { const b = f > 0.3 ? i : i - 1; if (b > a) runs.push([a, b]); a = null; } });
  const outl = (k) => runs.map(([i0, i1]) => { const q = rows.slice(i0, i1 + 1).filter((r) => r[k] > 0.05); return q.map((r) => [r[0], -r[k]]).concat(q.slice().reverse().map((r) => [r[0], r[k]])); }).filter((p) => p.length > 2);
  const area = (k) => rows.reduce((s, r) => s + 2 * r[k] * D.step, 0), win = [];
  rows.forEach((r) => { const ok = r[2] > 0.5 && Math.abs(r[4] - r[2]) < D.win, w = win[win.length - 1]; if (ok && w && w[1] >= r[0] - D.step - 1e-6) w[1] = r[0]; else if (ok) win.push([r[0], r[0]]); });
  return (SHIPOUT[n] = { n, floorD: fl, lim, limCorr: limC, rows, runs: runs.map(([i0, i1]) => [rows[i0][0], rows[i1][0]]),
    poly: { floor: outl(1), room: outl(2), corr: outl(3) }, area: { floor: Math.round(area(1)), room: Math.round(area(2)) }, win,
    // half-widths at any m (straight between the rows)
    at(m, k = 2) { const i = Math.max(0, Math.min(rows.length - 2, Math.floor(m / D.step))), t = Math.max(0, Math.min(1, (m - rows[i][0]) / D.step)); return rows[i][k] + (rows[i + 1][k] - rows[i][k]) * t; } });
}
// Deck n's full-headroom edge along a ray from c ([m, x]) at angle a (degrees; 0 aft, 90 starboard), and the saucer's
// hull ring (stage A, from the approved draft): the outer ring on Decks 4 and 5 follows the hull, the same line on both
// so the walls stack; its centreline sits H.rim + half a corridor inside the nearer of the decks' (H.decks) edges, so
// rim rooms keep one depth all the way round and the saucer's extra length fore and aft goes to the band between the rings.
const SHIPEDGE = {};
function shipEdgeR(n, a, c) {
  const key = n + ',' + a.toFixed(4) + ',' + c[0] + ',' + c[1]; if (SHIPEDGE[key] !== undefined) return SHIPEDGE[key];
  const O = shipDeckOutline(n), t = a * Math.PI / 180, cs = Math.cos(t), sn = Math.sin(t);
  const ok = (r) => { const m = c[0] + r * cs, x = c[1] + r * sn; return m >= 0 && m <= 200 && Math.abs(x) <= O.at(m, 2); };
  let r = 2; while (r < 70 && ok(r)) r += 0.25; let lo = r - 0.25, hi = r; for (let k = 0; k < 12; k++) { const md = (lo + hi) / 2; if (ok(md)) lo = md; else hi = md; }
  return (SHIPEDGE[key] = r >= 70 ? 70 : lo);
}
function shipHullRing(H, a, c, hw) { return Math.min(...H.decks.map((d) => shipEdgeR(d, a, c))) - H.rim - hw; }
// The corridor graph and the wall slots of deck n (stage A, Nov 29), worked out from its floor plan on first use.
// Graph: nodes at junctions, corridor ends and doors (k 'junction', 'end', 'door' with the room's id and whether it is a
// lift), edges [a, b, length in m] along the corridors' centrelines, from each door to the corridor, and through a room to
// a room or passage that opens off it (via). reach: the nodes reachable from any lift door. For reachability now, crew
// routes later. Slots: spots on the corridor walls reserved for the dressing phase (stage G) about every 6 m and at each
// junction and lift, never at a door or an opening: { p [m, x] on the wall, f facing into the corridor, k what goes there
// (panel, extinguisher, terminal, display, alarm, arms) }.
function shipCorridorGraph(n) {
  const F = shipFloorPlan(n); if (!F) return null; if (F.graph) return F.graph;
  const [cm, cx] = F.P.c, pcs = F.corr.pieces, nodes = [], edges = [], at = pcs.map(() => []);
  const inPl = (Q, m, x) => { let c = false; for (let i = 0, j = Q.length - 1; i < Q.length; j = i++) { const [am, ax] = Q[i], [bm, bx] = Q[j]; if ((ax > x) !== (bx > x) && m < (bm - am) * (x - ax) / (bx - ax) + am) c = !c; } return c; };
  const inQ = (q, m, x) => m >= q.bb[0] - 0.01 && m <= q.bb[1] + 0.01 && x >= q.bb[2] - 0.01 && x <= q.bb[3] + 0.01 && (q.ring ? (() => { const r = Math.hypot(m - cm, x - cx); return r >= q.ring[0] && r <= q.ring[1]; })() : inPl(q.poly, m, x));
  const nearQ = (q, m, x, d) => inQ(q, m, x) || [0, 1, 2, 3, 4, 5, 6, 7].some((k) => inQ(q, m + d * Math.cos(k * Math.PI / 4), x + d * Math.sin(k * Math.PI / 4)));
  // each line as a polyline with cumulative lengths; project a point onto it
  pcs.forEach((q) => { const L = q.line, c = [0]; for (let i = 1; i < L.length; i++) c.push(c[i - 1] + Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1])); q.cum = c; q.len = c[c.length - 1]; });
  const proj = (q, p) => { let best = null; const L = q.line; for (let i = 0; i + 1 < L.length; i++) { const a = L[i], b = L[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1e-9, t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / l2)), c = [a[0] + dx * t, a[1] + dz * t], d = Math.hypot(c[0] - p[0], c[1] - p[1]);
    if (!best || d < best.d) best = { d, p: c, t: q.cum[i] + t * Math.sqrt(l2), i }; } return best; };
  const node = (p, k, o) => { for (const q of nodes) if (q.k !== 'door' && k !== 'door' && Math.hypot(q.p[0] - p[0], q.p[1] - p[1]) < 0.3) { if (k === 'junction') q.k = k; return q.i; }
    nodes.push(Object.assign({ i: nodes.length, p, k }, o || {})); return nodes.length - 1; };
  const on = (j, t, i) => at[j].push([t, i]), edge = (a, b, L) => { if (a !== b) edges.push([a, b, +(L === undefined ? Math.hypot(nodes[a].p[0] - nodes[b].p[0], nodes[a].p[1] - nodes[b].p[1]) : L).toFixed(2)]); };
  // ends of open lines; junctions where lines cross, and where a line's end lies in another piece
  pcs.forEach((q, j) => { if (!q.closed) { on(j, 0, node(q.line[0], 'end')); on(j, q.len, node(q.line[q.line.length - 1], 'end')); } });
  const joined = new Set(), ov = (a, b) => a.bb[0] <= b.bb[1] + 0.5 && b.bb[0] <= a.bb[1] + 0.5 && a.bb[2] <= b.bb[3] + 0.5 && b.bb[2] <= a.bb[3] + 0.5;
  pcs.forEach((a, i) => pcs.forEach((b, j) => { if (j <= i || !ov(a, b)) return;
    for (let s = 0; s + 1 < a.line.length; s++) for (let u = 0; u + 1 < b.line.length; u++) { const p = a.line[s], p2 = a.line[s + 1], q = b.line[u], q2 = b.line[u + 1], r = [p2[0] - p[0], p2[1] - p[1]], w = [q2[0] - q[0], q2[1] - q[1]], dn = r[0] * w[1] - r[1] * w[0];
      if (Math.abs(dn) < 1e-9) continue; const t = ((q[0] - p[0]) * w[1] - (q[1] - p[1]) * w[0]) / dn, v = ((q[0] - p[0]) * r[1] - (q[1] - p[1]) * r[0]) / dn;
      if (t < 0 || t > 1 || v < 0 || v > 1) continue; const c = [p[0] + r[0] * t, p[1] + r[1] * t], k = node(c, 'junction');
      on(i, a.cum[s] + t * Math.hypot(...r), k); on(j, b.cum[u] + v * Math.hypot(...w), k); joined.add(i + ',' + j); }
    [[a, i, b, j], [b, j, a, i]].forEach(([A, ia, B, ib]) => { if (A.closed) return; [A.line[0], A.line[A.line.length - 1]].forEach((e, z) => { if (!nearQ(B, e[0], e[1], 0.35)) return;
      const pr = proj(B, e), k = node(pr.p, 'junction'); on(ib, pr.t, k); const ke = node(e, 'junction'); on(ia, z ? A.len : 0, ke); edge(ke, k); joined.add(i + ',' + j); }); });
    // pieces that meet side by side with neither line reaching the other: through the middle of where their walls meet
    if (!joined.has(i + ',' + j) && !(a.ring && b.ring)) { const [A, B, ia, ib] = a.ring ? [b, a, j, i] : [a, b, i, j], cs = [];
      A.poly.forEach((p, k) => { const q = A.poly[(k + 1) % A.poly.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]); for (let t = 0; t < L; t += 0.25) { const c = [p[0] + (q[0] - p[0]) * t / L, p[1] + (q[1] - p[1]) * t / L]; if (nearQ(B, c[0], c[1], 0.35)) cs.push(c); } });
      if (cs.length > 2) { const c = cs[Math.floor(cs.length / 2)], kc = node(c, 'junction'); [[A, ia], [B, ib]].forEach(([Q, iq]) => { const pr = proj(Q, c), k = node(pr.p, 'junction'); on(iq, pr.t, k); edge(kc, k); }); } } }));
  // doors: onto the nearest corridor's centreline, or through the room they open off (via: an id or a name)
  const byId = (v) => F.spaces.find((s) => s.id === v) || F.spaces.find((s) => s.n === v), dn = new Map();
  F.spaces.forEach((s) => { if (!s.door || s.t === 'v' || (s.t === 'c' && !s.via)) return; const k = node(s.door, 'door', { room: s.id || s.n, lift: s.t === 'lift' }); dn.set(s, k);
    if (s.via) return; const j = pcs.findIndex((q) => !q.minor && nearQ(q, s.door[0], s.door[1], 0.35)), jj = j >= 0 ? j : pcs.findIndex((q) => nearQ(q, s.door[0], s.door[1], 0.35)); if (jj < 0) return;
    const pr = proj(pcs[jj], s.door), c = node(pr.p, 'junction'); on(jj, pr.t, c); edge(k, c); });
  F.spaces.forEach((s) => { if (!s.via || !dn.has(s)) return; const v = byId(s.via); if (v && dn.has(v)) edge(dn.get(s), dn.get(v));
    if (s.t === 'c') { const j = pcs.findIndex((q) => q.space === s); if (j >= 0) { const pr = proj(pcs[j], s.door), c = node(pr.p, 'junction'); on(j, pr.t, c); edge(dn.get(s), c); } } });
  // along each line between its nodes, in order (round the ring for a closed one)
  pcs.forEach((q, j) => { const L = at[j].sort((p, r) => p[0] - r[0]); for (let i = 0; i + 1 < L.length; i++) edge(L[i][1], L[i + 1][1], L[i + 1][0] - L[i][0]);
    if (q.closed && L.length > 1) edge(L[L.length - 1][1], L[0][1], q.len - L[L.length - 1][0] + L[0][0]); });
  const adj = nodes.map(() => []); edges.forEach(([a, b]) => { adj[a].push(b); adj[b].push(a); });
  const reach = new Set(), st = nodes.filter((q) => q.lift).map((q) => q.i); st.forEach((i) => reach.add(i));
  while (st.length) { const i = st.pop(); adj[i].forEach((j) => { if (!reach.has(j)) { reach.add(j); st.push(j); } }); }
  // wall slots
  // (a corridor junction: three or more corridor edges meet there, not counting the edges to doors)
  const isJ = (q) => q.k === 'junction' && adj[q.i].filter((j) => nodes[j].k !== 'door').length > 2;
  const doors = F.spaces.filter((s) => s.door).map((s) => s.door), junc = nodes.filter(isJ).map((q) => q.p), slots = [];
  const inAny = (m, x) => pcs.some((q) => inQ(q, m, x)), CYC = ['panel', 'extinguisher', 'terminal', 'display', 'panel', 'arms'];
  const tryAt = (q, t, side, k, dDoor, dJ) => { const L = q.line; let i = 0; while (i < L.length - 2 && q.cum[i + 1] < t) i++;
    const a = L[i], b = L[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], f = (t - q.cum[i]) / l, p = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f], nr = [-u[1], u[0]];
    for (const sd of [side, -side]) { const hw = q.w / 2, w = [p[0] + nr[0] * sd * hw, p[1] + nr[1] * sd * hw], ins = [p[0] + nr[0] * sd * (hw - 0.2), p[1] + nr[1] * sd * (hw - 0.2)], o = [p[0] + nr[0] * sd * (hw + 0.2), p[1] + nr[1] * sd * (hw + 0.2)];
      if (!inQ(q, ...ins) || inAny(...o) || doors.some((d) => Math.hypot(d[0] - w[0], d[1] - w[1]) < dDoor) || junc.some((c) => Math.hypot(c[0] - p[0], c[1] - p[1]) < dJ)) continue;
      if (slots.some((s) => Math.hypot(s.p[0] - w[0], s.p[1] - w[1]) < 1.5)) return null;
      const s = { p: [+w[0].toFixed(2), +w[1].toFixed(2)], f: [+(-nr[0] * sd).toFixed(3), +(-nr[1] * sd).toFixed(3)], k }; slots.push(s); return s; } return null; };
  pcs.forEach((q) => { if (q.minor || q.len < 4) return; let c = 0; for (let t = 3; t < q.len - 1; t += 6) if (tryAt(q, t, c % 2 ? -1 : 1, CYC[c % CYC.length], 1.2, 2.0)) c++; });
  nodes.forEach((v) => { if (!isJ(v) && !v.lift) return; const near = v.lift ? (() => { const j = adj[v.i].find((k) => nodes[k].k !== 'door'); return j === undefined ? v.p : nodes[j].p; })() : v.p;
    for (const q of pcs) { if (q.minor || !nearQ(q, near[0], near[1], 0.05)) continue; const pr = proj(q, near); let done = false;
      for (const dt of [1.8, -1.8, 2.8, -2.8]) if (pr.t + dt > 0.2 && pr.t + dt < q.len - 0.2 && tryAt(q, pr.t + dt, 1, v.lift ? 'display' : 'alarm', v.lift ? 0.9 : 1.2, v.lift ? 0 : 1.2)) { done = true; break; }
      if (done) break; } });
  return (F.graph = { nodes, edges, reach, slots });
}
// A cabin's furniture layout (roadmap C), from its plan space (shipFloorPlan: poly, door, b berths): the same for the
// deck-plan page, the checks and the 3D builder. The room's frame: u along the door's wall (from the left end of the
// clear rectangle), v from that wall into the room. A clear strip along the door's wall (v < 0.85), so the door can sit
// anywhere on it; the head (shower, toilet, basin) in the far right corner; beds along the left wall, headboards to the
// far wall (two singles side by side when there is room, else a bunk); a desk on the left wall nearer the door, a
// wardrobe on the right. Returns { o, ux, uy (plan vectors), w, d, items: [{ k, u0, u1, v0, v1 }], at(u, v) -> [m, x] }.
function shipRoomLayout(sp) {
  if (!sp || !sp.door || !sp.b) return null;
  const P = sp.poly0 || sp.poly, dr = sp.door, n = P.length; let best = null;
  P.forEach((a, i) => { const b = P[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.3) return;
    const t = Math.max(0, Math.min(1, ((dr[0] - a[0]) * (b[0] - a[0]) + (dr[1] - a[1]) * (b[1] - a[1])) / (L * L))), d = Math.hypot(a[0] + t * (b[0] - a[0]) - dr[0], a[1] + t * (b[1] - a[1]) - dr[1]);
    if (!best || d < best.d) best = { d, ux: [(b[0] - a[0]) / L, (b[1] - a[1]) / L] }; });
  const c = P.reduce((q, p) => [q[0] + p[0] / n, q[1] + p[1] / n], [0, 0]); let ux = best.ux, uy = [-ux[1], ux[0]];
  if ((c[0] - dr[0]) * uy[0] + (c[1] - dr[1]) * uy[1] < 0) uy = [-uy[0], -uy[1]];
  const L = P.map(([m, x]) => [(m - dr[0]) * ux[0] + (x - dr[1]) * ux[1], (m - dr[0]) * uy[0] + (x - dr[1]) * uy[1]]);
  // the polygon's x interval at height v
  const span = (v) => { const xs = []; L.forEach((a, i) => { const b = L[(i + 1) % n]; if ((a[1] - v) * (b[1] - v) <= 0 && a[1] !== b[1]) xs.push(a[0] + (b[0] - a[0]) * (v - a[1]) / (b[1] - a[1])); });
    const l = xs.filter((x) => x <= 0), r = xs.filter((x) => x >= 0); return l.length && r.length ? [Math.max(...l), Math.min(...r)] : null; };
  const I = 0.1, top = Math.max(...L.map((p) => p[1])); let xa = -1e9, xb = 1e9, d = 0.15;
  for (let v = 0.15; v <= top - I; v += 0.05) { const s = span(v); if (!s) break; const a = Math.max(xa, s[0] + I), b = Math.min(xb, s[1] - I); if (b - a < 3.2) break; xa = a; xb = b; d = v; }
  const w = xb - xa, o = [dr[0] + ux[0] * xa + uy[0] * I, dr[1] + ux[1] * xa + uy[1] * I]; d -= I;
  const items = [], it = (k, u0, u1, v0, v1) => items.push({ k, u0, u1, v0, v1 });
  // quad rooms (wash: they share a washroom along the corridor, Designer Nov 28): two bunks (four berths) on the far wall, a
  // locker per berth on the right wall, a desk and chair on the left; no head of their own
  if (sp.wash) { const bw = Math.min(2.1, (w - 0.3) / 2); it('bunk', 0, 0.95, d - 2.1, d); if (sp.b > 2) it('bunk', w - 0.95, w, d - 2.1, d);
    const lk = Math.min(4, sp.b), lw = 0.55; for (let i = 0; i < lk; i++) if (0.9 + (i + 1) * lw <= d - 2.15) it('locker', w - 0.6, w, 0.9 + i * lw, 0.9 + (i + 1) * lw);
    const dl = Math.min(1.3, d - 3.1); if (dl >= 0.8) { it('desk', 0, 0.62, 0.9, 0.9 + dl); it('chair', 0.75, 1.25, 0.9 + dl / 2 - 0.25, 0.9 + dl / 2 + 0.25); }
    return { o, ux, uy, w, d, items, at: (u, v) => [o[0] + ux[0] * u + uy[0] * v, o[1] + ux[1] * u + uy[1] * v], span: (v) => { const q = span(v + I); return q ? [q[0] - xa, q[1] - xa] : [0, w]; } }; }
  const hw = Math.max(1.3, Math.min(1.6, w - (sp.b > 1 ? 2.6 : 2.15))); it('head', w - hw, w, d - 2.0, d);
  const nk = sp.nookAt, bv0 = nk ? d + 0.15 : d - 2.1, bv1 = bv0 + 2.1; // a window nook takes the bed(s) (shipFloorPlan)
  if (sp.b > 1 && w - hw >= 2.55) { it('bed', 0, 0.95, bv0, bv1); const u = nk ? nk.u1 - 1.05 : 1.6; it('bed', u, u + 0.95, bv0, bv1); }
  else it(sp.b > 1 ? 'bunk' : 'bed', 0, 0.95, bv0, bv1);
  const dl = Math.min(1.3, d - 3.05); if (dl >= 0.8) { it('desk', 0, 0.62, 0.9, 0.9 + dl); it('chair', 0.75, 1.25, 0.9 + dl / 2 - 0.25, 0.9 + dl / 2 + 0.25); }
  if (d - 2.0 - 0.9 >= 0.7) it('wardrobe', w - 0.62, w, 0.9, Math.min(2.1, d - 2.05));
  // span(v): where the room's real walls are at depth v, as [left, right] in u (the clear rectangle can sit inside a
  // room that widens, so partitions run on to the real wall)
  return { o, ux, uy, w, d, items, at: (u, v) => [o[0] + ux[0] * u + uy[0] * v, o[1] + ux[1] * u + uy[1] * v], span: (v) => { const q = span(v + I); return q ? [q[0] - xa, q[1] - xa] : [0, w]; } };
}
// Main engineering (Decks 5-7, Designer's answers Nov 28): one layout for the deck-plan page, the checks and the 3D, in plan
// [m, x]. The warp core stands at m 146 on the centreline; on Deck 7 (the main floor) a railed opening round it shows it
// carrying on down through Decks 8-10; on Decks 6 and 5 the galleries ring the well, a rounded opening over the main
// floor. Two stairs: Deck 7 up to Deck 6 along the port side, Deck 6 up to Deck 5 along the starboard side, each
// climbing forward from m 146.2 to m 140. Items are rectangles { k, c, f (facing), w (across), d (deep), poly } as
// sickbay's. Returns { core, well, holes (no floor on this deck), stairs (this deck's ends of each), rails, items }.
function shipEngineeringLayout(n) {
  if (n < 5 || n > 7) return null;
  const core = { c: [146, 0], r: 1.7, hole: 2.9 }, W = { m0: 138.5, m1: 153.5, x: 5.0, r: 2.2 };
  const rrect = (m0, m1, x0, x1, r) => { const o = []; [[m1 - r, x1 - r, 0], [m0 + r, x1 - r, 90], [m0 + r, x0 + r, 180], [m1 - r, x0 + r, 270]].forEach(([cm, cx, a0]) => {
    for (let k = 0; k <= 4; k++) { const a = (a0 + k * 22.5) * Math.PI / 180; o.push([cm + r * Math.cos(a), cx + r * Math.sin(a)]); } }); return o; };
  const circle = (c, r, k) => Array.from({ length: k || 24 }, (_, i) => [c[0] + r * Math.cos(i / (k || 24) * Math.PI * 2), c[1] + r * Math.sin(i / (k || 24) * Math.PI * 2)]);
  const box = (m0, m1, x0, x1) => [[m0, x0], [m1, x0], [m1, x1], [m0, x1]];
  const well = rrect(W.m0, W.m1, -W.x, W.x, W.r);
  const STAIRS = [{ lo: 7, hi: 6, x: [-9.9, -8.5] }, { lo: 6, hi: 5, x: [8.5, 9.9] }].map((q) => Object.assign(q, { m0: 140, m1: 146.2, poly: box(140, 146.2, q.x[0], q.x[1]),
    foot: [146.7, (q.x[0] + q.x[1]) / 2], head: [139.5, (q.x[0] + q.x[1]) / 2] }));
  const items = [], it = (k, c, f, w, d, x) => { const ux = [-f[1], f[0]], P = [[-w / 2, 0], [w / 2, 0], [w / 2, d], [-w / 2, d]].map(([a, b]) => [c[0] + ux[0] * a - f[0] * b + f[0] * d / 2, c[1] + ux[1] * a - f[1] * b + f[1] * d / 2]);
    items.push(Object.assign({ k, c, f, w, d, poly: P }, x || {})); };
  const holes = [], rails = [];
  if (n === 7) {
    holes.push(circle(core.c, core.hole)); rails.push({ poly: circle(core.c, core.hole + 0.05), closed: true });
    // the master systems display: a long table forward of the atrium, under the gallery's edge, facing aft to the core
    it('msd', [133.6, 0], [1, 0], 3.2, 1.5);
    // four consoles round the core under the open well, each facing it
    [45, 135, 225, 315].forEach((a) => { const r = 4.4, t = a * Math.PI / 180, c = [146 + r * Math.cos(t), r * Math.sin(t)]; it('corecon', c, [-Math.cos(t), -Math.sin(t)], 1.4, 0.7); });
    // stations along the walls (clear of the port stair and its foot), the injector control aft
    [131.5, 134.5].forEach((m) => it('wallcon', [m, -10.5], [0, 1], 2.2, 0.7));
    [149.5, 152.5, 155.5].forEach((m) => it('wallcon', [m, -10.5], [0, 1], 2.2, 0.7));
    [131.5, 134.5, 140, 143, 146, 149, 152, 155.5].forEach((m) => it('wallcon', [m, 10.5], [0, -1], 2.2, 0.7));
    it('injector', [162.5, 0], [-1, 0], 5.0, 1.6);
    [-1, 1].forEach((sd) => it('conduit', [161, sd * 8.2], [-1, 0], 2.2, 2.2));
    // the working floor (Nov 28 fit-out): the chief engineer's desk facing the core, a workbench, equipment cabinets in the
    // wall gaps, plasma flow regulators either side of the injector, crates in the aft corners, a tool cart
    it('chiefdesk', [137.4, -5.6], [-1, 0], 1.8, 0.8); it('bench', [138.0, 6.4], [0, -1], 1.8, 0.8); it('cart', [141.0, 6.3], [0, -1], 0.9, 0.6);
    [136.5, 137.8, 157.25, 158.55].forEach((m) => it('cabinet', [m, -10.8], [0, 1], 1.2, 0.6)); [157.25, 158.55].forEach((m) => it('cabinet', [m, 10.8], [0, -1], 1.2, 0.6));
    [-1, 1].forEach((sd) => { it('regulator', [158.4, sd * 4.2], [-1, 0], 1.0, 1.0); it('regulator', [164.7, sd * 4.6], [-1, 0], 1.0, 1.0); it('crates', [164.7, sd * 8.5], [-1, 0], 1.9, 0.9); });
    // the second fill (Nov 28): console islands forward, benches and crates aft between the regulators and the walls
    [-1, 1].forEach((sd) => { it('island', [131.9, sd * 5.6], [0, -sd], 2.0, 1.0); it('bench', [157.2, sd * 7.4], [1, 0], 1.8, 0.8); });
  } else {
    holes.push(well); rails.push({ poly: well, closed: true });
    const st = STAIRS.find((q) => q.hi === n); if (st) { holes.push(st.poly); const xi = st.x[0] < 0 ? st.x[1] : st.x[0], xo = st.x[0] < 0 ? st.x[0] : st.x[1]; rails.push({ poly: [[140, xi], [146.2, xi], [146.2, xo], [140, xo]], closed: false }); } // guarded on three sides, open at the head
    const sx = n === 6 ? 1 : -1; // the side without a stair coming up
    if (n === 6) {
      [140, 143.5, 147, 150.5].forEach((m) => it('wallcon', [m, sx * 11.0], [0, -sx], 2.2, 0.7));
      [149.5, 153].forEach((m) => it('wallcon', [m, -sx * 11.0], [0, sx], 2.2, 0.7));
      [131.5, 134.5].forEach((m) => { it('wallcon', [m, 11.0], [0, -1], 2.2, 0.7); it('wallcon', [m, -11.0], [0, 1], 2.2, 0.7); });
      it('injector', [162.5, 0], [-1, 0], 5.0, 1.6, { upper: true });
      // the fit-out: consoles at the well's rail looking down on the core, cabinets, benches forward, crates aft, a cart
      [[143.5, -1], [148.5, -1], [146, 1]].forEach(([m, sd]) => it('railcon', [m, sd * 5.8], [0, sd], 1.4, 0.55));
      [136.6, 137.9].forEach((m) => { it('cabinet', [m, -11.4], [0, 1], 1.2, 0.6); it('cabinet', [m, 11.4], [0, -1], 1.2, 0.6); });
      [154.6, 155.9].forEach((m) => it('cabinet', [m, 11.4], [0, -1], 1.2, 0.6)); [155.5, 156.8].forEach((m) => it('cabinet', [m, -11.4], [0, 1], 1.2, 0.6));
      [-5.2, 5.2].forEach((x) => it('bench', [134.6, x], [1, 0], 1.8, 0.8)); [-1, 1].forEach((sd) => { it('island', [131.4, sd * 6.4], [0, -sd], 2.0, 1.0); it('regulator', [158.4, sd * 4.2], [-1, 0], 1.0, 1.0); }); it('bench', [157.5, -7.8], [1, 0], 1.8, 0.8); it('cart', [147.6, 7.4], [0, -1], 0.9, 0.6); it('msd', [133.8, 0], [1, 0], 3.2, 1.5); [-1, 1].forEach((sd) => it('island', [150.8, sd * 8.2], [0, -sd], 2.0, 1.0)); [-1, 1].forEach((sd) => it('crates', [164.6, sd * 8.6], [-1, 0], 1.9, 0.9)); it('cart', [156.5, 7.0], [-1, 0], 0.9, 0.6);
    } else {
      [143.5, 147, 150.5].forEach((m) => it('wallcon', [m, -11.2], [0, 1], 2.2, 0.7));
      [149.5, 153].forEach((m) => it('wallcon', [m, 11.2], [0, -1], 2.2, 0.7));
      // the fit-out: consoles at the rail, cabinets in the corners, crates and a cart aft
      [[145, -1], [149, -1], [148.5, 1]].forEach(([m, sd]) => it('railcon', [m, sd * 5.8], [0, sd], 1.4, 0.55));
      [137.0, 138.3].forEach((m) => { it('cabinet', [m, -11.6], [0, 1], 1.2, 0.6); it('cabinet', [m, 11.6], [0, -1], 1.2, 0.6); });
      [153.2, 154.5].forEach((m) => it('cabinet', [m, -11.6], [0, 1], 1.2, 0.6)); it('cabinet', [155.0, 11.6], [0, -1], 1.2, 0.6);
      it('crates', [155.0, 6.5], [-1, 0], 1.9, 0.9); it('cart', [155.1, -6.5], [-1, 0], 0.9, 0.6); it('bench', [140.5, -10.0], [0, 1], 1.8, 0.8); it('cart', [147.4, 7.2], [0, -1], 0.9, 0.6); [-1, 1].forEach((sd) => it('island', [151.2, sd * 8.5], [0, -sd], 2.0, 1.0));
    }
  }
  const stairs = STAIRS.filter((q) => q.lo === n || q.hi === n).map((q) => Object.assign({ end: q.lo === n ? 'foot' : 'head' }, q));
  return { n, core, well: n === 7 ? null : well, holes, stairs, rails, items };
}
// The combat information center (Deck 7, m 112.2-124, Designer's answers Nov 28): one layout for the deck-plan page, the
// checks and the 3D, in plan [m, x]. At its heart the tactical table (a lit plot, 4.2 m fore and aft by 2.6 m across,
// rounded); six consoles on a ring round it facing it, leaving the aft side open toward the door and the forward side
// open toward the big display on the forward wall; along each side wall three stations under wall displays. Items as in
// shipEngineeringLayout: { k, c, f (facing), w (across), d (deep), poly }; displays are on the walls (not on the floor):
// { k: 'display', a: [m, x], b: [m, x], y0, y1 } along the wall from a to b.
function shipCICLayout(n) {
  if (n !== 7) return null;
  const C = [118.1, 0], items = [], it = (k, c, f, w, d) => { const ux = [-f[1], f[0]], P = [[-w / 2, 0], [w / 2, 0], [w / 2, d], [-w / 2, d]].map(([a, b]) => [c[0] + ux[0] * a - f[0] * b + f[0] * d / 2, c[1] + ux[1] * a - f[1] * b + f[1] * d / 2]);
    items.push({ k, c, f, w, d, poly: P }); return items[items.length - 1]; };
  const tw = 4.2, td = 2.6, tr = 0.9, table = { c: C, w: tw, d: td, r: tr, poly: [] };
  [[C[0] + tw / 2 - tr, C[1] + td / 2 - tr, 0], [C[0] - tw / 2 + tr, C[1] + td / 2 - tr, 90], [C[0] - tw / 2 + tr, C[1] - td / 2 + tr, 180], [C[0] + tw / 2 - tr, C[1] - td / 2 + tr, 270]].forEach(([m, x, a0]) => {
    for (let k = 0; k <= 4; k++) { const a = (a0 + k * 22.5) * Math.PI / 180; table.poly.push([m + tr * Math.cos(a), x + tr * Math.sin(a)]); } });
  // the ring: bearings measured from aft (+m) toward starboard (+x); each console faces the table's centre
  [45, 90, 135, 225, 270, 315].forEach((b) => { const t = b * Math.PI / 180, c = [C[0] + 3.8 * Math.cos(t), C[1] + 3.15 * Math.sin(t)], L = Math.hypot(C[0] - c[0], C[1] - c[1]);
    it('station', c, [(C[0] - c[0]) / L, (C[1] - c[1]) / L], 1.3, 0.6); });
  // the side walls: three stations each, under the wall displays
  [114.6, 118.1, 121.6].forEach((m) => { it('wallcon', [m, -8.55], [0, 1], 2.2, 0.7); it('wallcon', [m, 8.55], [0, -1], 2.2, 0.7); });
  const displays = [{ k: 'display', a: [112.2, -3.6], b: [112.2, 3.6], y0: 0.55, y1: 2.45, main: true }];
  [114.6, 118.1, 121.6].forEach((m) => { displays.push({ k: 'display', a: [m - 1.0, -9], b: [m + 1.0, -9], y0: 1.4, y1: 2.35 }, { k: 'display', a: [m - 1.0, 9], b: [m + 1.0, 9], y0: 1.4, y1: 2.35 }); });
  return { n, table, items, displays, door: [124, -0.8] };
}
// The transporter room (Deck 6, m 112.2-124, forward of the Lift 2 lobby, over the CIC; Nov 28, Claude's pick after Designer's
// "just pick one and keep working, give it a high detail pass"). One layout for the deck-plan page, the checks and the 3D,
// in plan [m, x]. At the forward end the personnel platform: a round dais (two steps) with seven pads, a curved shroud
// behind it and the emitter array overhead; across the room the operator's console facing it; to starboard the cargo
// pad and its console, crates beside it; the pattern buffer racks along the port wall; the transporter chief's desk;
// away-team lockers either side aft; displays on the forward and aft walls. Items as in shipEngineeringLayout.
function shipTransporterLayout(n) {
  if (n !== 6) return null;
  const items = [], it = (k, c, f, w, d) => { const ux = [-f[1], f[0]], P = [[-w / 2, 0], [w / 2, 0], [w / 2, d], [-w / 2, d]].map(([a, b]) => [c[0] + ux[0] * a - f[0] * b + f[0] * d / 2, c[1] + ux[1] * a - f[1] * b + f[1] * d / 2]);
    items.push({ k, c, f, w, d, poly: P }); return items[items.length - 1]; };
  const C = [116.0, 0], R = 2.45, dais = { c: C, r: R, r2: 1.95, poly: Array.from({ length: 32 }, (_, i) => [C[0] + R * Math.cos(i / 32 * Math.PI * 2), C[1] + R * Math.sin(i / 32 * Math.PI * 2)]) };
  const pads = [C].concat([0, 1, 2, 3, 4, 5].map((k) => { const a = (k * 60 + 30) * Math.PI / 180; return [C[0] + 1.15 * Math.cos(a), C[1] + 1.15 * Math.sin(a)]; }));
  const shroud = { c: C, r: 2.85, a0: 108, a1: 252 }; // bearings from aft (+m) toward starboard, round the forward side
  it('tpcon', [120.8, 0], [1, 0], 2.4, 0.8);
  it('cargopad', [116.4, 4.9], [1, 0], 2.2, 2.2); it('cargocon', [120.4, 4.9], [1, 0], 1.2, 0.6); it('crates', [113.4, 5.6], [1, 0], 1.9, 0.9);
  [113.9, 115.2, 116.5, 117.8].forEach((m) => it('bufrack', [m, -6.6], [0, 1], 1.2, 0.6));
  it('tpsup', [120.5, -4.4], [1, 0], 1.4, 0.7);
  [121.4, 122.7].forEach((m) => { it('gearlock', [m, -6.65], [0, 1], 1.2, 0.6); it('gearlock', [m, 6.65], [0, -1], 1.2, 0.6); });
  const displays = [{ k: 'display', a: [112.2, -5.6], b: [112.2, -3.4], y0: 1.3, y1: 2.3 }, { k: 'display', a: [112.2, 3.4], b: [112.2, 5.6], y0: 1.4, y1: 2.3 }, { k: 'display', a: [124, 1.6], b: [124, 3.8], y0: 1.4, y1: 2.3 }];
  return { n, dais, pads, shroud, items, displays, door: [124, -0.8] };
}
// The mess hall (Deck 4, m 52-70.2, x +-9; Nov 28). One layout for the deck-plan page, the checks and the 3D, in plan
// [m, x]. Forward, the galley: a line of cooking equipment along the forward wall, a prep island, and the serving counter
// across the room with low partitions out to the side walls (a gap at each end for the cooks). Behind the queue, food
// replicators on the port wall and the drinks station on the starboard wall. The dining floor: two long tables a side of
// a centre aisle with a round table in it, three booths along each side wall under star windows (displays that show the
// view outside), the tray return and planters on the aft wall either side of Lift 1's doors. Items as in
// shipEngineeringLayout (w across the front, d deep, f the way the front faces).
function shipMessLayout(n) {
  if (n !== 4) return null;
  const items = [], it = (k, c, f, w, d) => { const ux = [-f[1], f[0]], P = [[-w / 2, 0], [w / 2, 0], [w / 2, d], [-w / 2, d]].map(([a, b]) => [c[0] + ux[0] * a - f[0] * b + f[0] * d / 2, c[1] + ux[1] * a - f[1] * b + f[1] * d / 2]);
    items.push({ k, c, f, w, d, poly: P }); return items[items.length - 1]; };
  // the galley line along the forward wall (fronts aft), the island, the counter and its partitions
  [['coldstore', -7.3, 2.2], ['range', -4.5, 2.8], ['ovens', -1.7, 2.2], ['prepsink', 0.9, 2.4], ['dishwash', 3.5, 2.2], ['shelves', 5.8, 1.8], ['bins', 7.7, 1.4]].forEach(([k, x, w]) => it(k, [52.6, x], [1, 0], w, 0.85));
  it('island', [54.9, -1.2], [1, 0], 4.4, 1.0); it('trolley', [55.0, 4.4], [1, 0], 1.0, 0.6);
  it('servery', [57.2, 0], [1, 0], 9.0, 0.8);
  it('galleywall', [57.2, -7.05], [1, 0], 3.5, 0.2); it('galleywall', [57.2, 7.05], [1, 0], 3.5, 0.2);
  // replicators and drinks
  [59.4, 60.9].forEach((m) => it('replicator', [m, -8.55], [0, 1], 1.2, 0.5));
  it('drinks', [60.3, 8.5], [0, -1], 3.0, 0.65);
  // the dining floor
  [61.6, 66.2].forEach((m) => { it('longtable', [m, -3.4], [0, 1], 3.6, 2.3); it('longtable', [m, 3.4], [0, 1], 3.6, 2.3); it('roundtable', [m, 0], [0, 1], 2.0, 2.0); });
  [64.1, 66.4, 68.7].forEach((m) => { it('booth', [m, -8.05], [0, 1], 2.2, 1.6); it('booth', [m, 8.05], [0, -1], 2.2, 1.6); });
  it('trays', [69.75, 4.2], [-1, 0], 2.2, 0.6); it('planter', [69.6, 2.3], [-1, 0], 0.7, 0.7); it('planter', [69.6, -5.6], [-1, 0], 0.7, 0.7);
  const displays = [{ k: 'menu', a: [58.9, 9], b: [61.7, 9], y0: 1.45, y1: 2.3 }, { k: 'board', a: [70.2, 3.1], b: [70.2, 5.3], y0: 1.45, y1: 2.25 }];
  [64.1, 66.4, 68.7].forEach((m) => { displays.push({ k: 'window', a: [m - 0.85, -9], b: [m + 0.85, -9], y0: 1.25, y1: 2.25 }, { k: 'window', a: [m - 0.85, 9], b: [m + 0.85, 9], y0: 1.25, y1: 2.25 }); });
  return { n, items, displays, door: [70.2, -2.6], seats: 64 };
}
// The crew lounge and the gym (Deck 4, either side of the crew passage aft of Lift 1; Nov 28). Plan [m, x], items as in
// shipMessLayout. The lounge (port): a bar along the outer wall (the counter, stools, the back bar), two sofa groups, a
// game table with a lit board, bookcases fore and aft, planters, two big star windows; its passage wall is glass with a
// wide opening. The gym (starboard): treadmills and bikes facing a screen on the forward wall, rowers, a weight rack
// and bench, dumbbells under a mirror wall, a padded sparring mat, two heavy bags, lockers with a bench, a water fountain.
function shipCrewLayout(n) {
  if (n !== 4) return null;
  const items = [], it = (k, c, f, w, d, room) => { const ux = [-f[1], f[0]], P = [[-w / 2, 0], [w / 2, 0], [w / 2, d], [-w / 2, d]].map(([a, b]) => [c[0] + ux[0] * a - f[0] * b + f[0] * d / 2, c[1] + ux[1] * a - f[1] * b + f[1] * d / 2]);
    items.push({ k, c, f, w, d, poly: P, room }); return items[items.length - 1]; };
  // the lounge
  it('backbar', [79.3, -8.65], [0, 1], 5.4, 0.5, 'lounge'); it('bar', [79.3, -7.2], [0, 1], 5.0, 0.8, 'lounge'); it('stools', [79.3, -6.35], [0, 1], 4.4, 0.5, 'lounge');
  it('sofagroup', [74.8, -4.4], [0, -1], 3.2, 3.0, 'lounge'); it('sofagroup', [84.0, -4.4], [0, -1], 3.2, 3.0, 'lounge');
  it('gametable', [79.3, -3.6], [0, 1], 1.9, 1.9, 'lounge');
  it('bookcase', [72.95, -7.5], [1, 0], 2.4, 0.5, 'lounge'); it('bookcase', [85.65, -7.5], [-1, 0], 2.4, 0.5, 'lounge');
  it('planter', [73.1, -2.0], [1, 0], 0.7, 0.7, 'lounge'); it('planter', [85.5, -2.0], [-1, 0], 0.7, 0.7, 'lounge');
  // the gym
  [3.0, 4.3, 5.6].forEach((x) => it('treadmill', [71.6, x], [-1, 0], 0.9, 2.0, 'gym'));
  [7.2, 8.25].forEach((x) => it('bike', [71.3, x], [-1, 0], 0.7, 1.4, 'gym'));
  [3.6, 5.0].forEach((x) => it('rower', [75.2, x], [-1, 0], 0.7, 2.3, 'gym'));
  it('rack', [76.0, 8.5], [0, -1], 2.2, 0.8, 'gym'); it('bench', [76.0, 6.6], [0, -1], 0.6, 1.2, 'gym');
  it('dumbbells', [78.6, 8.6], [0, -1], 2.0, 0.6, 'gym');
  it('mat', [81.5, 5.2], [-1, 0], 4.6, 4.6, 'gym');
  [3.6, 6.4].forEach((x) => it('bag', [85.0, x], [-1, 0], 0.6, 0.6, 'gym'));
  it('lockers', [83.0, 1.8], [0, 1], 3.0, 0.5, 'gym'); it('lockerbench', [80.4, 2.0], [0, 1], 1.8, 0.4, 'gym');
  it('fountain', [73.7, 1.75], [0, 1], 0.5, 0.4, 'gym');
  const displays = [{ k: 'window', a: [73.2, -9], b: [76.2, -9], y0: 1.0, y1: 2.3 }, { k: 'window', a: [82.4, -9], b: [85.4, -9], y0: 1.0, y1: 2.3 },
    { k: 'gymscreen', a: [70.2, 2.6], b: [70.2, 6.4], y0: 1.35, y1: 2.45 }, { k: 'mirror', a: [77.4, 9], b: [85.6, 9], y0: 0.35, y1: 2.25 }];
  return { n, items, displays, lounge: { door: [79.2, -1.3], glass: [72.6, 86] }, gym: { door: [77.4, 1.5] }, end: [86, 0.1] };
}
// The shuttlebay (Decks 7 and 8, m 166.1-199; Nov 28, built from Grok's brief, Designer's "keep cooking"). One layout for the
// deck-plan page, the checks and the 3D, plan [m, x]. Deck 8 is the bay floor: a launch lane down the middle to the
// clamshell doors in the stern, the runabout on its pad (nose aft) between two utility shuttles, a service strip forward
// under the mezzanine (parts cages, tool chests, a bench, a mobile work platform, a landing-gear dolly, the cargo lift
// down to maintenance), fuel and coolant carts along the walls. Deck 7 is the gallery: a mezzanine across the forward end
// (main engineering's door, the flight-control booth on the port side, emergency suits) and railed catwalks down both
// sides round the open well; two stairs drop from the mezzanine's aft edge to the floor. Items as in shipEngineeringLayout.
function shipShuttlebayLayout(n) {
  if (n !== 7 && n !== 8) return null;
  const items = [], it = (k, c, f, w, d, x) => { const ux = [-f[1], f[0]], P = [[-w / 2, 0], [w / 2, 0], [w / 2, d], [-w / 2, d]].map(([a, b]) => [c[0] + ux[0] * a - f[0] * b + f[0] * d / 2, c[1] + ux[1] * a - f[1] * b + f[1] * d / 2]);
    items.push(Object.assign({ k, c, f, w, d, poly: P }, x || {})); return items[items.length - 1]; };
  const outline = SHUTTLEBAY_POLY, wallAt = (m) => { for (let i = 0; i + 1 < outline.length / 2; i++) { const [m0, x0] = outline[i], [m1, x1] = outline[i + 1]; if (m >= m0 && m <= m1) return -(x0 + (x1 - x0) * (m - m0) / (m1 - m0)); } return 8.2; };
  const MZ = 174, CW = 8.6; // the mezzanine's aft edge; the catwalks' inner edge (the well is inside)
  const well = [[MZ, -CW], [188, -CW], [196, -7.4], [196, -wallAt(196)], [199, -wallAt(199)], [199, wallAt(199)], [196, wallAt(196)], [196, 7.4], [188, CW], [MZ, CW]];
  const stairs = [-1, 1].map((sd) => ({ lo: 8, hi: 7, x: sd < 0 ? [-8.5, -7.1] : [7.1, 8.5], m0: MZ, m1: 180.2 })).map((q) => Object.assign(q, { poly: [[q.m0, q.x[0]], [q.m1, q.x[0]], [q.m1, q.x[1]], [q.m0, q.x[1]]],
    foot: [180.75, (q.x[0] + q.x[1]) / 2], head: [173.5, (q.x[0] + q.x[1]) / 2], end: n === 8 ? 'foot' : 'head' }));
  const doors = { m: 199, y0: 0, y1: 6.7, split: 3.35 }; // the clamshell doors' opening, from the bay floor (Deck 8)
  if (n === 7) {
    it('booth', [169.5, -8.6], [0, 1], 6.2, 4.0, { door: [169.5, -6.6] }); // the flight-control booth: glass on its aft and inboard sides
    it('suits', [166.45, 5.4], [1, 0], 2.4, 0.5); it('hardhats', [166.25, 8.3], [1, 0], 1.2, 0.15);
    const rails = [{ poly: [[MZ, -7.1], [MZ, 7.1]] }, ...[-1, 1].map((sd) => ({ poly: [[MZ, sd * CW], [188, sd * CW], [196, sd * 7.4], [196, sd * wallAt(196)]] }))];
    const displays = [{ k: 'status', a: [166.1, -3.6], b: [166.1, -1.2], y0: 1.3, y1: 2.3 }, { k: 'launch', a: [166.1, 1.2], b: [166.1, 3.6], y0: 1.3, y1: 2.3 }];
    return { n, outline, holes: [well], well, stairs, rails, items, displays, door: [166.1, 0], doors, wallAt };
  }
  // Deck 8: the craft (nose aft), the service strip forward, carts along the walls
  it('runabout', [186.25, 0], [1, 0], 6.0, 13.5, { craft: true, hatch: 'port' });
  it('utilityA', [186.0, -6.2], [1, 0], 4.4, 7.2, { craft: true, hatch: 'port' });
  it('utilityB', [186.0, 6.2], [1, 0], 4.2, 6.8, { craft: true, hatch: 'aft' });
  it('cage', [166.75, -8.4], [1, 0], 2.4, 1.1); it('cage', [166.75, 8.4], [1, 0], 2.4, 1.1);
  it('toolchest', [166.5, -5.4], [1, 0], 1.3, 0.6); it('toolchest', [166.5, -3.8], [1, 0], 1.3, 0.6);
  it('bench', [166.6, 4.6], [1, 0], 2.4, 0.8);
  it('platform', [172.2, -5.0], [1, 0], 1.3, 2.6); it('dolly', [172.4, 4.8], [1, 0], 1.4, 1.8);
  it('fuelcart', [177.0, -10.15], [0, 1], 1.6, 0.7); it('coolcart', [177.0, 10.15], [0, -1], 1.6, 0.7);
  it('reel', [176.8, -2.4], [1, 0], 0.8, 0.6); it('reel', [176.8, 2.4], [1, 0], 0.8, 0.6);
  const lift = { c: [170.0, 0], w: 2.6 }; // the cargo lift down to shuttle maintenance: a platform flush with the floor
  const displays = [{ k: 'shadow', a: [166.1, -2.9], b: [166.1, -0.9], y0: 0.9, y1: 2.0 }, { k: 'pads', a: [166.1, 0.9], b: [166.1, 2.9], y0: 1.0, y1: 2.0 }];
  return { n, outline, holes: [], stairs, rails: [], items, displays, lane: { m0: 172, m1: 199, w: 4.0, stop: 194.0 }, lift, doors, wallAt };
}
// Sickbay's fittings (Deck 3): eight biobeds in an arc against the curved wall (the ring corridor's inner wall), heads to
// the wall; a glass-walled surgery in the middle of the ward, its door toward the entrance; the isolation room closing the
// quiet end of the entry alcove; the chief medical officer's small glass office beside the entrance, looking over the ward;
// the staff station and the stores along the straight walls. Plan [m, x]. Each item is a rectangle: c centre, f the unit
// way it faces (its front), w across, d deep; glass rooms have door (offset across the front, from the centre) and side
// (the other glass walls: 'l', 'r' seen from inside looking out of the front). in names the glass room an item sits in.
function shipSickbayLayout(sp) {
  if (!sp || sp.n !== 'Sickbay') return null;
  const F = shipFloorPlan(3), [cm, cx] = F.P.c, R = Math.max(...sp.poly.map(([m, x]) => Math.hypot(m - cm, x - cx))), I = 0.12;
  const dir = (t) => [Math.cos(t * Math.PI / 180), -Math.sin(t * Math.PI / 180)], at = (r, t) => [cm + r * dir(t)[0], cx + r * dir(t)[1]], neg = (v) => [-v[0], -v[1]];
  const ms = sp.poly.map(([m]) => m), xs = sp.poly.map(([, x]) => x), mF = Math.min(...ms), xC = Math.max(...xs);
  const dr = sp.door, notch = sp.poly[2], items = [], it = (k, c, f, w, d, o) => { const q = Object.assign({ k, c, f, w, d }, o || {}); items.push(q); return q; };
  // the ward: beds from just past the CMO's office round to the port spoke's wall
  const T0 = 22, T1 = 80, beds = [];
  for (let i = 0; i < 8; i++) { const t = T0 + (T1 - T0) * i / 7;
    beds.push(it('bed', at(R - I - 0.12 - 1.05, t), neg(dir(t)), 1.0, 2.1, { n: i + 1 }));
    it('bedhead', at(R - I - 0.05, t), neg(dir(t)), 1.3, 0.1);
    if (i < 7) it('bedside', at(R - I - 0.3, t + (T1 - T0) / 14), neg(dir(t + (T1 - T0) / 14)), 0.5, 0.45); }
  // surgery: the centrepiece, turned 30 degrees off the ward's radius so its door looks toward the entrance and it
  // keeps a clear walk (over 1.2 m) all round: past the CMO's office, the stores and the foot of the beds
  const TS = 58, sc = at(9.7, TS), sf = neg(dir(TS + 30));
  it('surgery', sc, sf, 4.0, 4.0, { glass: true, door: -0.8, side: 'lr' });
  it('optable', sc, [-sf[1], sf[0]], 0.8, 2.1, { in: 'surgery' });
  it('lamp', sc, sf, 1.5, 1.5, { in: 'surgery', high: true });
  it('surgcon', [sc[0] - sf[0] * 1.55 + sf[1] * 1.3, sc[1] - sf[1] * 1.55 - sf[0] * 1.3], sf, 1.0, 0.5, { in: 'surgery' });
  it('surgcon', [sc[0] - sf[0] * 1.55 - sf[1] * 1.3, sc[1] - sf[1] * 1.55 + sf[0] * 1.3], sf, 1.0, 0.5, { in: 'surgery' });
  // isolation: the whole end of the entry alcove, glass across its open side
  const iw = (xC - I) - (notch[1] + I), id = 3.1, ic = [mF + I + id / 2, (xC - I + notch[1] + I) / 2];
  it('isolation', ic, [1, 0], iw, id, { glass: true, door: -0.4 });
  it('bed', [mF + I + 0.12 + 1.05, ic[1] - 0.35], [1, 0], 1.0, 2.1, { in: 'isolation', n: 'iso' });
  it('bedhead', [mF + I + 0.05, ic[1] - 0.35], [1, 0], 1.3, 0.1, { in: 'isolation' });
  // the staff station along the alcove's straight wall, between the isolation room and the entrance
  it('station', [(mF + I + id + dr[0]) / 2 - 0.2, xC - I - 0.35], [0, -1], 2.2, 0.7);
  // the CMO's office: beside the entrance, against the lobby's wall, glass toward the ward
  const ow = 2.8, od = 2.6, oc = [notch[0] + 0.15 + ow / 2, notch[1] - I - od / 2];
  it('office', oc, [0, -1], ow, od, { glass: true, door: -0.55, side: 'r' });
  it('desk', [oc[0] + 0.35, oc[1] - 0.05], [0, 1], 1.5, 0.65, { in: 'office' });
  it('chair', [oc[0] + 0.35, oc[1] + 0.65], [0, -1], 0.55, 0.55, { in: 'office' });
  // stores: cabinets along the port spoke's wall, the replicator and a scanner alcove along the lobby's wall past the office
  for (let x = notch[1] - 1.0; x > -12.6; x -= 0.95) it('medcab', [mF + I + 0.25, x - 0.45], [1, 0], 0.9, 0.5);
  it('replicator', [oc[0] + ow / 2 + 0.75, notch[1] - I - 0.3], [0, -1], 1.0, 0.6);
  const poly = (q) => { const s = [-q.f[1], q.f[0]], a = q.d / 2, b = q.w / 2; return [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([p, r]) => [q.c[0] + q.f[0] * a * p + s[0] * b * r, q.c[1] + q.f[1] * a * p + s[1] * b * r]); };
  items.forEach((q) => { q.poly = poly(q); });
  return { items, beds, R, dir, at, poly, label: [(mF + I + id + dr[0]) / 2, (xC + notch[1]) / 2 - 0.35] }; // label: open floor in the entry alcove, for the plan's name
}
// SHIPGEO-END
