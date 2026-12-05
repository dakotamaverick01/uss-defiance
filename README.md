# USS Santa Fe

**Walk the ship. Ten decks of a 3D starship in your browser, nothing to install.**

**▶ Play it:** https://dakotamaverick01.github.io/uss-santa-fe/

Works on a phone or a desktop. Built with [three.js](https://threejs.org/) and plain JavaScript, with no build step.

## The ship in numbers

- **9 walkable decks**, from the bridge down to the lower engineering, connected by a working lift.
- **About 2.6 km of corridor** on Decks 3 to 9 alone.
- **More than 300 rooms** on Decks 3 to 9 alone: cabins, mess halls, sickbay, a brig, a shuttlebay, a fighter hangar and more.
- A bridge with working consoles, a situation table, and a combat drill.
- Lit by a real baked light map, so the ship is lit the way a real interior is.

## The decks

| Deck | Name | What's there |
| --- | --- | --- |
| 1 | Main Bridge | Command chairs, live consoles, the ready room and conference room |
| 2 | Officers' deck | Captain's and first officer's quarters, senior cabins, wardroom, observation lounge |
| 3 | Medical and officers | Sickbay, medical lab, officers' cabins, forward shield generator |
| 4 | Crew deck | Crew lounge and gym, transporter room, crew quarters, mess hall, library |
| 5 | Weapons and transport | Torpedo room, marines' quarters, science labs, cargo bay, crane gallery |
| 6 | Cargo and engineering | Fighter hangar, torpedo loading, life support and hydroponics |
| 7 | Engineering and CIC | Main engineering and warp core, combat information center, shuttlebay gallery |
| 8 | Propulsion | Shuttlebay, matter and antimatter injection, ventral phaser array |
| 9 | Lower engineering | Brig, deuterium tanks, warp core base, shuttle maintenance |

Use the lift on Deck 1 or Deck 2 to travel between decks. Each deck is built the first time you ride to it.

## Controls

- **Phone:** drag the stick on the left to walk, drag the right side to look, tap a station when you're close to it to use it.
- **Desktop:** click the view once, then move the mouse to look around. W A S D or the arrow keys to walk. Put the centre dot on a station and click (or press E) to use it. Press Esc to get the cursor back.

## Run it yourself

Serve the folder with any static web server and open it in a browser. For example:

```
python3 -m http.server
```

Then open http://localhost:8000. Opening `index.html` straight from disk won't work, because browsers block loading the `js/` files that way. The page loads three.js from a CDN, so it needs an internet connection.

## Under the hood

- **Code:** `index.html` holds the page and a small loader. The ship's code is in `js/`, one file per area, sharing one scope. `js/decks.js` is the deck registry, `js/shipgeo.js` holds the ship's shape in metres, and `js/sim.js` runs the ship's live state on a fixed tick.
- **Light:** the interior is lit only by its own fixtures. That light, including bounce light, is baked ahead of time with Blender Cycles and saved per deck in `bake/`.
- **Surfaces:** floor textures from [ambientCG](https://ambientcg.com) (CC0). Procedural textures come from `tools/make_textures.py`.
- **Post effects:** [postprocessing](https://github.com/pmndrs/postprocessing) (MIT) and [N8AO](https://github.com/N8python/n8ao) (MIT) on desktop.
- **Text:** the Antonio typeface (SIL Open Font License, see `fonts/`) and [troika-three-text](https://github.com/protectwise/troika) (MIT).
- **Sound:** generated in the browser with the Web Audio API. There are no sound files.
- **Checks:** `node --test tests/*.test.js` runs the unit tests. The `tools/check_*.py` scripts run headless browser checks for each deck and system.

## Original work

The USS *Santa Fe* is an original ship: its design, layout, interface language, insignia and names. It is a fan-made work in the spirit of 24th-century starship design, not a copy of any studio's sets or graphics.

## Status

Active development. Decks 1 to 9 are walkable. Still ahead: more interior polish, the exterior model seen from more angles, and sound and quality settings.

## License

Released under [The Unlicense](https://unlicense.org): public domain, no attribution required. Use it for anything.
