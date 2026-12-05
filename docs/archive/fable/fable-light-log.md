# Fable light track: log

Branch `fable-light`, built on main at 972bc3d (parts 1-8 of the visual pass merged). Brief: docs/handoff-fable-visual.md
and docs/handoff-fable-global.md, plan items 1 (shaped light and one grade) and 4 (the door, one screen language).
Another Fable session runs the feel track (sound, culling, the ship reacting) and Opus builds hero rooms at the same
time, so this track keeps to: js/deckshell.js (not deckShellCull), js/roomkit.js (not rkFrame), js/corrkit.js,
js/materials.js, js/surfaces.js, js/core.js, js/deck2.js, js/deck3.js, js/fit3.js, js/mess.js, and the post-processing
set-up in js/render.js. Newest entry first.

## Part 2 (30 Nov 2026): the door · js/deckshell.js, js/roomkit.js · NOT FULLY CHECKED (Designer called time)
Built on part 1. Apply fable-light-part1.patch first, then fable-light-part2.patch.
- **One door for every room on Decks 4-9** (276 of them), in two finishes: the saucer's (warm greys, a peach line) and
  the engineering hull's (gunmetal, an amber line and bead, bolts, a hazard edge to the threshold; plan m >= 100).
  A frame (dark jambs and head, a lighter strip and a bead round the opening, a ribbed threshold, a lit line under the
  head), a two-tone leaf (pale raised upper panel, darker lower one, a dark band with the finish's line, dark stiles,
  a kick plate), a black name plate on the head (the number in a tab, the name in warm white over a rule; the lilac
  lift signs are now the finish's colour), a status light on the right-hand jamb (green: opens for you; red: sealed).
- How: every part's colour is a vertex colour on one material (`SHELL_DOORM`), so frames are one instanced mesh a
  finish, sealed leaves one, lights one each: no more draws than before. `shellFrameGeo`, `shellLeafGeo(look, w)`,
  `shellLeavesGeo`, `SHELL_DOOR_PAL` in deckshell.js. roomkit.js's sliding leaves use shellLeafGeo; engineering ones
  are a second instanced set, `D.leafIME` (rkLeaves picks by `R.eng`); the full-height glowing slit is now a short
  touch light at hand height. `SHELL_LEAF` (part 1's stop-gap) is gone.
- Checks run on parts 1 and 2 together: check_budget (all views), check_sectors 28/28, check_deck5 31/31. **Not yet
  run on part 2:** check_deck4, check_deck6, check_hull, check_stations, check_eng, check_lifts, check_walk and the
  rest. Looked at in pictures: Deck 4 ring and a cabin from inside, a Deck 8 engineering door open, a sealed door.
- Picture: docs/fable/light-part2-door.jpg.
- Not done / requests: the doors built by bridge.js's `doorAt` (the bridge, Decks 2-3's rooms, the gym, the lobby
  doors into the CIC and main engineering) and the lifts' landing doors still have the pale MAT.panel leaf. Any of
  them can take `mesh(shellLeafGeo('c' or 'e', 0.6), SHELL_DOORM, ...)` in place of the RBOX leaf (not the lift
  doors: lift.js swaps MAT.panel by identity). The saucer leaf's tones were only tuned by eye in two views.
- **Part 3 (one screen style, retire the purple) is not started.** It needs Designer's pick of palette first: the
  corridor screens' lilac is `CK_SCR_PAL.crew.c/d/mapE` in corrkit.js; roomkit's atlas, mess.js, deck3.js and fit3.js
  also carry #B693C4.

## Part 1 (30 Nov 2026): shaped light and one grade, Decks 3-9 · js/roomkit.js, js/corrkit.js, js/deckshell.js, js/deck3.js, js/mess.js
Designer saw four spots before and after (cabin, ring corridor, sickbay, lab) and chose "as shown": whites pulled down,
soft pools and shade, still a bright ship. This is that, rolled out to every standard room and corridor.
**What the look at the code found.** The flatness below Deck 3 is mostly over-exposure, not missing shadow: the even
recipe (deckShellLight) puts about 2.5 times more light on a pale wall than the tone curve can show, so walls, doors,
wardrobes and sickbay's floor all sat at the same clipped white and nothing could be brighter or darker than anything
else. (core.js turns colour management off, so a hex colour is its raw value: MAT.panel's 0x9a9184 is a 60% grey, not
30%. Worth knowing when choosing any colour.) Bringing the level down is what lets shape show; the shape is then
worked out once at build. SHELL_EVEN itself is unchanged, so the hero rooms that read it (the lounge, the Deck 5 saucer
round engineering) look as they did.
- **Standard rooms (roomkit.js, all 203 on Decks 4-9).** `rkShade`: as a room is built its light is worked out on a
  small lattice from its own ceiling fixtures (0.7 m apart, four heights, five directions, plus what bounces up to the
  ceiling) and written into the vertex colours of its merged meshes: a pool under each fixture, scallops down the
  walls, a ceiling lit only by bounce, shade where walls meet floor and ceiling, in the corners, under and round the
  furniture's footprints (rkObsRect records them), direct light a little warm and the rest a little cool. `rkSplit`
  cuts the shell (floor, ceiling, walls) into pieces of 0.6-1 m first (up to three times coarser in big rooms) so the
  colours have points to sit on. Still one mesh per material, no new draws, nothing per frame. The room kit's
  materials now carry vertex colours (the carpet and ceiling are copies, as other decks share them). The knobs are in
  `RK_LIGHT`. Cost: about 4 ms a room at build on the checks' machine (`R.shadeMs`; a room was 7-10 ms before and is
  8-15 now), 2,000-3,000 more triangles in a cabin (10,300 from 7,800 or so), the largest room on Deck 9 101,829
  (the check's limit is 120,000).
- **Corridors, Decks 4-9 (corrkit.js).** `ckCol`: the wall modules carry the light's shape in their vertex colours,
  brightest under the cove and falling away down the wall (a little warm at the top), the base, undersides and
  recesses in shade; the pale panels come down out of the white. The engineering look only gets the shape, gently.
  The saucer's ceiling (corrKitCeil) and carpet (SHELL_FLOOR) a step darker. Part 1 of the visual pass's painted pools
  and ceiling shade are as they were.
- **Door leaves (deckshell.js `SHELL_LEAF`, used by roomkit.js's sliding leaves too).** A plain mid warm grey in
  place of MAT.panel, whose worn-edge finish turned a rounded leaf's whole face to pale polished metal: that was the
  "glowing slab". A stop-gap until part 2's door. The lifts' landing doors are untouched.
- **Deck 3 (deck3.js).** The probe grid's level down by 0.64 (through pr_max, so the stored values and
  tools/check_deck3.py's test of them are unchanged), the fitted rooms a further 0.82 and sickbay 0.7; sickbay's and
  the lab's floor tile a mid grey-green instead of white, so the white fittings stand off it.
- **Deck 4's passage and gym (mess.js).** Their pale walls and the gym's ceiling taken down to match (colour only;
  they are built from kit.js's flat walls, so no shape of their own yet).
- **Not changed:** render.js and core.js. With the whites out of the clip the bloom (threshold 0.8) now only catches
  the fixtures, strips and screens, which is what it is for; exposure stays 1.1, so the bridge and Decks 1-2 are
  exactly as they were.
- Pictures: docs/fable/light-part1-preview-{cabin,corridor,sickbay,lab}.jpg (before over after),
  light-part1-rooms.jpg (gym, passage, restrooms, ship's exchange, an air plant, a science lab), light-part1-decks.jpg
  (a crew quad, the quartermaster's store, Deck 3's lobby, Decks 6, 8 and 9 by Lift 2).
- Checks, each run alone on this part's commit: check_budget (all 15 views), check_sectors 28/28, check_deck2 48/48,
  check_deck3 39/39, check_deck4 37/37, check_deck5 31/31, check_deck6 31/31, check_eng 25/25, check_lifts 10/10,
  check_walk 7/7, check_bay 16/16, check_orbit 5/5, check_plan ALL OK, check_stations (desktop and phone, no errors).
  check_hull 30/31: "Deck 7: clear floor in front of each door ... EPS power room eps (cramped)" fails the same way on
  unchanged main (972bc3d), so it is not this part's. check_deck5 first failed on a room's build time (87 ms against
  80, the first room built on a deck): `rkWarm` now runs the light step on a made-up room while the deck arrives, and
  that room builds in 28 ms.
- A trap worth knowing: `MAT.x.clone()` made after the bake has patched MAT.x copies its userData as plain data, and
  bakeFor then hands that data back as a material ("material.onBeforeRender is not a function"). Clear userData on such a copy.
- For the other sessions: a room builder that wants this light for its own merged meshes can call
  `rkShade(R, B, M)` with R = { bb, wp, lights: [[x, z, strength]], rects: [] } and buffers { p, n, u }; it adds `c`.
  New top-level names: rkSplit, rkShade, rkTri, RK_LIGHT (roomkit.js), ckCol, CK_COL0 (corrkit.js), SHELL_LEAF (deckshell.js).
- Next in this part's line, if wanted: the same shape for kit.js's flat-walled rooms (the gym, Deck 2 and 3's cabins
  are lit by their own grids already), and a look at Deck 2 (baked; out of this part's scope).
