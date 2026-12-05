# Fable feel track: log

Branch `fable-feel`, built on `main`. Brief: Designer's prompt of 30 Nov 2026 (three parts: sound per space; don't draw what a
shut door hides; the ship reacts as one), with docs/handoff-fable-global.md behind it. Newest entry first.
Files this track may change: js/sound.js, its own new files, `deckShellCull` (js/deckshell.js) and `rkFrame`
(js/roomkit.js) only, the frame loop in js/render.js, and small hooks in js/eng.js, engfit.js, engdisp.js, cic.js,
tport.js, lounge.js, bay.js. Each part is one patch (`fable-feel-partN.patch`) that applies on main after the one before.

## Requests (for whoever merges)
- `tools/make_grok_bundle.py`'s own FILES list: add `'feel'` after `'sound'` (index.html already has it). Without it the
  bundle still plays: sound.js falls back to the old plain hum when feel.js is missing.

## Part 3: the ship reacts as one (30 Nov 2026) · js/react.js (new), js/feel.js, js/render.js (one line), one line each in js/engdisp.js, js/cic.js, js/tport.js, index.html (FILES)
Alert, a combat drill and a transport now reach every room, in sound and on the boards of main engineering, the CIC and
the transporter room. The corridors are not touched.
- **For the corridor code: `shipNow()`** (js/react.js). It returns one object, kept up to date once a frame:
  `alert` ('green' | 'yellow' | 'red'), `drill` (null or `{ left, hits }`), `transport` (null or `{ kind, p, k }`),
  `busy` (0..1: how stirred up the ship is: quiet 0, a transport 0.3, yellow 0.4, a drill 0.8, red 1), `line` (what a
  sign should say now: `{ text, kind: 'red' | 'amber' | 'ice' | 'dim', flash }` or null) and `notes` (the last six
  things that happened, newest first). A strip that should breathe harder in a drill can read `busy`; a sign can print
  `line.text`. `reactBoard(g, where, t)` paints the line on a canvas, if a place for it is added to `REACT.at`.
- **What happens.**
  - *Red alert*: the klaxon and the red look were already there. New: the engines work harder and faster and the vents
    hush on every deck while the ship is stirred up; the boards say CONDITION RED · ALL HANDS TO STATIONS.
  - *Yellow alert*: two rising notes, twice, on the PA; *standing down*: three falling notes. Heard everywhere, in the
    echo of whatever room you are in.
  - *A combat drill* (from the CIC's tactical officer, or the bridge): five quick pips and a long one on the PA; while it
    runs, the CIC's plot, engineering's core board and the transporter operator's console count it down ("COMBAT DRILL ·
    44 S · 6 HITS", flashing); **every simulated hit is a thud through the hull** with fittings rattling after it,
    wherever you are; the CIC's and engineering's small sounds come faster. It ends with "DRILL COMPLETE · n HITS · HULL x%".
  - *A transport*: in the transporter room the shimmer and the room's tone swell with the beam (and faintly in the Deck 6
    lobby); engineering's and the CIC's boards say "TRANSPORT · ROOM 3 · ENERGIZING", then "TRANSPORT COMPLETE".
  - The latest news stays on the boards for two and a half minutes ("· 2 MIN AGO"), then they go back to how they were.
    With nothing to say the boards are exactly as before. Boards tick softly as the news changes.
- **How.** `reactFrame` (one line in render.js's frame loop) watches `state.alert`, `sim.drill` and `TPORT.go`; nothing in
  ui.js, sim.js or the rooms' own logic changed. The three hooks are one line each, at the end of `engLiveDraw`
  (engdisp.js), after the plot in `cicLive` (cic.js) and at the end of `tportLive` (tport.js): `reactBoard(g, 'eng' |
  'cic' | 'tport', t)`. In feel.js: `R.call` (the PA), `R.thud`, and two more inputs to `feelMix` (`stir`, `tp`).
  engfit.js, eng.js, lounge.js and bay.js were not needed and are untouched; `loungeBuilder` is as it was.
- Cost: no new draws (the lines are painted into images that were already being redrawn). No phone defaults changed.
- Tools: `tools/check_react.py` (new check, 17 points): shipNow() through yellow, a drill and a transport; the PA calls;
  a thud for each hit; the line on all three boards; no errors. `tools/feel_clips.py` has two more clips, `drill` and
  `transport`.
- **Checks on the finished track (parts 1-3 together), one at a time:** check_feel 41/41, check_shut 36/36,
  check_react 17/17, check_budget (every view passes, numbers unchanged), check_sectors 28/28, check_eng 25/25: all pass.
  **Not rerun after parts 2 and 3** (Designer called time): check_deck2-6, check_lifts, check_hull, check_bay, check_walk,
  check_orbit, check_plan, check_stations. All of those passed on part 1's tree (check_stations: desktop and phone, no
  errors). Whoever merges should run them once on the result.
- Picture: docs/fable/feel-part3-boards.jpg (top to bottom: the CIC's plot in a drill; engineering's live board in the
  same drill; the transporter operator's console after it; engineering's core panel during a transport).
- What I'd do next, if wanted: let the corridor strips read `shipNow().busy` and the corridor signs `line` (the other
  track's files); a camera shake with each drill hit; sounds for the rooms the other session is building (one line each
  in feelKey).

## Part 2: don't draw what a shut door hides (30 Nov 2026) · js/shut.js (new), js/render.js (one line), index.html (FILES)
The saving is measured and **not spent**: nothing was added to any room.
- **What it does.** While you stand in a closed room with every one of its doors shut, only that room is drawn. The
  moment a door starts to open (you walk within its reach), everything is back, before that frame is drawn.
- **What it frees** (tools/check_shut.py: worst of eight directions, standing inside, door shut; draw calls, then triangles):

  | room | before | after | triangles before -> after |
  | --- | --- | --- | --- |
  | Transporter room (Deck 6) | 486 | 126 | 160,481 -> 29,737 |
  | CIC (Deck 7) | 457 | 98 | 154,370 -> 24,188 |
  | Gym (Deck 4) | 211 | 95 | 125,390 -> 73,223 |
  | a Deck 4 cabin | 241 | 57 | 147,932 -> 61,761 |
  | a Deck 4 guest suite | 303 | 50 | 158,437 -> 54,586 |
  | a Deck 5 crew quad | 512 | 50 | 203,790 -> 50,527 |
  | a Deck 5 lab | 566 | 51 | 242,481 -> 79,085 |
  | a Deck 6 machinery room | 583 | 33 | 188,578 -> 26,181 |
  | a Deck 9 machinery room | 119 | 47 | 25,400 -> 20,128 |

  So five of these nine were over the 300-draw phone figure from inside before, and none is now. In the two hero rooms
  about three quarters of the draws were things behind the walls: looking aft from the transporter room or the CIC, all
  three decks of main engineering were being drawn through the bulkhead.
- **About tools/fable_draws.py** (the handoff's tool): `"6 transporter"` reads 290 before and 290 after, and `"7 cic"` 104
  and 104. That is right, not a miss: those two budget views stand in the doorway (0.6 m from the door, where in the game
  it is open) and are measured without running a frame, so no culling applies to them. The numbers above are from inside
  with the door shut, after the game has run, in all eight directions (the handoff's 290 was one direction, forward).
- **How.** js/shut.js. `shutFind` finds the closed room you are in: any standard room (roomkit's, by its outline and its
  door), or a hero room named in `SHUT.names` (now the transporter room, the CIC and the gym) whose box comes from the
  deck's rooms() list and whose doors are found in DOORS along its walls. When all its doors are shut (open < 0.004),
  `shutHide` walks the deck's root once and switches off every drawn object whose bounds lie wholly outside the room's
  box (plus 0.6 m) or its deck's height; `shutShow` puts them back. It clears each object's layer mask rather than its
  `visible` flag, so sectors, rkFrame, engSideRooms and batch.js's sleepers are untouched and can't be confused by it.
  `SHUT.off = true` turns it off.
  - I did not need to change `deckShellCull` or `rkFrame` after all: one line in render.js's frame loop, straight after
    deckShellCull, does it. deckshell.js and roomkit.js are untouched.
  - The crew lounge is not closed (an open archway onto the crew passage, no door), so it is left alone. Main engineering
    is open to its galleries and lobbies, likewise. Decks 1-3 are not touched (Deck 3 has its own d3Cull).
  - **For a new hero room** (the other session's): if it is a closed box with doors made by doorAt, add its location name
    to `SHUT.names` in js/shut.js and it gets this for nothing; tools/check_shut.py has a ROOMS row to copy. A room with a
    window onto another part of the deck, or an open arch, must not be added.
- **Proof it shows nothing wrong.** tools/check_shut.py (new check, 36 points) takes the picture with the culling on and
  with it off, at the same instant, in eight directions in each of nine rooms: **0 pixels differ**. It also checks every
  room really closes, draws less, that walking to the door brings everything back, and that corridors and the lounge
  are left alone.
- Cost: one walk of the deck's objects when a door finishes shutting behind you, and one loop to restore; nothing per frame
  beyond finding which room you are in.
- Checks: check_shut 36/36, check_feel 41/41; the full set was run on the finished track (see part 3).
- Picture: docs/fable/feel-part2-draws.jpg (the table above as a chart).

## Part 1: sound per space (30 Nov 2026) · js/feel.js (new), js/sound.js, js/render.js (one line), index.html (FILES)
Designer approved five clips first ("Good, wire it in"; the lounge's far-off voices: "Keep"). Everything is made in code;
there are no sound files.
- **What you hear.** Each kind of space has its own standing sound, and it changes over about half a second as you
  cross a threshold:
  - saucer corridors: the air handling, with vents that breathe slowly, and a rare soft blip from a wall panel;
  - engineering-hull corridors (z >= 36 on Decks 4-9): heavier air, a pipe ticking now and then, more echo;
  - **the engines**: a low pulsing thrum everywhere, faint in the saucer, growing as you near main engineering
    (it goes by distance to the warp core, counting decks), and faster and fuller at warp;
  - main engineering: the thrum at its loudest, the core's own beating tone and rush as you walk up to it, relays,
    a hiss of coolant, low console tones, a long echo;
  - cabins and quarters: nearly silent and soft. With the door open the corridor comes in; as it shuts, it goes;
  - the CIC: hushed, a low dark tone, a plot ping every ten seconds or so, bursts of data ticks, a far radio voice;
  - the crew lounge: quiet air, people talking across the room (you can't make out words), the odd glass;
  - the transporter room: a faint high shimmer and a standing tone; sickbay: a slow monitor blip;
  - standard working rooms, washrooms (bright and echoing), machinery rooms (a transformer's buzz, relays), the gym,
    the wardroom, the shuttlebay (bay.js's own sounds, now in a big echo), the lift car (close and dry).
  - **Doors** have their own sound: air and a soft motor as one opens, air and the leaves meeting as it shuts, placed
    left or right of you and quieter with distance. The engineering hull's doors are heavier, with a latch.
  - **Echo.** Footsteps, doors, beeps and the klaxon now ring in the room you are in: a lot in the shuttlebay and main
    engineering, hardly at all in a cabin.
  - The bridge sounds as it did (same hum, air and console chirps).
- **How it works.**
  - js/sound.js: `soundGraph(ctx)` builds the wiring in any audio context. `master` is still the node every one-shot
    plays into (so lift.js, bay.js, tport.js and the rest are unchanged); it now feeds `sndOut` (the volume; the sound
    button sets this) and the room's echo. A gentle limiter sits last. initAudio calls it on the first touch, as before.
  - js/feel.js: `feelRig` (the standing layers, the echo and the one-shots), `FEEL_SPACES` (one row of levels per kind of
    space: **this table is where to tune**), `FEEL_CHAT` (each space's small sounds and how often), `feelMix` (space +
    distance to the core + nearest door + speed -> levels), `feelKey` / `feelSense` (which space you are in, from the
    location name the HUD already shows and, for standard rooms, the room's type), `feelDoors` (door sounds from the
    DOORS list), `feelFrame(dt)` (called once a frame from render.js; sets levels six times a second).
  - render.js: one line. The bridge's random console chirp moved from there into FEEL_CHAT.bridge.
  - A new hero room gets a sound by adding its name to `feelKey` (one line) and, if it wants its own, a row in FEEL_SPACES.
- **Cost.** About 40 audio nodes standing, one echo (2.2 s), no per-frame allocation; nothing drawn, so the draw budget
  is untouched. No phone defaults changed.
- **Tools.** `tools/feel_clips.py <site> <outdir>` plays the game's own sound code into .wav/.mp3 files from short scripts
  (which space, how far the core, steps, doors), so a change can be heard before it goes in. `tools/check_feel.py`
  (new check, 41 points): the right kind of space at 17 spots on Decks 1-9, sane levels, the thrum growing toward
  engineering, a cabin door sounding as it opens and shuts, the sound button, no errors.
- **Checks** (one at a time, on this part's tree): check_feel 41/41 (new), check_budget (every view passes, numbers unchanged: e.g. Deck 6
  transporter 290), check_sectors 28/28, check_eng, check_deck2, 3, 4, 5, 6, check_lifts, check_hull, check_bay, check_walk
  (footsteps still fall every 0.75 m), check_orbit 5/5, check_plan: all pass. check_stations was run on the finished
  track (see part 3).
- Picture: docs/fable/feel-part1-clips.jpg (the five approved clips as spectra, top to bottom: corridor, walking into
  engineering, a cabin as its door shuts, the CIC with two pings, the lounge with voices).
- Honest limits: I can't hear; the clips were balanced by measurement (each sound's level against the existing beep and
  footsteps) and Designer's ear approved them. Most of the standing sound is low, so a phone's own speaker gives much less of
  it than headphones do.
