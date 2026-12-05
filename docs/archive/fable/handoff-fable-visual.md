# Handoff: the visual-quality pass, Decks 2-7 (for a Claude Fable session)

Written 29 Nov 2026 by the Claude session building the ship. You are working **at the same time** as that session, so
the rules on branches and files below matter more than anything else here. The owner is Designer. He isn't a developer:
explain new technical terms when you first use them, and ask him decisions as multiple-choice questions.

## The job
Designer wants a **high-effort pass that makes Decks 2-7 look dramatically better**: the rooms that already exist, the
corridors, and anything else that meaningfully raises visual quality. The bridge (Deck 1) and the exterior are **out of
scope**. Work in parts (one area per part). End each part with a commit, a push and an entry in `docs/fable-log.md`.

## What the ship is (read these first)
- `README.md`: what the game is and how to run it (any static server, e.g. `python3 -m http.server`).
- `index.html`: the load order (`FILES`). All `js/` files share one global scope and load in that order.
- Each `js/` file starts with a comment saying what it does. The main ones for you are listed in the table below.
- It runs in a phone browser (three.js 0.186, WebGL, no build step). **Designer plays mostly on an iPhone.**

## Designer's taste (don't drift from it)
- **"Bright workhorse":** light walls and ceilings, carpet in crew spaces, dark armoured metal trim, bright, even,
  TNG-era light. Spaces are dark only at red alert.
- **Screens:** LCARS-*style* (an original take; no copied graphics), in the **peach and lilac** palette (see `NAV_PAL` in
  js/nav.js and the colours in js/corrkit.js). He calls the old purple and cyan screens "AI slop".
- **Overall colour:** keep to Federation and US-military colours (greys, navy, warm cream, amber), **not a lot of bright
  purple**.
- **Two corridor looks:** the saucer is warm and bright (crew look). The engineering hull (plan m >= 100) is gunmetal
  with amber lines, amber-on-black displays and deck-plate floors, like main engineering.
- **Everything original:** an original ship (the USS Santa Fe, EV-0408), with no Star Trek logos, insignia, names or set
  copies. Nothing about Designer's job goes in the code, the commits or the docs.

## Hard limits
- **Phone budget:** under 300 draw calls and 300,000 triangles in any view. A deck must arrive in under about 0.5 s of
  blocking build. (A draw call is one "draw this object" instruction to the graphics chip.) Decks are split into
  sectors (deckShellSectors / deckShellCull), so only what you can see is drawn. Keep that working.
- **Light must stay cheap at runtime:** no new real-time shadow-casting lights, and no per-room light probes or bakes on
  Decks 4-9. Emissive panels, strips and coves, colour, texture detail, fake ambient occlusion built into the geometry or
  textures, post-processing tuning: all good. (Fake ambient occlusion is darkening painted into corners and joins, so
  surfaces look like they sit together.) Decks 1-2 use light baked in Blender (`bake/d1`, `bake/d2`,
  `tools/bake_*.py`), and Deck 3 a worked-out probe grid (deck3.js). If you move geometry on Deck 2, either re-bake
  (only if you have Blender) or keep the lit fixtures and room shells where they are and improve materials and props.
- **The checks must keep passing** (below). If a change breaks a budget test, fix the change, not the test.
- Settings for phones live in js/perf.js (Designer's tested defaults: Sharp x2, contact shadows, edge smoothing, viewscreen
  paused, auto resolution). Don't change those defaults.

## Working at the same time as the other session (important)
**The split from 29 Nov 2026 (Designer): Fable does the hero spaces, the other session does the corridors, the cabins and
standard rooms, and the rest of the ship.** Work in parts; hand each part over as a patch (see the last section) or push
the branch `fable-visual` if you can. Never push to `main`. The other session applies, checks, merges and publishes.

| Fable's (change freely) | The other session's (don't edit; ask under "Requests" in docs/fable-log.md) |
| --- | --- |
| js/lounge.js, js/engfit.js and any new hero-room file | js/corrkit.js (the corridors, handed over after Fable's part 1), js/kit.js |
| js/mess.js, js/eng.js (incl. their deckShellBuild calls' `hand` zones, which is how a hero room takes its space) | js/deckshell.js, js/roomkit.js (doors, standard rooms, sectors, collision) |
| js/deck2.js, js/deck3.js, js/fit3.js (their rooms; Deck 3's corridors are the other session's, say before changing them) | js/shipgeo.js (plan data and layouts; ask for layout changes) |
| js/cic.js, js/tport.js, js/bay.js, js/crew.js | js/nav.js, js/lift.js, js/decks.js, js/collision.js, js/decknav.js, exterior, perf |
| **Shared** (note it in the log before changing): js/materials.js, js/surfaces.js, js/render.js | tools/ (add tests freely; don't loosen any) |

- **A new hero room on Decks 4-9** (e.g. the bow mess hall): build it in its own file (loungeBuilder from lounge.js is
  the house builder); give it its space by adding a `hand` box to the deck's deckShellBuild call in mess.js / eng.js, which
  removes the plan's sealed door and corridor walls there; if it needs a door on the corridor, a plan change or a
  layout function (like shipCrewLayout), ask under "Requests". Load order: add the file to index.html's FILES after
  'engfit' (the other session resolves clashes on that line).
- Every part: say in the log which checks you ran; the other session runs the full set on merging.

## Where the effort pays off (suggested order; Designer can reorder)
1. **Corridors, Decks 4-7** (js/corrkit.js). They're about 2.2 km, the place you spend most of your time, and the
   biggest visual win. Look at texture and normal detail on the trim sheet (CK.atlas, painted in code at load), the floor
   (carpet in the crew look, deck plate in the engineering look), ceiling coffers, the light strip and its glow, cove
   gradients, contact darkening at the wall/floor/ceiling joins, junction landmarks, display quality, and the
   bulkheads where the two looks meet. Keep everything merged per sector (about five draws a sector now).
2. **The overall picture** (render.js, lighting.js, materials.js, surfaces.js): tone mapping, exposure that's
   consistent from deck to deck, colour grading, bloom tuned so emissives glow without washing out, the existing ambient
   occlusion settings. Check it on the phone tier.
3. **Deck 2, the officers' deck:** captain's and first officer's quarters, senior officers' cabins, the wardroom, the
   observation lounge, the corridor and the lift lobby. Mind the bake.
4. **Deck 3, medical and officers:** sickbay, the medical and working rooms (fit3.js), cabins, corridors.
5. **Main engineering** (Decks 5-7, the core and the galleries), **the CIC** (Deck 7), **Transporter room 3** (Deck 6).
6. **Deck 4's lounge and gym**, then the lift landings' look (not lift.js's workings).

## Running and checking
- Checks are Playwright scripts with headless Chromium: `python3 tools/check_<name>.py .` (each prints PASS/FAIL and
  takes 2-10 minutes). The main ones for you: check_deck2, check_deck3, check_deck4, check_deck5, check_deck6,
  check_eng, check_sectors, check_lifts, check_hull, check_budget, check_stations, check_walk.
- They need three.js and friends installed locally: `mkdir -p /tmp/claude-0/pw/t186 && cd /tmp/claude-0/pw/t186 && npm i
  three@0.186.0 postprocessing@6.39.6 n8ao@2.1.0 troika-three-text@0.54.0 troika-three-utils@0.54.0
  troika-worker-utils@0.54.0 webgl-sdf-generator@1.1.1 bidi-js@1.1.0`. Set `THREE_DIR` (default
  /tmp/claude-0/pw/t186/node_modules/three) and `CHROME` (path to a Chromium binary) if yours differ (see
  tools/check_stations.py). Run at most two checks at once on a 2-CPU box: build-time limits fail when the machine is
  overloaded.
- Software rendering (SwiftShader) in the checks is slow and plainer than a phone GPU, so judge the look from
  screenshots, but judge speed from the budget tests (draws and triangles), not frame rate.
- For pictures: `tools/hero_shots.py`, `tools/contact_sheet.py`, `tools/check_sectors.py` (saves views). Put
  before/after pictures for each part in `docs/fable/` (JPEG, about 200-300 KB each).

## What to leave behind each part
- Commit with a plain description (git author doesn't matter) and push `fable-visual`.
- Add an entry to `docs/fable-log.md`: what changed, where to look (deck and spot), before/after picture names,
  check results, any "Requests" for the other session, and what you'd do next. Keep it short. It's also how a fresh
  Fable chat picks up the work.

## If you can't push (no GitHub write access)
The repo is public, so `git clone https://github.com/dakotamaverick01/uss-santa-fe` works without signing in. If
your session can't reach GitHub at all, Designer can attach a zip of `main` instead: unzip it, then `git init`,
`git add -A` and `git commit -m base` before you change anything, so your work can still be exported as commits.
Work in commits as usual (on a local `fable-visual` branch). At the end of each part, export everything since the base:
`git format-patch --binary --stdout origin/main..HEAD > fable-visual-partN.patch` (from a zip:
`git format-patch --binary --stdout <base commit>..HEAD > ...`). Give Designer the .patch file, plus your
docs/fable-log.md entry and your before/after pictures (they're in the patch too). Designer attaches the file to the
other session, which applies it with `git am` onto a fable-visual branch, runs the checks, merges and publishes.
Keep each patch to one part, and always build on top of your previous parts, never on a fresh copy.
