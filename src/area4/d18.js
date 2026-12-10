// Dungeon 18, the second of area four: The Wave Rock Desert. Dunes and oases under a hot sky, canyons crossed on
// bridges of rock, the great wave of banded stone, the clay houses of an old city, and tunnels the water made.
// Every floor goes deeper, as in the wood (d17.js): down there the city goes on, buried, lit by braziers and crystals.
import { makeCastle } from '../area3/gen3.js';
import { DESERT } from './pieces4.js';

const cycle = (list, n, from = 0) => Array.from({ length: n }, (_, i) => list[(from + i) % list.length]);
const KINDS = ['scorpion', 'cobra', 'vulture', 'scorpion', 'clayman', 'cobra', 'vulture', 'scorpion', 'clayman', 'cobra'];
const MINDS = { scorpion: 'beetle', vulture: 'bat', cobra: 'sporeling', clayman: 'golem' };
const down = ['cliff', { want: -1 }], up = ['cliff', { want: 1 }], arch = ['logchasm', { variant: 'log' }], spire = ['logchasm', { variant: 'pillar' }];
const under = ['tunnel', { variant: 'up' }], through = ['tunnel', { variant: 'through' }], wave = 'waverock', city = 'claycity', oasis = 'glade', grotto = 'underwood';
// Rooms: trail (dunes), glade (an oasis), logchasm (a canyon), cliff, stream, hollow, tunnel, cavern, waverock, claycity,
// and for the deep levels underwood (a cave with an oasis in it) and claycity again (the buried city)
const FLOORS = [
  // the edge of the desert: dunes, the first oasis, the great wave, a first canyon
  { legs: [['trail', wave, 'trail', arch], ['trail', oasis, city, down, 'trail'], ['trail', through, 'stream', wave, 'trail']], creatures: 18, fountain: true, rest: false, chests: 5, gather: 4, secrets: 3 },
  // the old city, and a way down under it
  { legs: [['trail', city, 'hollow', through], ['trail', spire, wave, 'stream'], ['trail', city, grotto, 'trail']], deepFrom: 2, creatures: 22, fountain: true, rest: true, chests: 5, gather: 4, secrets: 4, mini: { kind: 'scorpion', name: 'Old Redtail', mini: 1.7 } },
  // the canyons
  { legs: [['trail', down, arch, wave, oasis], ['trail', 'stream', spire, under, down, 'trail'], ['trail', grotto, city, 'trail']], deepFrom: 2, creatures: 22, fountain: true, rest: true, chests: 6, gather: 4, secrets: 4, mini: { kind: 'clayman', name: 'The Gatekeeper', mini: 1.6 } },
  // one level in the sun, two in the dark
  { legs: [['trail', wave, city, 'cavern', through], ['trail', city, 'stream', grotto], ['trail', 'hollow', city, arch, 'trail']], deepFrom: 1, creatures: 24, fountain: true, rest: false, chests: 6, gather: 4, secrets: 4, mini: { kind: 'vulture', name: 'The Bone Picker', mini: 1.8 } },
  // a last look at the sky, then far down
  { legs: [['trail', up, wave, oasis, down], ['trail', grotto, city, spire], ['trail', city, 'stream', grotto, 'trail']], deepFrom: 1, creatures: 24, fountain: true, rest: true, chests: 6, gather: 4, secrets: 4, mini: { kind: 'cobra', name: 'The Hooded One', mini: 1.9 } },
  // the buried city: the whole floor is under the sand
  { legs: [['trail', city, 'stream', grotto, city], ['trail', spire, city, 'hollow', grotto], ['trail', city, arch, city, 'trail']], deepFrom: 0, creatures: 26, fountain: true, rest: true, chests: 6, gather: 4, secrets: 5, mini: { kind: 'scorpion', name: 'The Pale Stinger', mini: 1.8 } },
  // the queen's hall, at the bottom
  { legs: [['trail', city, 'stream', grotto], ['trail', grotto, city, 'trail']], deepFrom: 0, creatures: 16, fountain: true, rest: true, chests: 4, gather: 2, secrets: 2, boss: true },
];

export default {
  dungeon: {
    id: 18, area: 4, level: 7, name: 'The Wave Rock Desert', dangers: ['fall', 'trap', 'wet'], goldStack: 460, walk: 70, par: 4600, clearXp: 300, power: [40, 62], pop: 8200, armour: 6, tough: 7.6, theme: 'sand',
    sprites: ['scorpion', 'cobra', 'vulture', 'clayman', 'bossScorpion'],
    blurb: 'A desert of banded rock. There are dunes and oases, canyons crossed on bridges of stone, a great wave of rock that curls over the path, and the clay houses of an old city with ladders up to their roofs. Every floor goes deeper, into the part of the city that the sand has buried. The Scorpion Queen waits at the bottom.',
    build: () => FLOORS.map((F, i) => {
      const creatures = cycle(KINDS, F.creatures, i * 3);
      if (F.mini) creatures[Math.floor(creatures.length * 0.6)] = F.mini;
      return makeCastle({
        seed: 18100 + i * 977, legs: F.legs, deepFrom: F.deepFrom, rooms: DESERT, minds: MINDS, outdoor: true, traps: ['spikes', 'dart', 'rock'], pit: i % 2 ? 'spikes' : 'water', widest: 900, tallest: 260,
        creatures, gather: F.gather, chests: F.chests, chestGold: 60 + i * 6, fountain: F.fountain, rest: F.rest, cocoon: false, secrets: F.secrets + 2,
        boss: F.boss ? { kind: 'bossScorpion', name: 'The Scorpion Queen', gold: 2200, materials: { 'crystal shard': 14, 'lamp glass': 7 } } : null,
        glow: ['amber', 'pink', 'gold'], gems: ['amber', 'pink'],
      });
    }),
  },
  // banded red rock with sand on top, under a hot sky (the scenery is drawn by desert4.js)
  theme: {
    tex: 'sand', bond: 'slabs', mix: [0.6, 0.97], pattern: (x, y) => (x * 5 + y * 3) % 67 === 0,
    washes: [0xfff0d0, 0xffe4c0, 0xfff4d8, 0xffe8c8], ambient: 0xe8d0b8, fill: 0xfff0d0,
    statues: 0, dress: { pillars: 0, banners: 0, cloth: [0xc8323a], trim: 0xf0c088, lamps: 0, lampColors: ['amber'], ledge: 'stone' },
    water: 'aqua', waterTint: 0x40c0c8,
    area4: {
      biome: 'desert', far: 'mesa', clouds: 0.25, glowSet: ['amber', 'pink', 'gold', 'violet', 'cyan'],
      sky: [0x2a6ac8, 0x8ac0e8, 0xffe4b0], sun: 0xfff0c0, wash: 36, back: [0.62, 0.5, 0.66], haze: [0xf0c8a8, 0xe0a078, 0xc87850, 0xa85a3a], gulf: 0xff9a5a,
      underLeaves: [0x0f3a3a, 0x146a5a, 0x1f9a7a, 0x38d0a0, 0x90ffd8],
    },
    mist: { color: 0xfff0d8, opacity: 0.03 }, motes: [0xfff0c0, 0xffe0a0, 0xffffff],
  },
  mouth: { glow: '#ffd090' },
};
