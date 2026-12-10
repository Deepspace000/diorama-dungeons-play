import { THEMES3 } from './area3/index.js';
import { THEMES4 } from './area4/index.js';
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
//   bond      the Painted Hills: the shape of brick and how it is laid (src/masonry.js), in place of wide and tall
//   dress     and their furnishings (src/hillprops.js): how many of each to a floor, and their colours
export const THEMES = {
  ...THEMES3,
  ...THEMES4,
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
  // ── the Painted Hills: each has one colour, its near neighbours, and a little of its opposite ──
  // rose and blush with mint: long thin bricks, beds of roses, climbing green
  rose: {
    tex: 'rose', bond: 'thin', mix: [0.86, 0.97], pattern: (x, y) => y % 6 === 3 && x % 3 === 0,
    washes: [0xffe4e8, 0xffd4dc, 0xc8f4e4, 0xffdce8], ambient: 0x7a5c68, fill: 0xf0ccd4,
    vines: 0.35, puddles: 1, dress: { pillars: 6, planters: 6, banners: 3, cloth: [0x4cb890, 0x7ad8b0], trim: 0xffd8e0, lamps: 2, lampColors: ['blush'] },
    water: 'mint', waterTint: 0x58d0a8, motes: [0xff8aa8, 0xffc8d4, 0x9affd8, 0xfff0f4],
  },
  // peach and apricot with sky blue: great slabs, jars, blue cloth, daylight
  peach: {
    tex: 'peach', bond: 'slabs', mix: [0.9, 0.98], pattern: (x, y) => (x * 3 + y * 4) % 17 === 0,
    washes: [0xffeeea, 0xffe4dc, 0xc8e4ff, 0xffe2da], ambient: 0x7c686a, fill: 0xf8dcd2,
    dress: { pillars: 4, jars: 8, clay: [0xd88a5c, 0x6aa8d8, 0xf0c49a], banners: 5, cloth: [0x4a94d0, 0x7ac0f0], trim: 0xffe2c0, ledge: 'stone' },
    beams: { count: 3, color: 0xffe8cc, power: 13, always: true }, water: 'sky', waterTint: 0x5ab0e8, motes: [0xffc89a, 0xffe2c0, 0x9ad4ff, 0xffffff],
  },
  // turquoise and sea green with coral: tall narrow tiles, copper pipes, water everywhere
  cistern: {
    tex: 'cistern', bond: 'upright', mix: [0.84, 0.95], pattern: (x, y) => y % 7 === 2,
    washes: [0xd0fff8, 0xc0f4f0, 0xffdcd4, 0xc8f0ff], ambient: 0x4c7478, fill: 0xb8e8e4,
    veins: 8, veinColors: ['coral', 'aqua'], puddles: 6, dress: { pipes: 0xe08060, lamps: 3, lampColors: ['coral'], jars: 2, clay: [0xe87c68, 0x2c8890] },
    mist: { color: 0x7ae0d8, opacity: 0.07 }, water: 'aqua', waterTint: 0x28c8c8, motes: [0x5affe8, 0x9afff0, 0xffa894, 0x5ad0ff],
  },
  // burnt orange and amber with deep blue: beams of stone four blocks long, hot ovens, chains
  kiln: {
    tex: 'kiln', bond: 'beams', mix: [0.88, 0.96], pattern: (x, y) => (x * 5 + y * 3) % 19 === 0,
    washes: [0xffe0c0, 0xffe8c8, 0xb0c0ff, 0xffd8b8], ambient: 0x74584c, fill: 0xf0c8a4,
    dress: { ovens: 5, pillars: 4, jars: 5, clay: [0x3a58b0, 0xe08a40, 0x6484d8], banners: 2, cloth: [0x2c4498, 0x4868c8], trim: 0xffb04a },
    water: 'cobalt', waterTint: 0x3a68e0, motes: [0xff9a3a, 0xffc85a, 0xff6a2a, 0x6a8cff],
  },
  // lilac and plum with lemon: giant blocks with a border of small ones, lamps on chains
  lilac: {
    tex: 'lilac', bond: 'giants', mix: [0.86, 0.95], pattern: (x, y) => (x + y * 3) % 14 === 0 && x % 2 === 0,
    washes: [0xe8dcff, 0xf0e4ff, 0xfff8c8, 0xdcd0ff], ambient: 0x645a80, fill: 0xd8c8f0,
    statues: 3, dress: { pillars: 5, lamps: 7, lampColors: ['lemon', 'lemon', 'lilac'], banners: 4, cloth: [0x6a3c94, 0x8c5cc0], trim: 0xfff08a, ledge: 'stone' },
    mist: { color: 0xb89ae8, opacity: 0.075 }, water: 'lilac', waterTint: 0x9a78e0, motes: [0xd0b0ff, 0xfff4a0, 0xa878ff, 0xffffff],
  },
  // citrine yellow and gold with violet: short bricks woven like a basket, banners, statues
  citrine: {
    tex: 'citrine', bond: 'woven', mix: [0.87, 0.96], pattern: (x, y) => y % 5 === 1 && x % 4 === 1,
    washes: [0xfff6e0, 0xfff2d4, 0xdcc8ff, 0xffecd4], ambient: 0x786a5c, fill: 0xf8e6c4,
    statues: 4, veins: 4, veinColors: ['violet', 'citron'], dress: { pillars: 7, banners: 7, cloth: [0x6a3ab8, 0x8a5ce0, 0x5a8a34], trim: 0xffe25a, lamps: 3, lampColors: ['violet', 'citron'] },
    water: 'violet', waterTint: 0x7a4ce0, beams: { count: 2, color: 0xfff2b0, power: 12, always: true }, motes: [0xffe86a, 0xd8f07a, 0xb07cff, 0xfff8d0],
  },
};
