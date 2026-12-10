// Dungeon 17, the first of area four: The Tangled Wood. Paths through an old forest, level under level:
// drops down cliffs to the lower wood, vast chasms with fallen trunks across them, branches to climb along.
// Written as the pattern for dungeons 18 to 20 (the desert, the clouds, space).
//
// Area four uses area three's generator (src/area3/gen3.js) with rooms of its own (pieces4.js), passed in
// through the recipe. `minis` are the mini bosses: one of the dungeon's own creatures grown large, with a name.
import { makeCastle } from '../area3/gen3.js';
import { WOOD } from './pieces4.js';

const cycle = (list, n, from = 0) => Array.from({ length: n }, (_, i) => list[(from + i) % list.length]);
const KINDS = ['wolf', 'toadstool', 'owl', 'wolf', 'mossback', 'toadstool', 'owl', 'wolf', 'mossback', 'toadstool'];
const MINDS = { wolf: 'beetle', owl: 'bat', toadstool: 'sporeling', mossback: 'golem' };       // how each is placed: an owl sleeps up high as a bat does
const down = ['cliff', { want: -1 }], up = ['cliff', { want: 1 }];
// Each floor is a few levels of the wood; each level is a string of rooms walked one way, with a way down to the next.
// Rooms: trail, glade, logchasm, cliff, canopy, hollow, stream, thicket, tunnel, cavern (the last two go under the ground),
// and for the deep levels underwood (a forest in a great cave) and graveyard
const log = ['logchasm', { variant: 'log' }], pillar = ['logchasm', { variant: 'pillar' }];
const under = ['tunnel', { variant: 'up' }], through = ['tunnel', { variant: 'through' }];
const wood = 'underwood', yard = 'graveyard';
// Every floor goes deeper than the one before. `deepFrom` is the first level of a floor that lies deep under the ground
// (0: the whole floor). Down there the wood goes on in the dark: glowing trees, graveyards, lanterns.
const FLOORS = [
  // the edge of the wood: easy paths, a first stream, a first log, a first tunnel under the roots
  { legs: [['trail', 'canopy', 'stream', under, log], ['trail', 'hollow', down, 'glade', 'thicket', 'trail'], ['trail', 'stream', 'canopy', through, 'trail']], creatures: 18, fountain: true, rest: false, chests: 5, gather: 4, secrets: 3 },
  // the old trees, and the first way down into the forest under the forest
  { legs: [['trail', 'canopy', 'thicket', through, 'hollow'], ['trail', pillar, 'canopy', 'stream'], ['trail', wood, 'stream', yard, 'trail']], deepFrom: 2, creatures: 22, fountain: true, rest: true, chests: 5, gather: 4, secrets: 4, mini: { kind: 'wolf', name: 'The Grey Mother', mini: 1.7 } },
  // the gorge: great chasms above, the old burial ground below
  { legs: [['trail', down, log, 'thicket', 'canopy'], ['trail', 'stream', pillar, under, down, 'trail'], ['trail', yard, wood, 'thicket', 'trail']], deepFrom: 2, creatures: 22, fountain: true, rest: true, chests: 6, gather: 4, secrets: 4, mini: { kind: 'mossback', name: 'Old Lichenback', mini: 1.6 } },
  // one level in the daylight, two in the dark
  { legs: [['trail', 'hollow', 'thicket', 'canopy', through], ['trail', wood, 'stream', 'thicket', yard], ['trail', 'hollow', wood, log, 'trail']], deepFrom: 1, creatures: 24, fountain: true, rest: false, chests: 6, gather: 4, secrets: 4, mini: { kind: 'owl', name: 'The Night Watcher', mini: 1.8 } },
  // a last look at the sky, then far down
  { legs: [['trail', up, 'canopy', 'stream', down], ['trail', yard, 'thicket', wood, pillar], ['trail', wood, 'stream', yard, 'trail']], deepFrom: 1, creatures: 24, fountain: true, rest: true, chests: 6, gather: 4, secrets: 4, mini: { kind: 'toadstool', name: 'Redcap the Elder', mini: 1.9 } },
  // the whole floor is under the ground now
  { legs: [['trail', wood, 'stream', yard, 'thicket'], ['trail', pillar, wood, 'hollow', yard], ['trail', wood, log, 'thicket', wood, 'trail']], deepFrom: 0, creatures: 26, fountain: true, rest: true, chests: 6, gather: 4, secrets: 5, mini: { kind: 'wolf', name: 'The Pale Howler', mini: 1.8 } },
  // the deepest place: the heart of the wood is a hall under the earth, with the great tree growing in it
  { legs: [['trail', yard, 'stream', wood, 'thicket'], ['trail', wood, yard, 'trail']], deepFrom: 0, creatures: 16, fountain: true, rest: true, chests: 4, gather: 2, secrets: 2, boss: true },
];

export default {
  dungeon: {
    id: 17, area: 4, level: 6, name: 'The Tangled Wood', dangers: ['fall', 'trap', 'wet'], goldStack: 400, walk: 70, par: 4200, clearXp: 260, power: [34, 54], pop: 7600, armour: 5, tough: 6.6, theme: 'wood',
    sprites: ['wolf', 'owl', 'toadstool', 'mossback', 'bossStag'],
    blurb: 'An old forest, with paths that run level under level. There are cliffs to climb down, branches to walk along, huge chasms with fallen trunks across them, and dark tunnels under the roots. Every floor goes deeper, into a forest under the ground with glowing trees and old graveyards, lit by lanterns. The Stag of the Old Wood waits at the bottom.',
    build: () => FLOORS.map((F, i) => {
      const creatures = cycle(KINDS, F.creatures, i * 3);
      if (F.mini) creatures[Math.floor(creatures.length * 0.6)] = F.mini;                     // the mini boss takes one creature's place, past the middle of the floor
      return makeCastle({
        seed: 17100 + i * 977, legs: F.legs, deepFrom: F.deepFrom, rooms: WOOD, minds: MINDS, outdoor: true, traps: ['spikes', 'dart', 'rock'], pit: i % 2 ? 'water' : 'spikes', widest: 900, tallest: 260,
        creatures, gather: F.gather, chests: F.chests, chestGold: 52 + i * 5, fountain: F.fountain, rest: F.rest, cocoon: false, secrets: F.secrets + 2,
        boss: F.boss ? { kind: 'bossStag', name: 'The Stag of the Old Wood', gold: 1900, materials: { 'crystal shard': 12, 'lamp glass': 6 } } : null,
        glow: ['lime', 'teal', 'lemon'], gems: ['mint', 'lemon'],
      });
    }),
  },
  // dark forest earth with grass on top, in broad daylight (the scenery is drawn by props4.js)
  theme: {
    tex: 'wood', bond: 'slabs', mix: [0.78, 0.985], pattern: (x, y) => (x * 5 + y * 3) % 61 === 0,
    washes: [0xfff4d8, 0xe8ffd0, 0xfff0c0, 0xd8f4e8], ambient: 0xbfd8c0, fill: 0xfff2d0,
    statues: 0, dress: { pillars: 0, banners: 0, cloth: [0x2a7a4a], trim: 0xd8f0a0, lamps: 0, lampColors: ['lemon'], ledge: 'stone' },
    water: 'aqua', waterTint: 0x3ab0c8,
    area4: {
      sky: [0x2f7fd0, 0x86c8ee, 0xf2f6d0], sun: 0xfff0c0, wash: 36, back: [0.6, 0.68, 0.86], haze: [0xbcdcc8, 0x8cc0a0, 0x5e9e7a, 0x356f4c], gulf: 0x6ad0c0,
      leaves: [0x1f5a34, 0x2f7a3a, 0x4a9a44, 0x78c058, 0xa8dc70], turning: [0xe0a040, 0xd8703a], turn: 0.015, bark: 0x6a4a30, blossom: [0xfff4f8, 0xffb0d0, 0xffe070, 0xb8a0ff],
    },
    mist: { color: 0xe8fff0, opacity: 0.04 }, motes: [0xfff0a0, 0xd8ffb0, 0xffffff],
  },
  mouth: { glow: '#c8ffb0' },
};
