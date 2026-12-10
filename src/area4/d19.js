// Dungeon 19, the third of area four: The Cloud Fields. The land is cloud, floating, with sky under it as well as over.
// The way runs along the clouds, over bridges of rainbow, up on whirlwinds, and down in long falls onto deep cloud.
// The lower floors lie inside a thunderstorm. The scenery is drawn by cloud4.js; the land floats by `floating` (world.js).
import { makeCastle } from '../area3/gen3.js';
import { CLOUD } from './pieces4.js';

const cycle = (list, n, from = 0) => Array.from({ length: n }, (_, i) => list[(from + i) % list.length]);
const KINDS = ['puffling', 'skyray', 'swift', 'spark', 'skyray', 'hailman', 'swift', 'puffling', 'spark', 'skyray', 'swift', 'spark'];
const MINDS = { puffling: 'beetle', skyray: 'bat', spark: 'wisp', hailman: 'golem', swift: 'wasp' };
const down = ['cliff', { want: -1 }], up = ['cliff', { want: 1 }], bow = 'rainbow', hop = 'cloudhop', fall = 'skyfall', wind = 'tornado', storm = 'stormcell', pool = 'glade';
const lift = ['cloudlift', { want: 1 }], sink = ['cloudlift', { want: -1 }], spring = 'bounce', high = 'highwalk';
// Rooms: trail (a walk along a cloud), glade (a pool of rain under a rainbow), cliff, stream, rainbow, cloudhop, skyfall, tornado, stormcell,
// cloudlift (a small cloud that carries you up or down), bounce (a springy cloud that throws you up), highwalk (thin slabs over open sky)
const FLOORS = [
  // the bright fields: the first leaps, the first rainbow, the first long fall
  { legs: [['trail', hop, spring, 'trail', bow, pool], ['trail', wind, hop, high, 'trail', fall], ['trail', bow, 'stream', lift, hop, 'trail']], creatures: 30, fountain: true, rest: false, chests: 5, gather: 4, secrets: 0 },
  // up on the wind and down again
  { legs: [['trail', wind, bow, high, hop, fall], ['trail', pool, hop, spring, storm, down], ['trail', wind, hop, sink, bow, 'trail']], creatures: 34, fountain: true, rest: true, chests: 5, gather: 4, secrets: 0, mini: { kind: 'puffling', name: 'Old Nimbus', mini: 1.9 } },
  // the first thunderheads
  { legs: [['trail', hop, storm, high, fall, 'trail'], ['trail', bow, wind, storm, spring, hop], ['trail', fall, pool, lift, bow, 'trail']], creatures: 36, fountain: true, rest: true, chests: 6, gather: 4, secrets: 0, mini: { kind: 'skyray', name: 'The Night Glider', mini: 1.8 } },
  // the long way down
  { legs: [['trail', fall, hop, high, fall, 'trail'], ['trail', storm, bow, spring, fall, hop], ['trail', wind, pool, sink, fall, 'trail']], creatures: 38, fountain: true, rest: false, chests: 6, gather: 4, secrets: 0, mini: { kind: 'hailman', name: 'The Hail King', mini: 1.5 } },
  // inside the storm
  { legs: [['trail', storm, hop, wind, high, bow], ['trail', fall, storm, hop, lift, up], ['trail', bow, storm, spring, fall, 'trail']], storm: true, creatures: 38, fountain: true, rest: true, chests: 6, gather: 4, secrets: 0, mini: { kind: 'spark', name: 'Ball Lightning', mini: 1.9 } },
  // the heart of the storm
  { legs: [['trail', hop, wind, high, hop, fall], ['trail', bow, fall, spring, hop, wind], ['trail', hop, bow, sink, fall, 'trail']], storm: true, creatures: 40, fountain: true, rest: true, chests: 6, gather: 4, secrets: 0, mini: { kind: 'skyray', name: 'The Storm Rider', mini: 2 } },
  // the roc's nest, above the storm
  { legs: [['trail', wind, hop, spring, bow], ['trail', wind, pool, high, 'trail']], creatures: 18, fountain: true, rest: true, chests: 4, gather: 2, secrets: 0, boss: true },
];

export default {
  dungeon: {
    id: 19, area: 4, level: 8, name: 'The Cloud Fields', dangers: ['fall', 'trap', 'wet'], goldStack: 520, walk: 70, par: 4600, clearXp: 340, power: [46, 70], pop: 9400, armour: 7, tough: 8.4, theme: 'cloud',
    sprites: ['puffling', 'skyray', 'spark', 'hailman', 'swift', 'bossRoc'],
    blurb: 'A country of clouds, high in the sky. The adventurer walks along the clouds, leaps from one to the next, crosses bridges of rainbow, rides whirlwinds up, and falls a long way down onto soft cloud. Small clouds carry them up and down, springy pink clouds throw them up to high ledges, and thin walks cross open sky above the tops of spires. The lower floors are inside a thunderstorm, with rain and lightning. The Thunder Roc waits in its nest at the end.',
    build: () => FLOORS.map((F, i) => {
      const creatures = cycle(KINDS, F.creatures, i * 3);
      if (F.mini) creatures[Math.floor(creatures.length * 0.6)] = F.mini;
      return makeCastle({
        seed: 19100 + i * 977, legs: F.legs, rooms: CLOUD, minds: MINDS, outdoor: true, openAir: true, storm: F.storm, dim: 0.5, traps: ['dart'], pit: 'water', widest: 900, tallest: 300,
        creatures, gather: F.gather, chests: F.chests, chestGold: 68 + i * 6, fountain: F.fountain, rest: F.rest, cocoon: false, secrets: F.secrets + 2,
        boss: F.boss ? { kind: 'bossRoc', hangs: true, name: 'The Thunder Roc', gold: 2600, materials: { 'crystal shard': 16, 'lamp glass': 8 } } : null,
        glow: ['gold', 'pink', 'cyan'], gems: ['gold', 'cyan'],
      });
    }),
  },
  theme: {
    tex: 'cloud', bond: 'slabs', mix: [0.62, 0.9], pattern: () => false,
    washes: [0xffffff, 0xfff4e8, 0xf0f6ff, 0xfff0f4], ambient: 0xd8e4f8, fill: 0xffffff,
    statues: 0, dress: { pillars: 0, banners: 0, cloth: [0xff8ab8], trim: 0xffe07a, lamps: 0, lampColors: ['gold'], ledge: 'stone' },
    water: 'aqua', waterTint: 0x60c8ff,
    area4: {
      biome: 'cloud', floating: 3, bob: 0.3, far: 'none', clouds: 0, glowSet: ['gold', 'pink', 'cyan', 'violet', 'ice'],
      sky: [0x2a66d8, 0x78b8f4, 0xffe8d0], stormSky: [0x0c0e22, 0x23284a, 0x4a4868], sun: 0xfff4d0, wash: 36, gulf: 0xa0d8ff,
    },
    mist: { color: 0xffffff, opacity: 0.04 }, motes: [0xffffff, 0xffe8f0, 0xe0f0ff],
  },
  mouth: { glow: '#c8e8ff' },
};
