# Neon task prompts, batch 1 (Dec 3, 2026)

*Written by Claude for Designer to give to Neon, one task at a time, in this order. Each prompt stands alone: paste the
whole section. Neon's standing rules are in `docs/neon-handoff.md` (in the repo) and apply to every task.*

---

## Task 1: the CIC as the battle bridge (Deck 7)

You're working on the USS Santa Fe, a walkable 3D starship in three.js (repo `dakotamaverick01/uss-defiance`, branch
`main`). First read `docs/neon-handoff.md` (the rules) and the CIC entries in `docs/build-log.md`. Start from the latest
`main` and tell me the commit you started from.

**Goal:** raise the Combat Information Center on Deck 7 (room `7-cic`, built by `cicBuild()` in `js/cic.js`) to showpiece
level. It is the ship's battle bridge: at red alert the executive officer fights the ship from here, with 14 crew. It
should feel like a dark, focused naval combat center: the large holo plot table as the centrepiece, the ring of
consoles round it, the wall displays, a raised command position for the XO with a clear view of the plot and the main
wall display. Today it is functional but plain.

**What to improve (your judgement on the details):**
- The room shell: ceiling structure, wall treatment, floor (the 'cic' wall kind, `CICM` materials), lighting that is
  dim and focused at normal times and reads clearly at red alert (the room already reacts to alerts: keep that working).
- The command position: a proper XO station with its own displays, facing the plot.
- The consoles and the holo table: more detail and finish, so they read as purpose-built military equipment.
- Small finishing details: cable trays, handrails at the steps, labelling in the ship's style.

**Keep working (do not break):**
- The live screens: `cicPaint`, `cicLive`, `cicScreens`, `cicHolo` and `cicHoloFrame` draw real data (tracks, the plot,
  the watch board). Improve their frames and surroundings; keep what they show and how it updates.
- The stations (`cicStations`): every station you can look at and use today must still work.
- The crew: `crewHeroSpots('7-cic', ...)` (near the end of `cicBuild`) gives the crew places to sit and stand, up to
  14 at red. If you move consoles, move their spots with them; at least 16 spots must remain.
- The room's outline and door come from the plan (`shipCICLayout`, `js/shipgeo.js`): don't change the plan.

**Limits:** under 300 draw calls and 300,000 triangles looking round the room on a phone. Merge new fittings (one mesh
per material: `kitMergeGroup` in `js/kit.js`). No franchise insignia or names.

**Done when:** `python3 tools/check_eng.py .` passes (25/25; it covers the CIC), `python3 tools/check_crew.py .` shows CIC
14/14 at red, `check_budget.py` passes, and `node --test tests/*.test.js` passes. Hand over one patch (or branch) that
touches only `js/cic.js` (and `js/kit.js` or `docs/build-log.md` if needed), with: what you changed, the check results,
draw calls from inside the room, two screenshots (normal and red alert), and any design changes listed separately.

---

## Task 2: the fighter hangar (Decks 5-6)

You're working on the USS Santa Fe, a walkable 3D starship in three.js (repo `dakotamaverick01/uss-defiance`, branch
`main`). First read `docs/neon-handoff.md` (the rules) and the Dec 2 "tall rooms as real open voids" entry in
`docs/build-log.md`. Start from the latest `main` and tell me the commit you started from.

**Goal:** raise the fighter hangar to showpiece level. It is a two-deck open space built in `js/voids.js`
(`VOIDS` entry `hangar`; `vdHangar(L, P)` and the fighter model `vdFighter`): the floor on Deck 6 holds four fighters on
cradles over belly launch doors; Deck 5 is the crane gallery round an opening, with gantry beams and hoists. Today the
fighters are simple shapes and the space is sparse.

**What to improve (your judgement on the details):**
- The fighters: a proper small attack craft (original design: no franchise ships), with a real silhouette, cockpit
  canopy, engines, weapon hardpoints, panel lines and squadron markings in the ship's style. Build it once as a shared
  piece (`rkPiece`, as now) so four of them cost no more than one.
- The cradles and belly doors: launch rails, clamps, umbilicals, floor markings and lights for the launch lanes.
- The hangar floor: maintenance equipment (a weapons loading cart, a tow tractor, tool chests, a spare engine on a
  stand), placed so the crew still have room to walk.
- The crane gallery on Deck 5: better gantries and hoists, railings, a flight operations booth looking down into the
  hangar.
- Lighting: bright working light, with warning beacons.

**Keep working (do not break):**
- The opening between the decks, its railings and their collision (`vdHole`, railings round it), and the doors from
  each deck's corridor.
- The crew: the roster sends 5 launch crew to `6-hangar` at red alert. Leave open floor for them to stand.
- The plan (rooms `5-hangar` and `6-hangar` in `js/shipgeo.js`): don't change it.

**Limits:** under 300 draw calls and 300,000 triangles in any view, including looking down from the gallery (both
decks are drawn together). Shared pieces, one mesh per material. No franchise insignia or names.

**Done when:** `python3 -u tools/check_voids.py .` passes for the hangar (about 15 minutes), `check_budget.py` passes,
and `node --test tests/*.test.js` passes. Hand over one patch that touches only `js/voids.js` (and `docs/build-log.md`),
with: what you changed, the check results, draw calls looking down from the gallery and across the floor, screenshots
from both decks, and any design changes listed separately.

---

## Task 3: the shuttles in the shuttlebay (Decks 7-8)

You're working on the USS Santa Fe, a walkable 3D starship in three.js (repo `dakotamaverick01/uss-defiance`, branch
`main`). First read `docs/neon-handoff.md` (the rules). Start from the latest `main` and tell me the commit you started
from.

**Goal:** make the three craft in the shuttlebay look like real, well-made spacecraft, and make the pads they sit on
look like working landing pads. The bay is built in `js/bay.js`: the runabout (`bayRunabout`, 13.5 m long) and two
utility shuttles (`bayUtilityA`, `bayUtilityB`), with their materials in `bayCraftMats` and their hull image in
`bayHullCanvas`; the pads and equipment are in `bayFit`. Designer's notes: **their shape, their surface and finish, and how
they sit on the pads** all need work.

**What to improve:**
- **Shape:** stronger, cleaner silhouettes with believable structure: sharper leading edges, a clear cockpit, engines
  that look like engines, sensible proportions. Original designs (no franchise ships). Keep each craft about its
  current size so it still fits its pad and the launch lane. Keep the name "runabout".
- **Surface:** hull plating with panel lines, access hatches, a few darker panels, windows that read as windows,
  registry and craft names in the ship's style (the ship is the USS Santa Fe, Bastion class, EV-0408), light weathering.
- **On the pads:** landing struts or skids that actually meet the deck, wheel chocks, umbilical lines from the pad's
  reels into the hull, boarding steps or a ramp at each craft's hatch, a few pieces of ground equipment.

**Keep working (do not break):**
- Launch and recovery: `baySequence` moves the runabout out through the doors and back to pad A (the bridge and the bay's
  flight booth start them). The runabout must keep its pivot and `glows` (engine glow) so the sequence still flies it.
- The bay's stations, doors, stairs and collision; craft hiding when you're not near the bay (`bayShow`).
- The plan (`shipShuttlebayLayout` in `js/shipgeo.js`): don't change it.

**Limits:** under 300 draw calls and 300,000 triangles in any view of the bay on a phone. Each craft merged to a few
meshes (one per material). No franchise insignia or names.

**Done when:** `python3 tools/check_bay.py .` passes (16/16: door, booth, stairs, collisions, light, stations, launch and
recovery, hiding), `check_budget.py` passes, and `node --test tests/*.test.js` passes. Hand over one patch that touches
only `js/bay.js` (and `docs/build-log.md`), with: what you changed, the check results, draw calls from the gallery and
the floor, screenshots of each craft on its pad, and any design changes listed separately.
