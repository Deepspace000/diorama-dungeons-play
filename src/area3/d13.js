// Dungeon 13 of area three: The Mosaic Grottoes. Cream sandstone set with broken glazed tiles, melted Gaudi caves,
// tiled fountain courts, turquoise swamps, one great gulf with rope bridges. See d12.js for the pattern and README.md.
import { makeCastle } from './gen3.js';

const cycle = (list, n, from = 0) => Array.from({ length: n }, (_, i) => list[(from + i) % list.length]);
// Rooms: hall, arcade, longstair, chasm, spire, battlements, atrium, cathedral, fountain, gaudi, swamp, labyrinth, trapped, pit
const FLOORS = [
  // the tiled courts: a fountain, a first gulf, then the first melted cave
  { legs: [['hall', 'arcade', 'fountain', ['longstair', { want: -1 }], ['chasm', { variant: 'span' }]], ['hall', 'gaudi', 'arcade', ['longstair', { want: -1 }], 'trapped']], creatures: 12, fountain: true, rest: false, chests: 4, gather: 2, secrets: 3 },
  // the turquoise marsh: two swamps either side of a ravine, then a maze of alcoves
  { legs: [['hall', 'swamp', 'arcade', ['chasm', { variant: 'pillar' }], 'swamp'], ['hall', 'labyrinth', 'atrium', ['longstair', { want: -1 }]]], creatures: 13, fountain: false, rest: true, chests: 4, gather: 2, secrets: 3 },
  // the melted caves: down into the grotto, then through three kinds of cave
  { legs: [['hall', ['longstair', { want: -1 }], 'gaudi', 'trapped', ['chasm', { variant: 'double' }]], ['hall', 'swamp', 'gaudi', 'fountain'], ['hall', 'arcade', 'gaudi', ['longstair', { want: -1 }]]], creatures: 14, fountain: true, rest: false, chests: 5, gather: 2, secrets: 4 },
  // the great gulf: ravines, then the spire and its walls
  { legs: [['hall', 'arcade', ['chasm', { variant: 'pillar' }], 'labyrinth'], ['hall', 'trapped', ['chasm', { variant: 'double' }], 'spire', 'battlements', ['longstair', { want: -1 }]]], creatures: 14, fountain: false, rest: true, chests: 5, gather: 2, secrets: 4 },
  // the mosaic hall: an atrium and a cathedral of tile, with a last cave between
  { legs: [['hall', 'atrium', 'swamp', 'labyrinth'], ['hall', 'cathedral', 'gaudi', ['chasm', { variant: 'span' }], ['longstair', { want: -1 }]]], creatures: 12, fountain: true, rest: false, chests: 4, gather: 2, secrets: 3 },
  // the Tile Wyrm's cave
  { legs: [['hall', 'fountain', ['chasm', { variant: 'span' }], 'gaudi'], ['hall', 'swamp', 'spire', 'battlements']], creatures: 8, fountain: true, rest: false, chests: 3, gather: 2, secrets: 2, boss: true },
];

export default {
  dungeon: {
    id: 13, area: 3, level: 4, name: 'The Mosaic Grottoes', dangers: ['trap', 'fall', 'wet'], goldStack: 300, walk: 70, par: 2250, clearXp: 120, power: [22, 32], pop: 4400, armour: 5, tough: 6.3, theme: 'mosaic',
    blurb: 'Caves of warm sandstone covered in broken coloured tiles. Fountain courts, turquoise swamps, wavy melted pillars, and a deep gulf crossed by rope bridges.',
    build: () => FLOORS.map((F, i) => makeCastle({
      seed: 13100 + i * 953, legs: F.legs, traps: ['spikes', 'dart', 'blade', 'rock', 'flame'], pit: i % 2 ? 'water' : 'spikes',
      creatures: F.boss ? cycle(['frog', 'salamander', 'crab', 'wasp', 'mimic'], F.creatures, i) : cycle(['frog', 'salamander', 'crab', 'wasp', 'mimic', 'spider', 'frog', 'bat', 'salamander', 'crab', 'golem'], F.creatures, i * 3),
      gather: F.gather, chests: F.chests, chestGold: 44 + i * 4, fountain: F.fountain, rest: F.rest, cocoon: i === 1 || i === 3, secrets: F.secrets + 2,
      boss: F.boss ? { kind: 'bossTile', name: 'The Tile Wyrm', gold: 1500, materials: { 'crystal shard': 10, 'fire scale': 5 } } : null,
      glow: ['sky', 'lemon', 'rose'], gems: ['sky', 'lemon'],
    })),
  },
  // sandstone set with tile: the glass colours are the tile colours; warm lamplight and turquoise water
  theme: {
    tex: 'mosaic', bond: 'slabs', mix: [0.9, 0.98], pattern: (x, y) => (x * 5 + y * 3) % 47 === 0,
    washes: [0x8c7c66, 0x5c8a86, 0x8a6c5c, 0x60788e], ambient: 0x5c5a6c, fill: 0xfff0e8,
    statues: 3, dress: { pillars: 0, banners: 4, cloth: [0x18a8a4, 0xec6a4c, 0x2450b4], trim: 0xf0b030, lamps: 0, lampColors: ['lemon'], ledge: 'stone' },
    area3: { glass: [0x18b8b4, 0x2a86d8, 0xf0b030, 0xec6a4c, 0x58b84c], candle: 0xffc070, water: 0x30d8d0 },
    mist: { color: 0xa8ece4, opacity: 0.08 }, motes: [0xffe0a0, 0x80f0e0, 0xffb080, 0xa0c8ff],
    beams: { count: 2, color: 0xfff0d0, power: 12, always: true },
  },
  mouth: { stone: [1.0, 0.92, 0.78], glass: 0x18b8b4, glow: '#80f0e0', ground: '#e0c898', leaf: ['#58b84c', '#9ae070'], other: '#2a86d8' },
};
