// Dungeon 15, area three: The Verdigris Labyrinth. Weathered green copper and dark wet slate, lamps of copper-orange and sea-green glass, mist.
// Mazes, drowned halls, copper statues in alcoves, fountains fed by copper pipes, a ravine with rope bridges, and a long way up and down.
// Notes on how it is made: d15.md. Its rooms are in d15rooms.js, its scenery in d15props.js, its stone and its boss in tools/area3-art/d15.js.
import { makeCastle } from './gen3.js';
import { ROOMS } from './d15rooms.js';
import { lights, draw } from './d15props.js';

const cycle = (list, n, from = 0) => Array.from({ length: n }, (_, i) => list[(from + i) % list.length]);
// Rooms: hall, alcoves, longstair, fountain, chasm, fen (drowned hall), pumphall, maze, trapped, pit
const FLOORS = [
  // the way in: a fountain court, a first ravine, a drowned hall and a small maze
  { legs: [['hall', 'alcoves', ['longstair', { want: -1 }], 'fountain', ['chasm', { variant: 'span' }]], ['hall', 'fen', ['maze', { cols: 8, rows: 3 }], 'trapped']], creatures: 14, fountain: true, rest: false, chests: 5, gather: 2, secrets: 3 },
  // the drowned halls
  { legs: [['hall', 'fen', ['chasm', { variant: 'pillar' }], ['maze', { cols: 8 }]], ['hall', 'pumphall', ['longstair', { want: -1 }], 'fen', 'trapped']], creatures: 16, fountain: false, rest: true, chests: 5, gather: 2, secrets: 3 },
  // down the long stair, over the double ravine, and through the first great maze
  { legs: [['hall', 'maze', ['longstair', { want: -1 }], ['chasm', { variant: 'double' }]], ['hall', 'fountain', 'fen', 'pit', 'trapped'], ['hall', 'alcoves', ['longstair', { want: -1 }]]], creatures: 17, fountain: true, rest: false, chests: 6, gather: 2, secrets: 4 },
  // the pump hall, the pillar ravine, then a long maze
  { legs: [['hall', 'pumphall', ['chasm', { variant: 'pillar' }], ['maze', { cols: 8, rows: 3 }], 'trapped'], ['hall', 'fen', 'alcoves', ['longstair', { want: -1 }], 'fountain']], creatures: 17, fountain: false, rest: true, chests: 6, gather: 2, secrets: 4 },
  // marsh and maze, twice over
  { legs: [['hall', 'alcoves', ['chasm', { variant: 'double' }], 'fen', ['maze', { cols: 7 }]], ['hall', 'trapped', 'pumphall', ['longstair', { want: -1 }], ['maze', { cols: 7, rows: 3 }]]], creatures: 18, fountain: true, rest: false, chests: 6, gather: 2, secrets: 4 },
  // the lower works: a fountain court, a ravine, a maze in the dark, a last drowned hall
  { legs: [['hall', 'fountain', ['chasm', { variant: 'pillar' }], ['maze', { cols: 8 }]], ['hall', 'fen', 'pumphall', ['longstair', { want: -1 }]]], creatures: 18, fountain: false, rest: true, chests: 6, gather: 2, secrets: 4 },
  // the last way down: to the court of the bronze bull
  { legs: [['hall', 'alcoves', ['chasm', { variant: 'pillar' }], 'fen', ['longstair', { want: -1 }]], ['hall', 'fountain', ['maze', { cols: 8, rows: 3 }], 'pumphall']], creatures: 12, fountain: true, rest: false, chests: 4, gather: 2, secrets: 3, boss: true },
];

export default {
  dungeon: {
    id: 15, area: 3, level: 5, name: 'The Verdigris Labyrinth', dangers: ['trap', 'fall', 'wet'], goldStack: 320, walk: 70, par: 3300, clearXp: 130, power: [27, 40], pop: 4800, armour: 5, tough: 6.5, theme: 'verdigris',
    sprites: ['bossMinotaur'],
    blurb: 'Mazes of green copper and wet slate, drowned halls full of reeds, and great ravines crossed on rope bridges. A bull made of bronze is said to wait at the very end.',
    build: () => FLOORS.map((F, i) => makeCastle({
      seed: 15100 + i * 977, legs: F.legs, rooms: ROOMS, traps: ['spikes', 'dart', 'blade', 'rock', 'flame'], pit: 'water',
      creatures: F.boss ? cycle(['golem', 'crab', 'wisp', 'mimic', 'frog'], F.creatures, i) : cycle(['frog', 'golem', 'crab', 'mimic', 'wasp', 'salamander', 'golem', 'wisp', 'frog', 'crab'], F.creatures, i * 3),
      gather: F.gather, chests: F.chests, chestGold: 52 + i * 5, fountain: F.fountain, rest: F.rest, cocoon: i === 2 || i === 4, secrets: F.secrets + 2,
      boss: F.boss ? { kind: 'bossMinotaur', name: 'The Brazen Minotaur', gold: 1800, materials: { 'crystal shard': 12, 'golem brick': 6 } } : null,
      glow: ['teal', 'amber'], gems: ['cyan', 'amber'],
    })),
  },
  // dark wet slate in great slabs, copper floors; glass lamps of sea green and copper orange
  theme: {
    tex: 'verdigris', bond: 'slabs', mix: [0.9, 0.98], pattern: (x, y) => (x * 3 + y * 4) % 53 === 0,
    washes: [0x4a9080, 0x8a5830, 0x3c7490, 0x7a5434], ambient: 0x44625c, fill: 0x7aa89c,
    statues: 0, dress: { pipes: 0xc87a44, lamps: 0, ledge: 'stone' },
    area3: { glass: [0x40d8a8, 0xff9a40, 0x30b0c8, 0xffc060, 0x58e0d0], candle: 0xff9a50, water: 0x58d8c0, lights, draw },
    mist: { color: 0x9ae8d8, opacity: 0.07 }, motes: [0x7affd0, 0x9ae8ff, 0x7affd0, 0xffb060],
    puddles: 4,
  },
  mouth: { stone: [0.55, 0.8, 0.76], glass: 0x40d8a8, glow: '#ff9a50', ground: '#5a7a70', leaf: ['#4a8a5a', '#78b87c'], other: '#c8804a' },
};
