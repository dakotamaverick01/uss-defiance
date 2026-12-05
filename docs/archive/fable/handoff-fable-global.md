# Handoff: the whole-ship look-and-feel pass (for a new Claude Fable session)

Written 30 Nov 2026 by the Fable session that did visual-pass parts 1-7. Read `docs/handoff-fable-visual.md` first (the
ground rules, Designer's taste, the checks) and the top of `docs/fable-log.md` (what each part did and how). This page is
what changes from here on. The owner is Designer. He isn't a developer: explain a technical term when you first use it,
ask him decisions as multiple-choice questions, and keep replies short (he reads on a phone).

## What Designer asked for (30 Nov)
"It feels a little cold and sterile right now." He wants the richness and feeling of the best television starships
(in an original ship, as ever). He agreed the plan below and split the work: **Fable does the global improvements (anything that
lifts the whole ship at once); the other session (Opus) builds the remaining hero rooms.** That reverses the file split
in the first handoff: the global work is mostly in files that were the other session's. Designer is telling them. Before
each part, say in `docs/fable-log.md` which shared files you are about to change, and keep each change small and in one
place so a merge is easy.

## What a walk of every deck showed (30 Nov; pictures: docs/fable/ship-today.jpg)
1. **The light is flat below Deck 3.** Decks 1-2 are baked (soft shadows, pools). Deck 3 has a probe grid, but sickbay
   and the lab are white on white with no shadow at all. Decks 4-9 use one even brightness for everything
   (`SHELL_EVEN` and `deckShellLight` in js/deckshell.js: six numbers for the whole deck), so standard rooms, cabins,
   the gym and every corridor have no shadow, no falloff and no pooling. Whites clip (exposure 1.1 with ACES tone
   mapping in js/core.js; bloom threshold 0.8 in js/render.js).
2. **The warm rooms are sealed.** Of 276 rooms with doors on Decks 4-9, 203 open (roomkit's kinds). The 73 that don't
   include almost everything human: the bow mess hall and galley, arboretum, library, chapel, theatre, coffee bar, quiet
   bar, music room, games room, pool hall, holo-simulators, hydroponics, stellar cartography; and the big machines:
   main deflector, fighter hangar, torpedo room, impulse engines, fusion plant, life support, brig, cargo bay. (The
   other session builds these now.)
3. **The dark rooms are rich but cold.** Engineering, the CIC and the transporter room are three dark blue-black rooms
   in a row. The bridge and the crew lounge are the ship's benchmark for warm.
4. **One sound for the whole ship.** js/sound.js is a 50 Hz hum and filtered noise, plus beeps, a whoosh, footsteps and
   the klaxon. No space sounds different from another.
5. **A closed room still draws the deck outside it.** Measured in the transporter room with the door shut
   (tools/fable_draws.py "6 transporter"): 290 draw calls, 59 the room's, about 230 the corridors, shell and doors
   outside. Most of the phone budget in a hero room is spent on what can't be seen.
6. **Doors and screens.** The door leaves are pale glowing slabs (the most-seen object aboard; in the gunmetal
   engineering lobbies they are the brightest thing in view). Three screen styles are in use: peach and lilac (bridge,
   Deck 2), purple signs in the corridors (Designer: "not a lot of purple"), amber and ice blue in the rooms from parts 4-7.

## The plan (one part each, in this order unless Designer says otherwise)
1. **Shaped light and one grade (Decks 3-9).** Replace the even recipe with light worked out once when a room or
   corridor piece is built, at no running cost: pools under the fixtures, darker ceilings, a wash down the walls under
   the coves, contact shade where furniture meets the deck and walls meet the floor. The hero rooms already do this
   two ways: light probes from a list of fixtures (`ENG.lights` in js/eng.js, [x, y, z, strength, space, kind, colour,
   range]) and painted shade/light meshes (`ao` multiply and `add` additive meshes from `loungeBuilder`, js/lounge.js).
   For the kit rooms the natural place is the vertex colours of the merged shell and furniture meshes (a room is about
   five draws; keep it so). Then the grade: pull the whites down (sickbay's floor, the cabin walls), warm the
   mid-tones, per-deck exposure if needed. The rule in the first handoff still holds: no new real-time lights, no
   per-room probes or bakes at run time on Decks 4-9; working it out at build time into colours is the allowed way.
   Judge it on the same spots before and after: docs/fable/tour-spots.json.
2. **Don't draw what a shut door hides.** While the player is inside a room whose doors are shut, draw only that room
   (js/deckshell.js `deckShellCull`, js/roomkit.js `rkFrame`; the engineering side rooms hide with `engSideRooms` in
   js/eng.js). Then spend some of what that frees.
3. **Sound per space**, all made in code (no files): engine thrum that grows toward main engineering, air handling in
   the corridors, soft console chatter near displays, the shuttlebay's size, a different tone behind a shut cabin
   door, the door's own sound. Phones: start audio on the first touch as now.
4. **One door, one screen language.** A door with a frame, a two-tone leaf, a name plate and a status light, in a
   saucer finish and an engineering finish. One drawing kit for every screen (the `engPen` helpers in js/engdisp.js
   are the fullest), with department colour allowed but one grammar; retire the purple.
5. **The ship reacts as one.** Alert state, a drill started in the CIC, a transport, damage: every deck's strips, signs
   and boards answer. The data is already shared (`sim`, `state`, `shipWatch()` in js/engdisp.js).
6. Then: redo sickbay (the coldest room aboard), and windows that show the real outside (planet, convoy, warp).

## Working notes that will save you a day
- **Set-up for the checks:** Playwright with Chromium, and the pinned packages installed locally where
  tools/check_stations.py looks (`THREE_DIR`, default /tmp/claude-0/pw/t186/node_modules/three):
  `npm install three@0.186.0 postprocessing@6.39.6 n8ao@2.1.0 troika-three-text@0.54.0 troika-three-utils@0.54.0
  troika-worker-utils@0.54.0 bidi-js webgl-sdf-generator`. Set `CHROME` if the browser is elsewhere.
- **Run one browser job at a time.** Two checks or a check and a capture together crash the page on a small machine.
  Times on this one: check_eng 10 min, check_budget 2, check_deck6 16, check_stations 31, check_sectors 1.
- **Pictures:** `python3 tools/fable_cap.py . <outdir> docs/fable/tour-spots.json` then `tools/fable_sheet.py`. Look at
  your own pictures before you believe a change worked; most of parts 4-7's fixes came from doing that.
- **What's drawn and whose:** `python3 tools/fable_draws.py . "6 transporter"` (any view name in check_budget.py).
- **Top-level names are shared.** Every js file is one global scope: a new top-level `const` must not reuse a name
  from any other file (`CK` is corrkit's; part 6 lost time to that).
- **Pushing:** the last session could not push; it exported each part with
  `git format-patch --binary --stdout <base>..HEAD > fable-visual-partN.patch` and Designer relayed it. Try the push first.
  Never push to main, never force-push. Don't commit tools/__pycache__.
- **State of the branch:** parts 1-4 are in main. Parts 5, 6, 7 and this page (part 8) are patches Designer has; if
  docs/fable-log.md in main has no "Part 7" entry yet, ask Designer whether they have been applied before you start, and
  build on main once they are.
