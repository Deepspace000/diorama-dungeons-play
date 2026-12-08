// What makes each kind of dungeon look like itself: its stone, the shape of its bricks, the signs
// carved in its walls, and what grows, stands, drips or drifts in it. src/world.js reads these.
//
//   tex       which set of stone pictures (assets/blocks/<tex>_*.png); none means the plain set
//   wide/tall how often a brick is two blocks long, or two blocks high
//   mix       shares of plain stone and overgrown stone (the rest glows faintly)
//   pattern   which blocks of the back wall carry the carved sign
//   washes    the coloured light on the cut face of the rock; ambient, fill: the dim light everywhere
//   statues, idols      how many stone figures and small effigies to a floor (idol: which creature)
//   roots, vines, threads   how thickly they hang from the roof (0 to 1)
//   shelves   bracket fungus on the back wall;  veins: crystals growing out of the rock
//   cobwebs   how many corners are webbed (0 to 1)
//   puddles   wet patches on the floor, with water dripping into them
//   mist      { color, opacity };   beams: light falling through cracks in the roof { count, color, power, always }
export const THEMES = {
  glowcap: {
    tex: null, wide: 0.38, tall: 0.24, mix: [0.56, 0.88], pattern: (x, y) => (x * 3 + y * 5) % 23 === 0,
    washes: [0x7a5cff, 0xff4f9a, 0x22e0c8, 0x49a8ff], ambient: 0x4a3f8a, fill: 0x6a64c8,
    veins: 5, veinColors: ['cyan', 'magenta'], puddles: 1,
  },
  // a low tunnel worn smooth: long slabs of warm earth, roots through the roof, beetle effigies, daylight near the top
  burrow: {
    tex: 'burrow', wide: 0.68, tall: 0.05, mix: [0.74, 0.95], pattern: (x, y) => (x * 7 + y * 3) % 11 === 0,
    washes: [0xff9a4a, 0xc8703a, 0x8ad06a, 0xffc86a], ambient: 0x5a3c2a, fill: 0xa87850,
    roots: 0.5, idols: 3, idol: 'beetle', idolGlow: 'amber', puddles: 2,
    beams: { count: 2, color: 0xffe2a8, power: 18 }, motes: [0xffc86a, 0xffa23a, 0x8ad06a, 0xfff0c0],
  },
  // tall cold halls: upright blocks of blue slate, a carved frieze, statues, moonlight through the roof, mist underfoot
  gallery: {
    tex: 'gallery', wide: 0.08, tall: 0.62, mix: [0.82, 0.95], pattern: (x, y) => y % 5 === 0 && x % 2 === 0,
    washes: [0x5a6cff, 0x8a5cff, 0x49a8ff, 0x7a8cff], ambient: 0x343c7a, fill: 0x6a78d8,
    statues: 4, veins: 6, veinColors: ['ice', 'violet'], mist: { color: 0x7f8fe0, opacity: 0.085 },
    beams: { count: 3, color: 0xcfe0ff, power: 15, always: true }, motes: [0xbcd6ff, 0x9a5cff, 0x49c8ff, 0xffffff],
  },
  // pale dusty stone hung with web in every corner, threads from the roof, spider effigies
  web: {
    tex: 'web', wide: 0.2, tall: 0.2, mix: [0.6, 0.97], pattern: (x, y) => (x + y * 2) % 9 === 0,
    washes: [0xff5cb0, 0x9a6cff, 0xc8b8d8, 0xff8ad0], ambient: 0x4a3a5a, fill: 0x9a84b8,
    cobwebs: 0.75, threads: 0.4, idols: 2, idol: 'spider', idolGlow: 'pink', mist: { color: 0xc8b8d8, opacity: 0.05 },
    motes: [0xffffff, 0xff8ad0, 0xc8b8d8],
  },
  // wet green stone, vines, bracket fungus, crystals in the rock, green haze, water dripping, a sickly light from above
  spore: {
    tex: 'spore', wide: 0.3, tall: 0.3, mix: [0.42, 0.86], pattern: (x, y) => (x * 5 + y * 7) % 13 === 0,
    washes: [0x4ae07a, 0x22e0c8, 0xc8e04a, 0x49a8ff], ambient: 0x2c5a3a, fill: 0x5aa870,
    vines: 0.5, shelves: 12, veins: 9, veinColors: ['lime', 'teal'], puddles: 4, mist: { color: 0x7ac85a, opacity: 0.085 },
    beams: { count: 1, color: 0xd8ffb0, power: 11, always: true }, motes: [0xa8ff4a, 0x2dffc8, 0xffe66a, 0xc8ff8a],
  },
};
