// Dungeon 12, the first of area three: The Glass Cathedral. White marble, and windows of coloured glass
// whose light falls on the floors. Written as the pattern for dungeons 13 to 16 (see README.md).
//
// Every dungeon of area three is one module like this, with default export { dungeon, theme }:
//   dungeon   the entry for DUNGEONS in src/levels.js (id, name, level, power, par, build, ...)
//   theme     the entry for THEMES in src/themes.js: its stone, its light, its furnishings
// and is registered with one line in index.js.
import { makeCastle } from './gen3.js';

const cycle = (list, n, from = 0) => Array.from({ length: n }, (_, i) => list[(from + i) % list.length]);
// Each floor is a few legs; each leg is a string of rooms (src/area3/pieces.js), walked one way, with a ladder down to the next leg.
// Rooms: hall, arcade, longstair, chasm, spire, battlements, atrium, cathedral, fountain, gaudi, swamp, labyrinth, trapped, pit
const FLOORS = [
  // the approach: gardens, a fountain court, a first ravine, and the first maze
  { legs: [['hall', 'arcade', ['longstair', { want: -1 }], 'fountain', ['chasm', { variant: 'span' }]], ['hall', 'arcade', 'labyrinth', ['longstair', { want: -1 }], 'trapped']], creatures: 12, fountain: true, rest: false, chests: 4, gather: 2, secrets: 3 },
  // the weeping garden, the nave and its glass
  { legs: [['hall', 'swamp', 'arcade', ['chasm', { variant: 'pillar' }], 'trapped'], ['hall', 'cathedral', 'arcade', 'pit', ['longstair', { want: -1 }]]], creatures: 13, fountain: false, rest: true, chests: 4, gather: 2, secrets: 3 },
  // down into the grotto, then up through an atrium
  { legs: [['hall', ['longstair', { want: -1 }], 'gaudi', 'trapped', ['chasm', { variant: 'double' }]], ['hall', 'swamp', 'arcade', 'atrium'], ['hall', 'arcade', 'battlements', ['longstair', { want: -1 }]]], creatures: 14, fountain: true, rest: false, chests: 5, gather: 2, secrets: 4 },
  // the great climb: ravines, then up the spire, along the walls and down again
  { legs: [['hall', 'arcade', ['chasm', { variant: 'pillar' }], 'labyrinth'], ['hall', 'trapped', ['chasm', { variant: 'double' }], 'spire', 'battlements', ['longstair', { want: -1 }]]], creatures: 14, fountain: false, rest: true, chests: 5, gather: 2, secrets: 4 },
  // the high cathedral: where the boss waits
  { legs: [['hall', 'arcade', ['chasm', { variant: 'span' }], 'fountain', ['longstair', { want: -1 }]], ['hall', 'trapped', 'spire', 'battlements', 'cathedral']], creatures: 8, fountain: true, rest: false, chests: 3, gather: 2, secrets: 2, boss: true },
];

export default {
  dungeon: {
    id: 12, area: 3, level: 4, name: 'The Glass Cathedral', dangers: ['trap', 'fall', 'cold'], goldStack: 280, walk: 70, par: 1750, clearXp: 110, power: [20, 30], pop: 4200, armour: 5, tough: 5.0, theme: 'marble',
    blurb: 'A cathedral of white marble, far bigger inside than out. Coloured light falls through its windows onto bridges over deep gulfs and stairs that wind up into the towers.',
    build: () => FLOORS.map((F, i) => makeCastle({
      seed: 12100 + i * 977, legs: F.legs, traps: ['spikes', 'dart', 'blade', 'rock', 'flame'], pit: i % 2 ? 'water' : 'spikes',
      creatures: F.boss ? cycle(['wisp', 'golem', 'wisp', 'mimic', 'bat'], F.creatures, i) : cycle(['wisp', 'golem', 'mimic', 'bat', 'wasp', 'golem', 'wisp', 'spider', 'frog', 'wisp'], F.creatures, i * 3),
      gather: F.gather, chests: F.chests, chestGold: 40 + i * 4, fountain: F.fountain, rest: F.rest, cocoon: i === 1 || i === 3, secrets: F.secrets + 2,
      boss: F.boss ? { kind: 'bossGolem', name: 'The Glass Bishop', gold: 1400, materials: { 'crystal shard': 10, 'lamp glass': 5 } } : null,
      glow: ['sky', 'rose', 'lemon'], gems: ['sky', 'rose'],
    })),
  },
  // white marble in great slabs; five panes of glass, each with its own colour; warm candlelight
  theme: {
    tex: 'marble', bond: 'slabs', mix: [0.95, 0.99], pattern: (x, y) => (x * 3 + y * 4) % 61 === 0,
    washes: [0xfff0dc, 0xffe4d8, 0xf0dcff, 0xe0f0ff], ambient: 0x786a62, fill: 0xf6e8d8,
    statues: 3, dress: { pillars: 0, banners: 5, cloth: [0x2a4a9a, 0x8a2a4a, 0x2a7a5a], trim: 0xffe08a, lamps: 0, lampColors: ['lemon'], ledge: 'stone' },
    area3: { glass: [0xe03a4a, 0x3a6ae0, 0xf0b030, 0x38b86a, 0x9a4ad8], candle: 0xffc070, water: 0x8ad8ff },
    mist: { color: 0xc8d8ff, opacity: 0.05 }, motes: [0xffe0a0, 0xffffff, 0xa0c8ff, 0xffb0d0],
    beams: { count: 2, color: 0xfff0d0, power: 12, always: true },
  },
  mouth: { stone: [1.0, 0.98, 0.96], glass: 0xe03a4a, glow: '#ffd8a0', ground: '#d8d4e4', leaf: ['#9ac08c', '#c4dcb4'], other: '#7aa8f0' },
};
