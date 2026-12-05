# Handoff for Neon: your Dec 3 upgrades patch, and how to work on the Santa Fe

*Written Dec 3, 2026, by Claude, for Designer to give to Neon. Your patch is on `main` (commits fb91d4f, 616eda8, bf16dce).*

Thank you: the visual pass is good work, and Designer likes it. Almost all of it was kept. This note says what was
changed, why, and the rules that would have avoided each change, so the next patch goes straight in.

## What happened to your patch

**Kept as you wrote it:** essentially everything. That includes the screens, signs, wall finishes, ceilings and
light moods; crew idle motion, facing desks and breathing; the exterior (hull plating, cowlings, launchers, windows from
the plans); stars and the planet's night side; yellow alert; the lift panels; the salon and pool; the see-through hull
windows; and your bug fixes (the MAIN ENGINEERING sign over Deck 5's aft passage, engineering's corner gaps, door
leaves clipping, the viewscreen with its performance option off, the planet's smoothstep).

**Changed on top:**

| What | Why | Where |
|---|---|---|
| Transporter room 1 and the two engineering offices: fittings merged into one mesh per material (about 300 objects to 37; offices to 19) | Each separate mesh is a draw call; the room alone would have used the whole phone budget | `kit.js` `kitMergeGroup` (new), `fitout.js` `fxHeroTport1`, `eng.js` `engBuildOffice` |
| Transporter room's three stations made clickable | They were pushed to `R.hits`, which hero rooms never read | `R.hitList` entries `{st, p, s}`; `roomkit.js` `rkHits` now handles them |
| `4-tport1` removed from `RK_FX.rooms` | A hero room listed as a kit room fails the checks (they expect kit furniture) | `fitout.js` |
| Transporter room's wall image made once | It made a new canvas and material every time the room was rebuilt | `FX_TP4_MATS.wall` |
| Crew chest badge removed; "LCARS" text removed; "Heisenberg" and a franchise drink replaced | The ship is original: no franchise insignia, names or terms | `crew.js`, `corrkit.js`, `kit.js`, `fitout.js` |
| Room screens given 16:9 slots in the shared image | Your new 512 x 192 slots were stretched onto ~16:9 screens, so text looked squeezed sideways | `roomkit.js` `RK_REGIONS`, `rkInSlot`, `rkMark` |
| Salon mirrors changed to a non-metal finish | Fully metallic surfaces draw black in the room kit (no reflections) | `fitout.js` |
| `patchMat(mat, SCREEN_PATCH)` given its key | The signature is `patchMat(mat, key, patch)`; the call did nothing | `kit.js` |
| Deck 5 corridor change copied to the plan page | The layout lives in two places and `check_plan` compares them | `docs/master-systems-display.html` |

**Not used:** nothing was dropped apart from the insignia and franchise words above.

## Rules for future patches

**Do not**
1. **Show anything from the franchise:** no insignia (the delta badge, the arrowhead), no "LCARS", "Starfleet",
   "Federation", "NCC", and no franchise technology, species or food names on any surface, screen or sign. The ship is
   the *USS Santa Fe, Bastion class, EV-0408*. Screens use the peach and lilac "palette A" look (`docs/interface-style-sheet.md`).
   Comments in code can say what something is inspired by; text the player can see cannot.
2. **Add many separate meshes:** budget is **under 300 draw calls and 300,000 triangles in any view, on an iPhone**.
   Put fittings into the room's shared buffers (`rkBox`/`RKP` in room kit rooms), or build into a group and pass it
   to `kitMergeGroup(group, parent, matFn, name)`. One mesh per material.
3. **Change the shape of a shared-image region** (`RK_REGIONS` in `roomkit.js`, the corridor atlas) without checking every
   surface that uses it. Room screens are 16:9.
4. **Use fully metallic materials in room kit rooms:** they draw black.
5. **Change a decided thing silently.** Fixes are welcome; design changes (opening a sealed room, changing windows,
   moving a sign, changing a layout) go in a separate list at the top of your notes so Designer can say yes or no.
6. **Edit `js/shipgeo.js` alone:** the same layout is in `docs/master-systems-display.html`; change both.
7. **Add new per-pixel effects to large surfaces** (all furniture, whole floors) without saying what they cost on a phone.

**Do**
1. Work against the latest `main` and say which commit you started from. Hand over a git branch or a patch that applies
   with `git apply`.
2. When you turn a kit room into a hero room: register it in `RK.hero`, take it out of `RK_FX.rooms`, give its stations
   as `R.hitList` entries `{st: 'id', p: [x, y, z], s: [w, h, d]}` with matching `STATIONS` entries, and make canvases once.
3. Check function signatures before calling (for example `patchMat(mat, key, patch)`).
4. Run the checks before handing over and report the results (see `docs/` handoffs and the build log for how):
   `python3 tools/check_plan.py`, `node --test tests/*.test.js`, and for the decks you touched `check_budget.py`,
   `check_deck3.py`, `check_deck4.py`, `check_eng.py`, `check_engaft.py`, `check_fitout.py`, `check_orbit.py`,
   `check_neon.py`. Known failures on main: check_deck4's sealed-door and phone-timing tests, check_deck3's
   "built and shown".
5. Add an entry to the end of `docs/build-log.md` describing what you built.
6. Commit as `dakotamaverick01 <dakotamaverick01@users.noreply.github.com>`; nothing personal in the repo.
7. Write for Designer: he is not a programmer, so keep summaries in plain words and list his decisions as multiple choice.

## Still open (Designer to look at)
- The wall-corner posts are now 20 cm and stand at every junction: check corridors for posts sticking out.
- Phone speed with the furniture grain effect and the pool water.
- The bridge and Deck 2 use pre-computed lighting from before your changes; re-bake if anything there looks lit wrong.
