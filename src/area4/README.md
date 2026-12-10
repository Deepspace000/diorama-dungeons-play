# Area four: the Far Wilds (dungeons 17 to 20)

Four outdoor dungeons. Built so far: 17, The Tangled Wood (`d17.js`). To come: 18 the desert, 19 the clouds, 20 space
(the brief is in `NEXT.md`; the names and one-line looks are in `index.js` `SLOTS`).

Area four is built with area three's generator (`src/area3/gen3.js`) and the same module shape: a dungeon is one file
with a default export `{ dungeon, theme, mouth }`, listed in `index.js`.

What is different outdoors:

- **`outdoor: true`** in the recipe. The legs of a floor do not fold back under each other: the land runs on one way,
  each leg six blocks lower than the last, joined by a ladder. After the rooms are carved, everything above the highest
  open block of every column is opened to the sky. A room that must keep earth above it names it with `cover` in a feat
  (the hollow does).
- **Rooms of its own** in `pieces4.js` (`WOOD`: trail, glade, logchasm, cliff, canopy, hollow, stream, thicket, tunnel, cavern, arena),
  passed in as `rooms`. A set called `arena` replaces the boss hall.
- **Creatures of its own.** Each new kind in `MOBS` (src/sim/run.js) follows the mind of an older creature, with a new
  sheet painted in `tools/creature-art.js`. `minds` in the recipe says how each is placed (an owl hangs as a bat does).
  The dungeon lists its sheets in `sprites`. Add each kind to: `CREATURE` (src/sim/gear.js), `CREATURES` (src/atlas.js),
  `SPARK` (src/view.js).
- **Mini bosses.** A creature in the recipe's `creatures` may be `{ kind, name, mini }` in place of a kind: it is spawned
  `mini` times the size with more health (`MINI` in run.js), pays more, and shows its name over its head.
- **The look.** A theme with `area4` is outdoors: `src/world.js` leaves out the back wall behind open blocks (a chasm or a
  pit keeps its earth), lights it as daylight, and calls `plan4` in `props4.js`, which draws the sky, the far lines of
  land and trees, grass on all open ground, and the kinds of scenery the rooms name. The sky, haze and leaf colours come
  from the theme's `area4`. Block pictures are made by `tools/area4-art/d17.js` (run `npm run art`, never make-art.js alone:
  the creature sheets are painted second).

- **Underground.** `tunnel` and `cavern` go under the earth (a feat with `cover`). Daylight is worked out per block
  (`dayAt` in world.js): full under the sky, fading a few blocks in from a mouth, near nothing deep inside. Lanterns
  (`lamp` feats with `lantern: true`) light the rest. While the adventurer is under cover the scene's own light dims and
  the hand lantern comes back to full strength (`world.daylightAt`, `world.setDay`, `view.lampK`).

- **Deep levels.** `deepFrom: n` in a recipe puts leg n and every later leg deep under the ground (`deepDrop` blocks
  under the land above, 13 if not given); 0 makes the whole floor `sunless` (no sky is drawn, the backdrop is black).
  The wood's deep rooms are `underwood` (a forest in a great cave, trees that glow) and `graveyard`. Any room works
  down there; rooms are told with `o.deep`. props4.js gives every covered path a lantern post where no lantern is near.
  A pool or pit in a room must be crossable both ways: the walk check visits stops out of order.

- **Biomes.** A theme's `area4.biome` names a file that dresses the land itself (`desert4.js`, `cloud4.js`): `lights(ctx)` and
  `dress(kit)`; props4.js still draws the sky and hands over its tools. `area4.far`: `'mesa'` or `'none'`; `area4.glowSet`.
- **Floating land** (`area4.floating: n`, the Cloud Fields): world.js draws only the top n blocks of rock under anything open, so
  paths hang in the sky. A `void` feat hides the bottom of a gap of open sky. A feat with `soft: true` is somewhere soft to land:
  a fall of any height onto it is allowed (grid.js) and is slow. A feat with `lift: true` on a ladder column is a way up that is
  no ladder (a whirlwind): no rope ladder is drawn and the adventurer is shown whirled. Recipe `openAir: true` lets fliers hang
  in open air over ground; `storm: true` makes a floor a thunderstorm (`floor.storm`, `floor.dim`, the theme's `stormSky`).
  The scenery may ask for things done every frame with `onFrame(fn)` (rain, lightning, whirlwinds).

- **A floor in another theme.** A recipe's `theme: 'name'` gives that floor its own theme (`floor.theme`, world.js); a module
  may export more themes in `themes`. `area4.bob: n` in a theme makes the small rocks of a `cloudhop` row bob by n blocks (each gets a mesh of its own; the biome's kit has `bobs` and `who`, where the adventurer is drawn). A feat with `lift` and `ride` is a ladder on which the adventurer stands instead of climbing; the biome draws what carries them. The Star Reaches's last two floors are inside the star ship: not outdoor, area three's
  rooms, theme `ship` (an area three theme, so props3.js draws them). `shipAhead` shows the ship from the last floor outside.

Checks: `tools/area3-test.mjs` covers every dungeon of area three and four (`node tools/area3-test.mjs 17 2` prints floor 2).
After changing floors run `node tools/guide-data.mjs`.

Not built: a fourth island in the town. The Tangled Wood is reached from the tavern's "Where should ... go?" window,
page "The Far Wilds".
