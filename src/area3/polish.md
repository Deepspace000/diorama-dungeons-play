# Area three: scenery polish

Drawing only. No cell, layout, dice or feat name changed. The work is in `props3.js` (the branches for each feat) and the new `paint3.js` (pictures drawn on canvases when a floor is built, laid on flat planes: no art files).

## What every area-three floor now gets

* **Shade in the corners** (`paintCorners`, plane at z -1.3): the back wall goes dark where it meets the rock, so rooms have depth.
* **The cut face of the rock** (`paintFace`, plane at z 1.56): darker the deeper into the rock, wavy light and dark strata that step sideways at faults, cracks, a few mineral glints, and up to nine arched openings onto far-off colonnades with a light or two (only where the rock is at least four blocks deep, so they never touch a room).
* Both are `MeshBasicMaterial` planes, one draw call each. `fieldsOf` measures distance to the nearest room/rock with a two-pass distance transform (about a millisecond).
* `paint3.js` has its own small random generator (`rngOf`), so the pictures never use the world's dice.

## By feat

| Feat | Now |
| --- | --- |
| `bridge` | Planks with gaps (three wood tones, cleats), a beam each side under the planks, thick hemp hand ropes, a second rope and droppers, tall posts with caps, a lintel over each end, a lantern on an arm at each end (lit: a light and a halo each), a flag on the far posts. |
| `water`, `mound`, `swampwood` | Swamp water is dark green-teal with a moving-looking sheen plane (additive), lily pads in clusters with a few flowers, mud banks and reed clumps at each end of a pool, moss caps and reeds on the stepping stones of deep pools, dead trees against the back wall with hanging moss, long hanging vines, low drifts of mist, and fireflies (one `Points` object, animated by its own `onBeforeRender`). |
| `maze` | Hedge painted on every wall cell of the maze (rounded lighter tops, blossoms), a trellis behind the chambers, a tiled floor along every ground run so the ways through show. |
| `tower` | A blue stone shaft (courses, a corbelled ring each flight, arched windows on a starry night, moonlight on the wall below), a newel post, hand rails up every flight, banners, and open sky at the top with merlons and two flags. The old `slit` windows inside a tower are skipped (the shaft has its own). |
| `rampart` | Night sky behind the walk (moon, stars, two ranks of far walls and towers with lit windows and flags), a crenellated parapet along the whole walk, tall flag poles, braziers (each lit). |
| `gulf` | The far side is columns and arches in three ranks fading into the dark, a few far lights, mist bands, and nothing at the bottom (the old darkening veils stay on top). |

## Keeping it cheap

Canvases are drawn once per floor build. Floor 4 of dungeon 12 (154 x 110) adds three canvases of about 1 megapixel and about 3,000 small boxes (reeds, rails) merged into the existing per-material meshes. Run a floor with `?floor=N` and watch the frame rate if you add more.

## For new dungeons

* Nothing to do: the rock and corners are painted for any theme with `area3`. Colours come from `T.area3.glass` (the glints and the flags) and are otherwise neutral dark blue, so any stone works.
* A new feat kind goes in `props3.js` as before. Use `flat(canvas, x, y, w, h, z, opts)` for a painted plane (z -1.38 sits just in front of the back wall bricks; do not go behind -1.4). `paint3.js` has `paintSky`, `paintShaft`, `paintGulf`, `paintHedge`, `paintTrellis`, `paintTiles`, `paintSheen`, `paintSoft` to reuse.

## Not done

* A boss sprite for the Glass Bishop. A new boss kind needs `MOBS` stats in `src/sim/run.js`, a size in `view.js`, an atlas entry and barks: that is simulation code, which this pass was told not to touch. It still uses the Keep Warden golem.
