# Area three: the High Crags

Five huge dungeons (12 to 16) on a third island past the Painted Hills. Dungeon 12, The Glass Cathedral, is built and is the pattern.
Dungeons 13 to 16 have a mouth on the island already (shut with boards until they exist). Each dungeon lives in its own module, so
several can be written at the same time without touching the same file.

## Files

| File | What it is |
| --- | --- |
| `pieces.js` | The rooms: hall, arcade (alcoves), longstair, chasm (span / pillar / double, with rope bridges), spire, battlements, atrium, cathedral, fountain, gaudi (cave), swamp, labyrinth, trapped, pit. Each is a function that carves a stretch of one leg and names the scenery (`feat`s) for it. |
| `gen3.js` | `makeCastle(recipe)`: strings rooms into legs, stacks the legs into a floor, adds ladders, creatures, chests, hidden rooms, lamps, and checks by walking the floor that every stop can be reached. Same recipe, same floor. |
| `props3.js` | Draws the `feat`s: stained glass, rope bridges, columns, balconies, chandeliers, fountains, reeds, water, mosaic pillars, the dark of a gulf. |
| `island.js` | The island itself and its five mouths (`SPOTS` says where each is). |
| `d12.js` | The pattern. Default export `{ dungeon, theme, mouth }`. |
| `index.js` | The list of modules (`MODULES`) and the names of the five slots (`SLOTS`). |
| `../../tools/area3-art/d12.js` | Block pictures for dungeon 12 (marble). |
| `../../tools/area3-test.mjs` | The checks, part of `npm test`. |

## Adding dungeon 13 (or 14, 15, 16)

1. **Make `src/area3/d13.js`**, copying `d12.js`. Change the `dungeon` entry: `id: 13`, `area: 3`, `name`, `blurb` (plain and literal), `level`, `armour`, `theme: 'yourtex'`, and the `build` function.
   `build` returns an array of floors: one `makeCastle({ seed, legs, creatures, ... })` each. `legs` is a list of legs; a leg is a list of room names, or `[name, options]`, walked one way, with a ladder down to the next leg.
   The last leg of the last floor ends in the boss arena if the recipe has `boss: { kind, name, gold, materials }`. Options worth knowing: `variant` for the chasm (`span`, `pillar`, `double`), `want: -1` on a `longstair` to go down, `o.rooms` to pass a room of your own (a function `(leg, a, y, r, options) => ({ w, y })`).
   Every floor wants a mix: each floor of dungeon 12 uses four to six kinds of room and at least one rope bridge or climb. Keep floors winding: put at least two legs on a floor, and at most 170 wide and 125 tall (`widest`, `tallest` in the recipe).
2. **Give it a theme** in the same file: `theme: { tex, bond, mix, pattern, washes, ambient, fill, statues, dress, water, motes, beams, area3: { glass: [...], candle, water } }`. `tex` names the block pictures; `area3.glass` are the colours of its stained glass and mosaic tiles.
3. **Give it block pictures**: copy `tools/area3-art/d12.js` to `d13.js` and change the five stone shades, the three growth shades and the carved sign. It makes `<tex>_rock`, `_moss`, `_top`, `_lichen`, `_cracked`, `_carved`. `npm run art` rewrites every picture, so afterwards keep only the new `assets/blocks/<tex>_*` files (`git checkout -- assets/sprites` for the rest). A new creature or boss goes in the same folder (see `tools/art-hills.js`; `saveSheet`). Without one, use an existing creature.
4. **Register it with one line** in `src/area3/index.js`: `import d13 from './d13.js';` and add `d13` to `MODULES`. Nothing else outside the module has to change: `levels.js`, `themes.js`, the island's mouth and the town's dungeon list all read `index.js`. The island's mouth for slot 13 already exists; a `mouth: { glow }` in your module gives the door its light, and the board comes off.
5. **Set the numbers.** `node tools/area3-test.mjs 13` prints each floor as text (`m` creature, `c` chest, `S` hidden chest, `F` fountain, `X` exit, `B` boss; `H` ladder, `-` rope bridge, `=` half-step). `node tools/sim-test.mjs 13` plays eight runs. Then `power`, `par`, `pop`, `walk`, `tough` and `clearXp` as for any dungeon (`node tools/calibrate.mjs 13 20 mates=1`, see NEXT.md); the level should be above Citrine Keep's 3 and above the one before it. `par` is about a third more than a typical winning run takes.
6. **Run `npm test`.** `tools/area3-test.mjs` checks every area-three floor can be walked top to exit, that nobody is lost in the rock, that runs finish and replay identically, and that dungeons 1 to 11 still make exactly the same floors.
7. **Take pictures.** `node tools/area3-test.mjs` is not enough: look at it. With the window at 1603 x 904, `npx electron . "--shot=out.png" --solo "--query=dungeon=13&mute=1&zoom=0.5&name=Tester&nosave&floor=2&cam=60,30" --shot-delay=25000` shows floor 2 with the camera held at x 60, y 30 (zoom 0.05 is the whole floor). The island: `--shot=out.png --page=src/town.html --width=1603 --height=904 "--query=area=3&mute=1&name=Tester&nosave" --shot-delay=20000`.

## New kinds of room, or scenery

A new room is a function in `pieces.js` (add it to `PIECES`) or passed through the recipe's `rooms`. It carves with `L.air(i0, i1, y0, y1)`, `L.rock`, `L.put`, `L.ladder`, `L.plank` and `bridge(...)`, may place things to stand on with `L.place` and `L.nook`, and returns `{ w, y }` (how wide it was, and the height at its far end). Scenery is a `L.feat(kind, i, y, extra)`; give the kind a branch in `props3.js` (and a light in the first loop there, which must run before the stone is lit).

## Rules the sim keeps

* Heroes walk `walk` (1.9 blocks/s), hop one block, drop up to five, and jump a gap of three (floors have `jumps`). A rope bridge is a row of `-` cells that is stood on; its sag is at most one block a column.
* Floors are `calm` (no platform ledges drawn by the Hills' furnishing code): the bridges are drawn by `props3.js`.
* Keep every old recipe's dice untouched: nothing in `src/sim/rooms.js` or `gen.js` is changed by area three.
